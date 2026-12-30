const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

function createInMemoryFirestoreOps() {
  const collections = new Map();
  const ensureCol = (name) => {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  };
  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  const mergeCalls = [];
  return {
    collections,
    mergeCalls,
    ops: {
      async getDocById(colName, id) {
        const doc = ensureCol(colName).get(String(id));
        return doc ? { id: String(id), data: clone(doc) } : null;
      },
      async setDocById(colName, id, data) {
        ensureCol(colName).set(String(id), clone(data));
      },
      async mergeDocById(colName, id, data) {
        mergeCalls.push({ colName, id: String(id), data: clone(data) });
        const col = ensureCol(colName);
        const existing = col.get(String(id)) || {};
        col.set(String(id), { ...clone(existing), ...clone(data) });
      },
      async updateDocById(colName, id, patch) {
        const col = ensureCol(colName);
        const existing = col.get(String(id));
        if (!existing) throw new Error(`Missing doc ${colName}/${id}`);
        col.set(String(id), { ...existing, ...clone(patch) });
      },
      async deleteDocById(colName, id) {
        ensureCol(colName).delete(String(id));
      },
      async queryWhereEq(colName, field, value) {
        const col = ensureCol(colName);
        const out = [];
        for (const [id, data] of col.entries()) {
          if (data && data[field] === value) {
            out.push({ id, data: clone(data) });
          }
        }
        return out;
      },
      async queryWhereArrayContains(colName, field, value) {
        const col = ensureCol(colName);
        const out = [];
        for (const [id, data] of col.entries()) {
          if (data && Array.isArray(data[field]) && data[field].includes(value)) {
            out.push({ id, data: clone(data) });
          }
        }
        return out;
      }
    }
  };
}

async function createTestHarness() {
  const modUrl = pathToFileURL(path.join(__dirname, "..", "js", "firebase-backend-core.js")).href;
  const mod = await import(modUrl);
  const store = createInMemoryFirestoreOps();
  let nowMs = Date.UTC(2026, 11, 29, 10, 0, 0);

  const backend = mod.createFirestoreBackend({
    firestoreOps: store.ops,
    nowFn: () => nowMs
  });

  return {
    backend,
    store,
    mod,
    advanceMs: (delta) => {
      nowMs += delta;
    }
  };
}

test("Firebase Auth backend handles registration, session replacement, profile/email sync, notes, sharing, trash purge, and verified account deletion", async () => {
  const { backend, store, advanceMs } = await createTestHarness();

  // 1. Firebase Auth registration creates a Firestore user profile with firebase_auth$ sentinel hash
  const regRes = await backend.handleApiPost({
    action: "firebase_register",
    fullName: "Alice Sharma",
    email: "alice@example.com",
    firebaseUid: "fb_uid_alice_1",
    emailVerified: false,
    theme: "light",
    subscriptionId: "onesignal-sub-1"
  });
  assert.equal(regRes.success, true);
  const alice = regRes.data;
  assert.equal(alice.isNewUser, true);
  assert.equal(alice.fullName, "Alice Sharma");
  assert.equal(alice.emailVerified, false);
  assert.equal(alice.latestDeviceId, "onesignal-sub-1");
  const rawAlice = store.collections.get("users").get(alice.userId);
  assert.match(rawAlice.passwordHash, /^firebase_auth\$/);
  assert.equal(rawAlice.firebaseUid, "fb_uid_alice_1");

  // Legacy Firestore password login rejects firebase_auth$ managed accounts cleanly
  const legacyLoginAttempt = await backend.handleApiPost({
    action: "login",
    email: "alice@example.com",
    password: "password123"
  });
  assert.equal(legacyLoginAttempt.success, false);
  assert.equal(legacyLoginAttempt.code, "INVALID_CREDENTIALS");

  // 2. Firebase login replaces single-device session + stale logout safety
  const loginB = await backend.handleApiPost({
    action: "firebase_login",
    email: "alice@example.com",
    firebaseUid: "fb_uid_alice_1",
    emailVerified: true,
    subscriptionId: "onesignal-sub-2"
  });
  assert.equal(loginB.success, true);
  assert.equal(loginB.data.isNewUser, false);
  assert.equal(loginB.data.emailVerified, true);
  const tokenB = loginB.data.sessionToken;
  assert.notEqual(tokenB, alice.sessionToken);

  const checkStaleA = await backend.handleApiGet({
    action: "check_session",
    userId: alice.userId,
    sessionToken: alice.sessionToken
  });
  assert.equal(checkStaleA.success, false);
  assert.equal(checkStaleA.code, "SESSION_REPLACED");

  // Stale logout on device A must NOT invalidate device B
  await backend.handleApiPost({ action: "logout", userId: alice.userId, sessionToken: alice.sessionToken });
  const checkB = await backend.handleApiGet({
    action: "check_session",
    userId: alice.userId,
    sessionToken: tokenB
  });
  assert.equal(checkB.success, true);

  // 3. Cross-device profile rename works, direct email change requires verification link
  const renameRes = await backend.handleApiPost({
    action: "update_profile",
    userId: alice.userId,
    sessionToken: tokenB,
    fullName: "Alice Renamed",
    email: "alice@example.com",
    username: "alice_renamed"
  });
  assert.equal(renameRes.success, true);

  const blockedEmailChange = await backend.handleApiPost({
    action: "update_profile",
    userId: alice.userId,
    sessionToken: tokenB,
    fullName: "Alice Renamed",
    email: "alice.new@example.com"
  });
  assert.equal(blockedEmailChange.success, false);
  assert.equal(blockedEmailChange.code, "EMAIL_LINK_REQUIRED");

  // Photo uploads return UPLOAD_UNAVAILABLE cleanly without calling any external script
  const uploadImgRes = await backend.handleApiPost({
    action: "upload_image",
    kind: "avatar",
    userId: alice.userId,
    sessionToken: tokenB,
    imageData: "data:image/jpeg;base64,ZmFrZQ==",
    fileName: "profile.jpg"
  });
  assert.equal(uploadImgRes.success, false);
  assert.equal(uploadImgRes.code, "UPLOAD_UNAVAILABLE");

  const uploadMediaRes = await backend.handleApiPost({
    action: "upload_media",
    userId: alice.userId,
    sessionToken: tokenB,
    imageData: "data:image/jpeg;base64,ZmFrZQ==",
    fileName: "note.jpg"
  });
  assert.equal(uploadMediaRes.success, false);
  assert.equal(uploadMediaRes.code, "UPLOAD_UNAVAILABLE");

  // 4. Notes + IST reminders + OneSignal subscription preservation
  const addNote = await backend.handleApiPost({
    action: "add",
    userId: alice.userId,
    sessionToken: tokenB,
    title: "Medicine Reminder",
    category: "PrivateTag",
    content: "Take after dinner",
    reminderAt: "2026-12-30T20:30",
    subscriptionId: "onesignal-sub-2"
  });
  assert.equal(addNote.success, true);
  assert.equal(addNote.data.Reminder_At, "2026-12-30T15:00:00.000Z");
  assert.equal(addNote.data.Subscription_ID, "onesignal-sub-2");
  const noteId = addNote.data.Note_ID;

  // Editing with empty subscriptionId preserves existing Subscription_ID
  const editRes = await backend.handleApiPost({
    action: "edit",
    userId: alice.userId,
    sessionToken: tokenB,
    noteId,
    title: "Medicine Updated",
    subscriptionId: ""
  });
  assert.equal(editRes.data.Subscription_ID, "onesignal-sub-2");

  // 5. Sharing omits note labels/Category completely & public edit preserves owner labels
  const pubShare = await backend.handleApiPost({
    action: "update_share",
    userId: alice.userId,
    sessionToken: tokenB,
    noteId,
    publicEnabled: "true",
    publicPermission: "edit"
  });
  assert.equal(pubShare.success, true);
  assert.equal("Category" in pubShare.data.note, false);

  // sync_verified_email updates user email AND ownerEmail on existing shares
  const syncEmailRes = await backend.handleApiPost({
    action: "sync_verified_email",
    userId: alice.userId,
    sessionToken: tokenB,
    newEmail: "alice.verified@example.com",
    emailVerified: true
  });
  assert.equal(syncEmailRes.success, true);
  assert.equal(syncEmailRes.data.email, "alice.verified@example.com");
  const updatedShareDoc = Array.from(store.collections.get("shares").values())[0];
  assert.equal(updatedShareDoc.ownerEmail, "alice.verified@example.com");

  // Duplicate email rejected by sync_verified_email
  await backend.handleApiPost({
    action: "firebase_register",
    fullName: "Bob",
    email: "bob@example.com",
    firebaseUid: "fb_uid_bob"
  });
  const dupEmailSync = await backend.handleApiPost({
    action: "sync_verified_email",
    userId: alice.userId,
    sessionToken: tokenB,
    newEmail: "bob@example.com"
  });
  assert.equal(dupEmailSync.success, false);
  assert.equal(dupEmailSync.code, "EMAIL_EXISTS");

  const pubGet = await backend.handleApiGet({
    action: "get_public_share",
    token: pubShare.data.publicToken
  });
  assert.equal(pubGet.success, true);
  assert.equal(pubGet.data.ownerName, "Alice Renamed");
  assert.equal("Category" in pubGet.data.note, false);

  const pubEdit = await backend.handleApiPost({
    action: "edit_public_share",
    token: pubShare.data.publicToken,
    title: "Medicine Edited Publicly",
    content: "Take 2 tablets",
    editorName: "Guest"
  });
  assert.equal(pubEdit.success, true);

  const fetchNotesAfterPubEdit = await backend.handleApiGet({
    action: "fetch",
    userId: alice.userId,
    sessionToken: tokenB
  });
  assert.equal(fetchNotesAfterPubEdit.data[0].Title, "Medicine Edited Publicly");
  assert.equal(fetchNotesAfterPubEdit.data[0].Category, "PrivateTag");

  // Turning off public share with 0 collaborators deletes share document
  await backend.handleApiPost({
    action: "update_share",
    userId: alice.userId,
    sessionToken: tokenB,
    noteId,
    publicEnabled: "false"
  });
  assert.equal(store.collections.get("shares").size, 0);

  // 6. Trash 7-day auto-purge
  await backend.handleApiPost({
    action: "trash",
    userId: alice.userId,
    sessionToken: tokenB,
    noteId
  });
  advanceMs(8 * 24 * 60 * 60 * 1000);
  const fetchPurged = await backend.handleApiGet({
    action: "fetch",
    userId: alice.userId,
    sessionToken: tokenB
  });
  assert.equal(fetchPurged.purgedCount, 1);
  assert.equal(fetchPurged.data.length, 0);

  // 7. Re-authenticated account deletion requires reauthenticated: true and cascades cleanly
  const unverifiedDel = await backend.handleApiPost({
    action: "delete_account_verified",
    userId: alice.userId,
    sessionToken: tokenB,
    reauthenticated: false
  });
  assert.equal(unverifiedDel.success, false);
  assert.equal(unverifiedDel.code, "REAUTH_REQUIRED");
  assert.equal(store.collections.get("users").has(alice.userId), true);

  // Add a note and share to verify cascading deletion
  const extraNote = await backend.handleApiPost({
    action: "add",
    userId: alice.userId,
    sessionToken: tokenB,
    title: "To be deleted",
    content: "Gone soon"
  });
  await backend.handleApiPost({
    action: "update_share",
    userId: alice.userId,
    sessionToken: tokenB,
    noteId: extraNote.data.Note_ID,
    publicEnabled: "true",
    publicPermission: "view"
  });

  const delRes = await backend.handleApiPost({
    action: "delete_account_verified",
    userId: alice.userId,
    sessionToken: tokenB,
    reauthenticated: true
  });
  assert.equal(delRes.success, true);
  assert.equal(store.collections.get("users").has(alice.userId), false);
  assert.equal(store.collections.get("notes").size, 0);
  assert.equal(store.collections.get("shares").size, 0);
});

test("Legacy password-only delete_account removes Firestore-only accounts without OTP and rejects wrong passwords", async () => {
  const { backend, store } = await createTestHarness();
  const { subtle } = globalThis.crypto;
  const enc = new TextEncoder();
  const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

  const salt = "del_salt_1234";
  const keyMat = await subtle.importKey("raw", enc.encode("legacyPass99"), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 250, hash: "SHA-256" },
    keyMat,
    256
  );

  store.collections.set("users", new Map());
  store.collections.get("users").set("USR_LEG_DEL", {
    userId: "USR_LEG_DEL",
    fullName: "Legacy Delete User",
    email: "legacydel@example.com",
    username: "legacydel",
    passwordHash: `v2$250$${salt}$${toHex(bits)}`,
    sessionToken: ""
  });

  const loginRes = await backend.handleApiPost({
    action: "login",
    email: "legacydel@example.com",
    password: "legacyPass99"
  });
  assert.equal(loginRes.success, true);

  // Wrong password rejected
  const badDel = await backend.handleApiPost({
    action: "delete_account",
    userId: "USR_LEG_DEL",
    sessionToken: loginRes.data.sessionToken,
    email: "legacydel@example.com",
    password: "wrongPassword"
  });
  assert.equal(badDel.success, false);
  assert.equal(badDel.code, "INVALID_CREDENTIALS");
  assert.equal(store.collections.get("users").has("USR_LEG_DEL"), true);

  // Correct password succeeds without OTP
  const okDel = await backend.handleApiPost({
    action: "delete_account",
    userId: "USR_LEG_DEL",
    sessionToken: loginRes.data.sessionToken,
    email: "legacydel@example.com",
    password: "legacyPass99"
  });
  assert.equal(okDel.success, true);
  assert.equal(store.collections.get("users").has("USR_LEG_DEL"), false);
});

test("firebase_register links existing email profiles with merge:true preserving notes, avatar, and passwordHash", async () => {
  const { backend, store } = await createTestHarness();
  const { subtle } = globalThis.crypto;
  const enc = new TextEncoder();
  const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

  const salt = "link_salt_55";
  const keyMat = await subtle.importKey("raw", enc.encode("keepMyPass"), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 250, hash: "SHA-256" },
    keyMat,
    256
  );
  const origHash = `v2$250$${salt}$${toHex(bits)}`;

  store.collections.set("users", new Map());
  store.collections.get("users").set("USR_EXIST_LINK", {
    userId: "USR_EXIST_LINK",
    fullName: "Existing Owner",
    email: "owner@example.com",
    username: "existing_owner",
    passwordHash: origHash,
    avatarUrl: "https://lh3.googleusercontent.com/d/existingAvatar",
    theme: "dark"
  });
  store.collections.set("notes", new Map());
  store.collections.get("notes").set("NOTE_KEEP_1", {
    Note_ID: "NOTE_KEEP_1",
    User_ID: "USR_EXIST_LINK",
    Title: "Do Not Overwrite",
    Content: "Saved note",
    Status: "Active",
    Sort_Order: 1
  });

  const linkRes = await backend.handleApiPost({
    action: "firebase_register",
    fullName: "New Display Name",
    email: "owner@example.com",
    firebaseUid: "fb_uid_linked",
    emailVerified: false
  });
  assert.equal(linkRes.success, true);
  assert.equal(linkRes.data.isNewUser, false);
  assert.equal(linkRes.data.userId, "USR_EXIST_LINK");
  assert.equal(linkRes.data.fullName, "Existing Owner");
  assert.equal(linkRes.data.avatarUrl, "https://lh3.googleusercontent.com/d/existingAvatar");

  const stored = store.collections.get("users").get("USR_EXIST_LINK");
  assert.equal(stored.passwordHash, origHash);
  assert.equal(stored.firebaseUid, "fb_uid_linked");
  assert.equal(store.collections.get("notes").has("NOTE_KEEP_1"), true);
});

test("mapFirebaseAuthErrorMessage produces clear messages for Firebase Auth error codes", async () => {
  const { mod } = await createTestHarness();
  const map = mod.mapFirebaseAuthErrorMessage;

  assert.match(map({ code: "auth/email-already-in-use" }), /already registered|already/i);
  assert.match(map({ code: "auth/weak-password" }), /6 characters|weak/i);
  assert.match(map({ code: "auth/requires-recent-login" }), /verify|again|sign in/i);
  assert.match(map({ code: "auth/popup-closed-by-user" }), /closed/i);
  assert.match(map({ code: "auth/popup-blocked" }), /blocked/i);
  assert.match(map({ code: "auth/cancelled-popup-request" }), /cancelled/i);
  assert.match(map({ code: "auth/unauthorized-domain" }), /authorized domains/i);
  assert.match(map({ code: "auth/operation-not-allowed" }), /not enabled/i);
  assert.match(map({ code: "auth/network-request-failed" }), /network/i);
  assert.match(map({ code: "auth/invalid-api-key" }), /api key/i);
  assert.match(map({ code: "auth/configuration-not-found" }), /not configured/i);
  assert.match(map({ code: "auth/app-not-authorized" }), /not authorized/i);
  assert.match(map({ code: "auth/admin-restricted-operation" }), /disabled/i);
  assert.match(map({ code: "auth/invalid-login-credentials" }), /auth\/invalid-login-credentials/i);
  assert.match(map({ code: "auth/internal-error" }), /internal error/i);
  assert.match(map({ code: "auth/web-storage-unsupported" }), /storage/i);
  assert.match(
    map({ code: "auth/custom-test-code", message: "Firebase: Error (auth/custom-test-code)." }),
    /auth\/custom-test-code/
  );
});

test("Firestore permission-denied errors are returned cleanly as FIRESTORE_PERMISSION_DENIED", async () => {
  const modUrl = pathToFileURL(path.join(__dirname, "..", "js", "firebase-backend-core.js")).href;
  const mod = await import(modUrl);
  const throwingOps = {
    async getDocById() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "get", path: "users/1" }));
    },
    async setDocById() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "write", path: "users/1" }));
    },
    async mergeDocById() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "write", path: "users/1" }));
    },
    async updateDocById() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "update", path: "users/1" }));
    },
    async deleteDocById() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "delete", path: "users/1" }));
    },
    async queryWhereEq() {
      throw new Error(
        JSON.stringify({
          error: "Missing or insufficient permissions.",
          operationType: "list",
          path: "users?email==abhis21104@gmail.com"
        })
      );
    },
    async queryWhereArrayContains() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "list", path: "shares" }));
    }
  };

  const backend = mod.createFirestoreBackend({
    firestoreOps: throwingOps
  });

  const res = await backend.handleApiPost({
    action: "firebase_register",
    fullName: "Abhi",
    email: "abhis21104@gmail.com",
    firebaseUid: "fb_uid_abhi"
  });

  assert.equal(res.success, false);
  assert.equal(res.code, "FIRESTORE_PERMISSION_DENIED");
  assert.match(res.message, /firestore\.rules/i);
  assert.match(res.message, /notevault-250e4/i);
});

test("Field length clamping and legacy empty username fallback stay within firestore.rules limits", async () => {
  const { backend, store } = await createTestHarness();

  const signupRes = await backend.handleApiPost({
    action: "firebase_register",
    fullName: "Legacy User",
    email: "legacy@example.com",
    firebaseUid: "fb_uid_legacy"
  });
  const user = signupRes.data;

  // Simulate legacy user doc missing username
  const rawUser = store.collections.get("users").get(user.userId);
  rawUser.username = "";
  store.collections.get("users").set(user.userId, rawUser);

  const profRes = await backend.handleApiPost({
    action: "update_profile",
    userId: user.userId,
    sessionToken: user.sessionToken,
    fullName: "Updated Name"
  });
  assert.equal(profRes.success, true);
  assert.ok(profRes.data.username.length >= 3 && profRes.data.username.length <= 30);

  const oversizedTitle = "T".repeat(900);
  const oversizedCategory = "C".repeat(500);
  const noteRes = await backend.handleApiPost({
    action: "add",
    userId: user.userId,
    sessionToken: user.sessionToken,
    title: oversizedTitle,
    category: oversizedCategory,
    content: "Body"
  });
  assert.equal(noteRes.success, true);
  assert.equal(noteRes.data.Title.length, 500);
  assert.equal(noteRes.data.Category.length, 300);
});

test("Migrated users with v2$250$ hashes and missing failedLoginCount/loginLockedUntilMs authenticate, lock out safely, and auto-upgrade to v3$", async () => {
  const { backend, store } = await createTestHarness();
  const { subtle } = globalThis.crypto;
  const enc = new TextEncoder();
  const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

  // Case A: v2$250$ using PBKDF2-SHA256 250 iterations
  const saltA = "legacy_salt_a_1234";
  const keyMat = await subtle.importKey("raw", enc.encode("migratedPass1"), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bitsA = await subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(saltA), iterations: 250, hash: "SHA-256" },
    keyMat,
    256
  );
  const hashA = `v2$250$${saltA}$${toHex(bitsA)}`;

  store.collections.set("users", new Map());
  store.collections.get("users").set("USR_MIGRATED_A", {
    userId: "USR_MIGRATED_A",
    fullName: "Migrated User A",
    email: "migrateda@example.com",
    username: "migrated_a",
    passwordHash: hashA,
    sessionToken: ""
  });

  const wrongLogin = await backend.handleApiPost({
    action: "login",
    email: "migrateda@example.com",
    password: "wrongPassword"
  });
  assert.equal(wrongLogin.success, false);
  assert.equal(wrongLogin.code, "INVALID_CREDENTIALS");
  const afterFailDoc = store.collections.get("users").get("USR_MIGRATED_A");
  assert.equal(afterFailDoc.failedLoginCount, 1);
  assert.equal(afterFailDoc.loginLockedUntilMs, 0);

  const okLoginA = await backend.handleApiPost({
    action: "login",
    email: "migrateda@example.com",
    password: "migratedPass1"
  });
  assert.equal(okLoginA.success, true);
  const upgradedDocA = store.collections.get("users").get("USR_MIGRATED_A");
  assert.match(upgradedDocA.passwordHash, /^v3\$/);
  assert.equal(upgradedDocA.failedLoginCount, 0);
  assert.equal(upgradedDocA.loginLockedUntilMs, 0);

  const secondLoginA = await backend.handleApiPost({
    action: "login",
    email: "migrateda@example.com",
    password: "migratedPass1"
  });
  assert.equal(secondLoginA.success, true);

  // Case B: v2$250$ using iterated SHA-256 chain (salt:hash) and missing username/lockout fields
  const saltB = "legacy_salt_b_5678";
  let h = toHex(await subtle.digest("SHA-256", enc.encode(`${saltB}:migratedPass2`)));
  for (let i = 1; i < 250; i++) {
    h = toHex(await subtle.digest("SHA-256", enc.encode(`${saltB}:${h}`)));
  }
  const hashB = `v2$250$${saltB}$${h}`;

  store.collections.get("users").set("USR_MIGRATED_B", {
    userId: "USR_MIGRATED_B",
    fullName: "Migrated User B",
    email: "migratedb@example.com",
    passwordHash: hashB
  });

  const okLoginB = await backend.handleApiPost({
    action: "login",
    email: "migratedb@example.com",
    password: "migratedPass2"
  });
  assert.equal(okLoginB.success, true);
  const upgradedDocB = store.collections.get("users").get("USR_MIGRATED_B");
  assert.match(upgradedDocB.passwordHash, /^v3\$/);
  assert.equal(upgradedDocB.failedLoginCount, 0);
  assert.equal(upgradedDocB.loginLockedUntilMs, 0);
  assert.ok(upgradedDocB.username.length >= 3);
});

test("Legacy migrated notes, folders, and users normalize cleanly, deduplicate, backfill canonical fields, and support full CRUD", async () => {
  const { backend, store } = await createTestHarness();
  const { subtle } = globalThis.crypto;
  const enc = new TextEncoder();
  const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

  const salt = "mig_notes_salt";
  const keyMat = await subtle.importKey("raw", enc.encode("secret123"), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 250, hash: "SHA-256" },
    keyMat,
    256
  );

  store.collections.set("users", new Map());
  store.collections.get("users").set("USR_LEGACY_1", {
    userID: "USR_LEGACY_1",
    fullName: "Ranjan Migrated",
    email: "ranjan.migrated@example.com",
    username: "ranjan_mig",
    avatarURL: "https://lh3.googleusercontent.com/d/legacyAvatar123",
    latestDeviceID: "N/A",
    passwordHash: `v2$250$${salt}$${toHex(bits)}`
  });

  const notesCol = new Map();
  notesCol.set("NOTE_LEG_1", {
    noteID: "NOTE_LEG_1",
    userID: "USR_LEGACY_1",
    title: "Migrated Study Plan",
    category: "Study",
    content: "Revise physics",
    color: "violet",
    background: "aurora_gradient",
    status: "Active",
    pinned: true,
    sortOrder: "28",
    dateTime: "01-12-2026 09:00:00 AM",
    updatedAt: "02-12-2026 10:00:00 AM",
    trashedAt: "N/A",
    reminderAt: "N/A",
    subscriptionID: "N/A",
    reminderSent: "N/A",
    reminderError: "N/A",
    attachments: "N/A"
  });
  notesCol.set("NOTE_CAN_2", {
    Note_ID: "NOTE_CAN_2",
    User_ID: "USR_LEGACY_1",
    userID: "USR_LEGACY_1",
    Title: "Canonical Top Note",
    Category: "Personal",
    Content: "Fresh note",
    Color: "mint",
    Background: "grad:#112233:#445566:135",
    Status: "Active",
    Pinned: false,
    Sort_Order: 5,
    Created_At: "20-12-2026 08:00:00 AM",
    Updated_At: "20-12-2026 08:00:00 AM",
    Trashed_At: "",
    Reminder_At: "",
    Subscription_ID: "",
    Reminder_Sent: "",
    Reminder_Error: "",
    Attachments: ""
  });
  notesCol.set("NOTE_OTHER", {
    noteID: "NOTE_OTHER",
    userID: "USR_OTHER_999",
    title: "Private Other User Note",
    status: "Active",
    sortOrder: "1"
  });
  store.collections.set("notes", notesCol);

  const foldersCol = new Map();
  foldersCol.set("FLD_1", {
    folderID: "FLD_1",
    userID: "USR_LEGACY_1",
    name: "College Notes",
    color: "lavender",
    sortOrder: "2"
  });
  foldersCol.set("FLD_2", {
    Folder_ID: "FLD_2",
    User_ID: "USR_LEGACY_1",
    Name: "Pinned Projects",
    Color: "blue",
    Sort_Order: 1
  });
  store.collections.set("folders", foldersCol);

  const loginRes = await backend.handleApiPost({
    action: "login",
    email: "ranjan.migrated@example.com",
    password: "secret123"
  });
  assert.equal(loginRes.success, true);
  assert.equal(loginRes.data.avatarUrl, "https://lh3.googleusercontent.com/d/legacyAvatar123");
  assert.equal(loginRes.data.latestDeviceId, "");
  await backend.flushMigrations();

  const migratedRaw = store.collections.get("notes").get("NOTE_LEG_1");
  assert.equal(migratedRaw.Note_ID, "NOTE_LEG_1");
  assert.equal(migratedRaw.User_ID, "USR_LEGACY_1");
  assert.equal(migratedRaw.Status, "Active");
  assert.equal(migratedRaw.Color, "violet");
  assert.equal(migratedRaw.Background, "aurora_gradient");
  assert.equal(migratedRaw.Sort_Order, 28);
  assert.equal(migratedRaw.Trashed_At, "");
  assert.equal(migratedRaw.Reminder_At, "");
  assert.equal(migratedRaw.Attachments, "");

  const fetchRes = await backend.handleApiGet({
    action: "fetch",
    userId: loginRes.data.userId,
    sessionToken: loginRes.data.sessionToken
  });
  assert.equal(fetchRes.success, true);
  assert.equal(fetchRes.data.length, 2);
  assert.equal(fetchRes.data[0].Note_ID, "NOTE_CAN_2");
  assert.equal(fetchRes.data[1].Note_ID, "NOTE_LEG_1");
  assert.equal(fetchRes.data[1].Pinned, true);
  assert.equal(fetchRes.folders.length, 2);
  assert.equal(fetchRes.folders[0].Folder_ID, "FLD_2");
  assert.equal(fetchRes.folders[1].Folder_ID, "FLD_1");

  const freshLegId = "NOTE_LEG_FRESH";
  store.collections.get("notes").set(freshLegId, {
    noteID: freshLegId,
    userID: "USR_LEGACY_1",
    title: "Unmigrated Fresh",
    category: "Ideas",
    content: "Old schema",
    color: "indigo",
    background: "N/A",
    status: "Active",
    pinned: false,
    sortOrder: "99"
  });

  const editRes = await backend.handleApiPost({
    action: "edit",
    userId: loginRes.data.userId,
    sessionToken: loginRes.data.sessionToken,
    noteId: freshLegId,
    title: "Updated Legacy Note"
  });
  assert.equal(editRes.success, true);
  assert.equal(editRes.data.Background, "none");

  const pinRes = await backend.handleApiPost({
    action: "pin",
    userId: loginRes.data.userId,
    sessionToken: loginRes.data.sessionToken,
    noteId: freshLegId,
    pinned: true
  });
  assert.equal(pinRes.success, true);
  assert.equal(pinRes.data.Pinned, true);

  const reorderRes = await backend.handleApiPost({
    action: "reorder",
    userId: loginRes.data.userId,
    sessionToken: loginRes.data.sessionToken,
    orderedIds: `${freshLegId},NOTE_LEG_1,NOTE_CAN_2`
  });
  assert.equal(reorderRes.success, true);
  assert.equal(store.collections.get("notes").get(freshLegId).Sort_Order, 1);

  const trashRes = await backend.handleApiPost({
    action: "trash",
    userId: loginRes.data.userId,
    sessionToken: loginRes.data.sessionToken,
    noteId: freshLegId
  });
  assert.equal(trashRes.success, true);
  assert.equal(trashRes.data.Status, "Trashed");

  const delRes = await backend.handleApiPost({
    action: "delete",
    userId: loginRes.data.userId,
    sessionToken: loginRes.data.sessionToken,
    noteId: freshLegId
  });
  assert.equal(delRes.success, true);
  assert.equal(store.collections.get("notes").has(freshLegId), false);
});

test("Google Sign-In creates new Gmail profiles with merge:true and links existing Email/Password accounts preserving all notes & data", async () => {
  const { backend, store } = await createTestHarness();

  const missingEmailRes = await backend.handleApiPost({
    action: "google_login",
    email: "",
    fullName: "No Email"
  });
  assert.equal(missingEmailRes.success, false);
  assert.equal(missingEmailRes.code, "GOOGLE_EMAIL_MISSING");

  const newGoogleRes = await backend.handleApiPost({
    action: "google_login",
    email: "brandnew@gmail.com",
    fullName: "Priya Verma",
    avatarUrl: "https://lh3.googleusercontent.com/a/priya-photo",
    googleUid: "goog_uid_priya_1",
    theme: "light",
    subscriptionId: "onesignal-g-1"
  });
  assert.equal(newGoogleRes.success, true);
  assert.equal(newGoogleRes.data.isNewUser, true);
  assert.equal(store.mergeCalls.length, 1);
  assert.equal(store.mergeCalls[0].colName, "users");

  const pwAttempt = await backend.handleApiPost({
    action: "login",
    email: "brandnew@gmail.com",
    password: "anyPassword123"
  });
  assert.equal(pwAttempt.success, false);
  assert.equal(pwAttempt.code, "GOOGLE_ONLY_ACCOUNT");

  // Existing Email+Password user registered via Firebase Auth logs in with Google -> same account, data preserved
  const signupRes = await backend.handleApiPost({
    action: "firebase_register",
    fullName: "Custom Ranjan Name",
    email: "existing@gmail.com",
    firebaseUid: "fb_uid_existing",
    theme: "dark"
  });
  const existingUserId = signupRes.data.userId;
  const origPasswordHash = store.collections.get("users").get(existingUserId).passwordHash;

  await backend.handleApiPost({
    action: "add",
    userId: existingUserId,
    sessionToken: signupRes.data.sessionToken,
    title: "Important Old Note",
    content: "Must never be overwritten by Google login!",
    category: "KeepMe"
  });

  const linkedRes = await backend.handleApiPost({
    action: "google_login",
    email: "existing@gmail.com",
    fullName: "Different Google Name",
    avatarUrl: "https://lh3.googleusercontent.com/a/different-google-photo",
    googleUid: "goog_uid_existing_2",
    theme: "light"
  });
  assert.equal(linkedRes.success, true);
  assert.equal(linkedRes.data.isNewUser, false);
  assert.equal(linkedRes.data.userId, existingUserId);
  assert.equal(linkedRes.data.fullName, "Custom Ranjan Name");
  assert.equal(linkedRes.data.theme, "dark");

  const linkedDoc = store.collections.get("users").get(existingUserId);
  assert.equal(linkedDoc.passwordHash, origPasswordHash);
  assert.equal(linkedDoc.googleLinked, true);
  assert.equal(linkedDoc.googleUid, "goog_uid_existing_2");

  const fetchLinked = await backend.handleApiGet({
    action: "fetch",
    userId: linkedRes.data.userId,
    sessionToken: linkedRes.data.sessionToken
  });
  assert.equal(fetchLinked.success, true);
  assert.equal(fetchLinked.data.length, 1);
  assert.equal(fetchLinked.data[0].Title, "Important Old Note");
  assert.equal(fetchLinked.data[0].Category, "KeepMe");
});

test("Single-device lastDeviceId saves on login, overwrites on new device login, stays intact on manual logout, and routes reminders", async () => {
  const { backend, store } = await createTestHarness();

  const reg = await backend.handleApiPost({
    action: "firebase_register",
    fullName: "Push User",
    email: "pushuser@example.com",
    firebaseUid: "fb_uid_push",
    lastDeviceId: "device-sub-desktop-1"
  });
  assert.equal(reg.success, true);
  assert.equal(reg.data.lastDeviceId, "device-sub-desktop-1");
  assert.equal(store.collections.get("users").get(reg.data.userId).lastDeviceId, "device-sub-desktop-1");

  // Second device login overwrites lastDeviceId
  const phoneLogin = await backend.handleApiPost({
    action: "firebase_login",
    email: "pushuser@example.com",
    firebaseUid: "fb_uid_push",
    lastDeviceId: "device-sub-phone-2"
  });
  assert.equal(phoneLogin.success, true);
  assert.equal(phoneLogin.data.lastDeviceId, "device-sub-phone-2");
  assert.equal(store.collections.get("users").get(reg.data.userId).lastDeviceId, "device-sub-phone-2");

  // Manual logout MUST keep lastDeviceId intact while clearing sessionToken
  const logoutRes = await backend.handleApiPost({
    action: "logout",
    userId: reg.data.userId,
    sessionToken: phoneLogin.data.sessionToken
  });
  assert.equal(logoutRes.success, true);
  const afterLogout = store.collections.get("users").get(reg.data.userId);
  assert.equal(afterLogout.sessionToken, "");
  assert.equal(afterLogout.lastDeviceId, "device-sub-phone-2");
  assert.equal(afterLogout.latestDeviceId, "device-sub-phone-2");

  // Next login with no fresh subscriptionId preserves existing lastDeviceId
  const relogin = await backend.handleApiPost({
    action: "firebase_login",
    email: "pushuser@example.com",
    firebaseUid: "fb_uid_push"
  });
  assert.equal(relogin.success, true);
  assert.equal(relogin.data.lastDeviceId, "device-sub-phone-2");

  // Adding a note with a reminder without explicit subscriptionId routes to user.lastDeviceId
  const futureIso = new Date(Date.now() + 3600 * 1000).toISOString();
  const noteRes = await backend.handleApiPost({
    action: "add",
    userId: reg.data.userId,
    sessionToken: relogin.data.sessionToken,
    title: "Evening Walk",
    content: "Go at 7 PM",
    reminderAt: futureIso
  });
  assert.equal(noteRes.success, true);
  assert.equal(noteRes.data.Subscription_ID, "device-sub-phone-2");
});

test("remove_avatar permanently clears legacy avatarURL fields, returns Drive file ID, and blocks sync/Google login from restoring photo", async () => {
  const { backend, store } = await createTestHarness();

  store.collections.set("users", new Map());
  store.collections.get("users").set("USR_AVATAR_LEG", {
    userId: "USR_AVATAR_LEG",
    fullName: "Avatar Legacy",
    email: "avatar.legacy@gmail.com",
    username: "avatar_legacy",
    passwordHash: "google_oauth_only$abc123",
    avatarURL: "https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQrStUvWxYz",
    avatar_url: "https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQrStUvWxYz",
    photoURL: "https://lh3.googleusercontent.com/a/legacy-google-avatar",
    sessionToken: "sess_tok_avatar_1"
  });

  const removeRes = await backend.handleApiPost({
    action: "remove_avatar",
    userId: "USR_AVATAR_LEG",
    sessionToken: "sess_tok_avatar_1"
  });
  assert.equal(removeRes.success, true);
  assert.equal(removeRes.data.avatarUrl, "");
  assert.equal(removeRes.data.avatarRemoved, true);
  assert.equal(removeRes.data.removedDriveFileId, "1AbCdEfGhIjKlMnOpQrStUvWxYz");

  const stored = store.collections.get("users").get("USR_AVATAR_LEG");
  assert.equal(stored.avatarUrl, "");
  assert.equal(stored.avatarURL, "");
  assert.equal(stored.avatar_url, "");
  assert.equal(stored.photoURL, "");
  assert.equal(stored.photoUrl, "");
  assert.equal(stored.avatarDriveFileId, "");
  assert.equal(stored.avatarFileId, "");
  assert.equal(stored.avatarRemoved, true);

  // Background fetch, check_session, update_profile, and google_login must NEVER bring back the deleted photo
  const fetchRes = await backend.handleApiGet({
    action: "fetch",
    userId: "USR_AVATAR_LEG",
    sessionToken: "sess_tok_avatar_1"
  });
  assert.equal(fetchRes.success, true);
  assert.equal(fetchRes.avatarUrl, "");
  assert.equal(fetchRes.avatarRemoved, true);

  const checkRes = await backend.handleApiGet({
    action: "check_session",
    userId: "USR_AVATAR_LEG",
    sessionToken: "sess_tok_avatar_1"
  });
  assert.equal(checkRes.success, true);
  assert.equal(checkRes.data.avatarUrl, "");
  assert.equal(checkRes.data.avatarRemoved, true);

  const profileRes = await backend.handleApiPost({
    action: "update_profile",
    userId: "USR_AVATAR_LEG",
    sessionToken: "sess_tok_avatar_1",
    fullName: "Avatar Legacy Updated"
  });
  assert.equal(profileRes.success, true);
  assert.equal(profileRes.data.avatarUrl, "");
  assert.equal(profileRes.data.avatarRemoved, true);

  const reloginGoogle = await backend.handleApiPost({
    action: "google_login",
    email: "avatar.legacy@gmail.com",
    fullName: "Avatar Legacy Updated",
    avatarUrl: "https://lh3.googleusercontent.com/a/restored-google-photo",
    googleUid: "goog_uid_av_1"
  });
  assert.equal(reloginGoogle.success, true);
  assert.equal(reloginGoogle.data.avatarUrl, "");
  assert.equal(reloginGoogle.data.avatarRemoved, true);

  // Google account-only photo (not /d/) must NOT be treated as a Drive file ID
  const googleOnlyRes = await backend.handleApiPost({
    action: "google_login",
    email: "accountphoto@gmail.com",
    fullName: "Account Photo User",
    avatarUrl: "https://lh3.googleusercontent.com/a/ACg8ocK1234567890",
    googleUid: "goog_uid_av_2"
  });
  const delGoogleOnly = await backend.handleApiPost({
    action: "remove_avatar",
    userId: googleOnlyRes.data.userId,
    sessionToken: googleOnlyRes.data.sessionToken
  });
  assert.equal(delGoogleOnly.success, true);
  assert.equal(delGoogleOnly.data.removedDriveFileId, "");
  assert.equal(delGoogleOnly.data.avatarRemoved, true);

  // set_avatar restores a new Drive-uploaded avatar cleanly and clears avatarRemoved
  const badAvatarRes = await backend.handleApiPost({
    action: "set_avatar",
    userId: "USR_AVATAR_LEG",
    sessionToken: reloginGoogle.data.sessionToken,
    avatarUrl: "javascript:alert(1)"
  });
  assert.equal(badAvatarRes.success, false);
  assert.equal(badAvatarRes.code, "INVALID_AVATAR_URL");

  const setAvatarRes = await backend.handleApiPost({
    action: "set_avatar",
    userId: "USR_AVATAR_LEG",
    sessionToken: reloginGoogle.data.sessionToken,
    avatarUrl: "https://lh3.googleusercontent.com/d/9NewDriveAvatarFileId123",
    avatarDriveFileId: "9NewDriveAvatarFileId123"
  });
  assert.equal(setAvatarRes.success, true);
  assert.equal(setAvatarRes.data.avatarUrl, "https://lh3.googleusercontent.com/d/9NewDriveAvatarFileId123");
  assert.equal(setAvatarRes.data.avatarDriveFileId, "9NewDriveAvatarFileId123");
  assert.equal(setAvatarRes.data.avatarRemoved, false);

  const afterUploadFetch = await backend.handleApiGet({
    action: "fetch",
    userId: "USR_AVATAR_LEG",
    sessionToken: reloginGoogle.data.sessionToken
  });
  assert.equal(afterUploadFetch.avatarUrl, "https://lh3.googleusercontent.com/d/9NewDriveAvatarFileId123");
  assert.equal(afterUploadFetch.avatarDriveFileId, "9NewDriveAvatarFileId123");
  assert.equal(afterUploadFetch.avatarRemoved, false);

  // Direct Firestore avatarData upload keeps avatarUrl empty (<= 512 rule) and syncs cleanly across sessions
  const sampleDataImg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/";
  const setDataRes = await backend.handleApiPost({
    action: "set_avatar",
    userId: "USR_AVATAR_LEG",
    sessionToken: reloginGoogle.data.sessionToken,
    avatarData: sampleDataImg
  });
  assert.equal(setDataRes.success, true);
  assert.equal(setDataRes.data.avatarUrl, sampleDataImg);
  assert.equal(setDataRes.data.avatarDriveFileId, "");
  assert.equal(setDataRes.data.avatarRemoved, false);

  const rawAfterData = store.collections.get("users").get("USR_AVATAR_LEG");
  assert.equal(rawAfterData.avatarUrl, "");
  assert.equal(rawAfterData.avatarData, sampleDataImg);

  const fetchAfterData = await backend.handleApiGet({
    action: "fetch",
    userId: "USR_AVATAR_LEG",
    sessionToken: reloginGoogle.data.sessionToken
  });
  assert.equal(fetchAfterData.avatarUrl, sampleDataImg);

  const checkAfterData = await backend.handleApiGet({
    action: "check_session",
    userId: "USR_AVATAR_LEG",
    sessionToken: reloginGoogle.data.sessionToken
  });
  assert.equal(checkAfterData.data.avatarUrl, sampleDataImg);

  // Deleting clears avatarData permanently too
  const removeDataRes = await backend.handleApiPost({
    action: "remove_avatar",
    userId: "USR_AVATAR_LEG",
    sessionToken: reloginGoogle.data.sessionToken
  });
  assert.equal(removeDataRes.success, true);
  const rawAfterRemoveData = store.collections.get("users").get("USR_AVATAR_LEG");
  assert.equal(rawAfterRemoveData.avatarData, "");
  assert.equal(rawAfterRemoveData.avatarRemoved, true);
});


