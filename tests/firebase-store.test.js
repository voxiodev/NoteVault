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
  const gasCalls = [];
  let nowMs = Date.UTC(2026, 11, 29, 10, 0, 0);

  const backend = mod.createFirestoreBackend({
    firestoreOps: store.ops,
    nowFn: () => nowMs,
    callGas: async (payload) => {
      gasCalls.push(payload);
      assert.ok(
        payload.action === "sendOTP" || payload.action === "uploadPhoto",
        `GAS should only ever receive sendOTP or uploadPhoto, received: ${payload.action}`
      );
      if (payload.action === "sendOTP") {
        return { success: true, message: "OTP email sent." };
      }
      const fileId = "drv_img_" + gasCalls.length;
      const url = `https://lh3.googleusercontent.com/d/${fileId}`;
      return {
        success: true,
        fileId,
        url,
        data: {
          fileId,
          driveFileId: fileId,
          url,
          avatarUrl: url,
          name: payload.fileName || "photo.jpg",
          mimeType: payload.mimeType || "image/jpeg",
          sizeBytes: 2048
        }
      };
    }
  });

  return {
    backend,
    store,
    gasCalls,
    advanceMs: (delta) => {
      nowMs += delta;
    }
  };
}

test("Firestore backend routes only sendOTP & uploadPhoto to GAS, persists all users/OTPs/notes/shares in Firestore", async () => {
  const { backend, store, gasCalls, advanceMs } = await createTestHarness();

  // 1. Signup OTP flow
  const otpRes = await backend.handleApiPost({
    action: "send_signup_otp",
    fullName: "Alice Sharma",
    email: "alice@example.com",
    password: "password123",
    theme: "light"
  });
  assert.equal(otpRes.success, true);
  assert.equal(gasCalls.length, 1);
  assert.equal(gasCalls[0].action, "sendOTP");
  const otp = gasCalls[0].otp;
  assert.match(otp, /^\d{6}$/);

  // Wrong OTP rejected, 6th digit succeeds
  const badVerify = await backend.handleApiPost({
    action: "verify_signup_otp",
    email: "alice@example.com",
    otp: otp === "000000" ? "111111" : "000000"
  });
  assert.equal(badVerify.success, false);
  assert.equal(badVerify.code, "OTP_INVALID");

  const okVerify = await backend.handleApiPost({
    action: "verify_signup_otp",
    email: "alice@example.com",
    otp,
    subscriptionId: "onesignal-sub-1"
  });
  assert.equal(okVerify.success, true);
  const alice = okVerify.data;
  assert.equal(alice.fullName, "Alice Sharma");
  assert.equal(alice.latestDeviceId, "onesignal-sub-1");
  assert.equal(store.collections.get("otp_verifications").size, 0);

  // 2. Single-device login replacement + stale logout safety
  const loginB = await backend.handleApiPost({
    action: "login",
    email: "alice@example.com",
    password: "password123",
    subscriptionId: "onesignal-sub-2"
  });
  assert.equal(loginB.success, true);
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

  // 3. Cross-device profile rename + avatar upload via GAS uploadPhoto
  await backend.handleApiPost({
    action: "update_profile",
    userId: alice.userId,
    sessionToken: tokenB,
    fullName: "Alice Renamed",
    email: "alice@example.com",
    username: "alice_renamed"
  });

  const avatarRes = await backend.handleApiPost({
    action: "upload_image",
    kind: "avatar",
    userId: alice.userId,
    sessionToken: tokenB,
    imageData: "data:image/jpeg;base64,ZmFrZQ==",
    fileName: "profile.jpg"
  });
  assert.equal(avatarRes.success, true);
  assert.equal(gasCalls[gasCalls.length - 1].action, "uploadPhoto");
  assert.match(avatarRes.data.avatarUrl, /^https:\/\/lh3\.googleusercontent\.com\/d\//);

  const fetchAfterRename = await backend.handleApiGet({
    action: "fetch",
    userId: alice.userId,
    sessionToken: tokenB
  });
  assert.equal(fetchAfterRename.fullName, "Alice Renamed");
  assert.equal(fetchAfterRename.username, "alice_renamed");
  assert.equal(fetchAfterRename.avatarUrl, avatarRes.data.avatarUrl);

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

  // 7. Account deletion requires OTP and cascades cleanly
  const sendDelOtp = await backend.handleApiPost({
    action: "send_delete_account_otp",
    userId: alice.userId,
    sessionToken: tokenB,
    email: "alice@example.com",
    password: "password123"
  });
  assert.equal(sendDelOtp.success, true);
  const delOtp = gasCalls[gasCalls.length - 1].otp;
  const delRes = await backend.handleApiPost({
    action: "delete_account",
    userId: alice.userId,
    sessionToken: tokenB,
    email: "alice@example.com",
    password: "password123",
    otp: delOtp
  });
  assert.equal(delRes.success, true);
  assert.equal(store.collections.get("users").size, 0);
});

test("Firestore permission-denied errors are returned cleanly as FIRESTORE_PERMISSION_DENIED", async () => {
  const modUrl = pathToFileURL(path.join(__dirname, "..", "js", "firebase-backend-core.js")).href;
  const mod = await import(modUrl);
  const throwingOps = {
    async getDocById() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "get", path: "users/1" }));
    },
    async setDocById() {
      throw new Error(JSON.stringify({ error: "Missing or insufficient permissions.", operationType: "write", path: "otp_verifications/1" }));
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
    firestoreOps: throwingOps,
    callGas: async () => ({ success: true })
  });

  const res = await backend.handleApiPost({
    action: "send_signup_otp",
    fullName: "Abhi",
    email: "abhis21104@gmail.com",
    password: "password123"
  });

  assert.equal(res.success, false);
  assert.equal(res.code, "FIRESTORE_PERMISSION_DENIED");
  assert.match(res.message, /firestore\.rules/i);
  assert.match(res.message, /notevault-250e4/i);
});

test("Field length clamping and legacy empty username fallback stay within firestore.rules limits", async () => {
  const { backend, store, gasCalls } = await createTestHarness();

  await backend.handleApiPost({
    action: "send_signup_otp",
    fullName: "Legacy User",
    email: "legacy@example.com",
    password: "password123"
  });
  const signupRes = await backend.handleApiPost({
    action: "verify_signup_otp",
    email: "legacy@example.com",
    otp: gasCalls[0].otp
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

test("Migrated GAS users with v2$250$ hashes and missing failedLoginCount/loginLockedUntilMs authenticate, lock out safely, and auto-upgrade to v3$", async () => {
  const { backend, store } = await createTestHarness();
  const { subtle } = globalThis.crypto;
  const enc = new TextEncoder();
  const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

  // Case A: v2$250$ using PBKDF2-SHA256 250 iterations
  const saltA = "gas_salt_a_1234";
  const keyMat = await subtle.importKey("raw", enc.encode("migratedPass1"), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bitsA = await subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(saltA), iterations: 250, hash: "SHA-256" },
    keyMat,
    256
  );
  const hashA = `v2$250$${saltA}$${toHex(bitsA)}`;

  // Store migrated user WITHOUT failedLoginCount or loginLockedUntilMs fields
  store.collections.set("users", new Map());
  store.collections.get("users").set("USR_MIGRATED_A", {
    userId: "USR_MIGRATED_A",
    fullName: "Migrated User A",
    email: "migrateda@example.com",
    username: "migrated_a",
    passwordHash: hashA,
    sessionToken: ""
  });

  // Wrong password should default missing failedLoginCount/loginLockedUntilMs to 0 and increment to 1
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

  // Correct password should succeed, reset counters to 0, and upgrade passwordHash to v3$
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

  // Subsequent login uses upgraded v3$ hash cleanly
  const secondLoginA = await backend.handleApiPost({
    action: "login",
    email: "migrateda@example.com",
    password: "migratedPass1"
  });
  assert.equal(secondLoginA.success, true);

  // Case B: v2$250$ using GAS iterated SHA-256 chain (salt:hash) and missing username/lockout fields
  const saltB = "gas_salt_b_5678";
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

  // Legacy migrated user with userID, avatarURL, latestDeviceID: "N/A", v2$250$ hash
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

  // Legacy migrated notes using Google Sheets field names + "N/A" placeholders + string sortOrder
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
  // Already-migrated canonical note for the same user (verify merged + sorted by Sort_Order)
  notesCol.set("NOTE_CAN_2", {
    Note_ID: "NOTE_CAN_2",
    User_ID: "USR_LEGACY_1",
    userID: "USR_LEGACY_1", // present on both to verify deduplication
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
  // Another user's legacy note must never leak
  notesCol.set("NOTE_OTHER", {
    noteID: "NOTE_OTHER",
    userID: "USR_OTHER_999",
    title: "Private Other User Note",
    status: "Active",
    sortOrder: "1"
  });
  store.collections.set("notes", notesCol);

  // Legacy migrated folder docs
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

  // 1. Login returns normalized avatarUrl and ignores "N/A" latestDeviceID
  const loginRes = await backend.handleApiPost({
    action: "login",
    email: "ranjan.migrated@example.com",
    password: "secret123"
  });
  assert.equal(loginRes.success, true);
  assert.equal(loginRes.data.avatarUrl, "https://lh3.googleusercontent.com/d/legacyAvatar123");
  assert.equal(loginRes.data.latestDeviceId, "");
  await backend.flushMigrations();

  // 2. Background migration wrote canonical fields onto NOTE_LEG_1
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

  // 3. Fetch returns deduplicated notes (sorted by Sort_Order) & normalized folders
  const fetchRes = await backend.handleApiGet({
    action: "fetch",
    userId: loginRes.data.userId,
    sessionToken: loginRes.data.sessionToken
  });
  assert.equal(fetchRes.success, true);
  assert.equal(fetchRes.data.length, 2);
  assert.equal(fetchRes.data[0].Note_ID, "NOTE_CAN_2");
  assert.equal(fetchRes.data[0].Color, "mint");
  assert.equal(fetchRes.data[0].Background, "grad:#112233:#445566:135");
  assert.equal(fetchRes.data[1].Note_ID, "NOTE_LEG_1");
  assert.equal(fetchRes.data[1].Title, "Migrated Study Plan");
  assert.equal(fetchRes.data[1].Pinned, true);
  assert.equal(fetchRes.data[1].Created_At, "01-12-2026 09:00:00 AM");
  assert.equal(fetchRes.data[1].Trashed_At, "");

  assert.equal(fetchRes.folders.length, 2);
  assert.equal(fetchRes.folders[0].Folder_ID, "FLD_2");
  assert.equal(fetchRes.folders[0].Name, "Pinned Projects");
  assert.equal(fetchRes.folders[1].Folder_ID, "FLD_1");
  assert.equal(fetchRes.folders[1].Name, "College Notes");
  assert.equal(fetchRes.folders[1].Color, "lavender");

  // 4. Editing, pinning, reordering, trashing, and deleting a legacy note all succeed with canonical fields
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
  assert.equal(editRes.data.Note_ID, freshLegId);
  assert.equal(editRes.data.User_ID, "USR_LEGACY_1");
  assert.equal(editRes.data.Category, "Ideas");
  assert.equal(editRes.data.Color, "indigo");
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

test("Google Sign-In creates new Gmail profiles with merge:true, links existing Email/Password accounts preserving all notes & data, and maps popup errors clearly", async () => {
  const { backend, store, gasCalls } = await createTestHarness();
  const modUrl = pathToFileURL(path.join(__dirname, "..", "js", "firebase-backend-core.js")).href;
  const { mapGoogleAuthErrorMessage } = await import(modUrl);

  // 1. Popup error mapping produces clear, user-friendly messages
  assert.match(mapGoogleAuthErrorMessage({ code: "auth/popup-closed-by-user" }), /closed/i);
  assert.match(mapGoogleAuthErrorMessage({ code: "auth/popup-blocked" }), /blocked/i);
  assert.match(mapGoogleAuthErrorMessage({ code: "auth/cancelled-popup-request" }), /cancelled/i);
  assert.match(mapGoogleAuthErrorMessage({ code: "auth/unauthorized-domain" }), /authorized domains/i);
  assert.match(mapGoogleAuthErrorMessage({ code: "auth/operation-not-allowed" }), /not enabled/i);
  assert.match(mapGoogleAuthErrorMessage({ code: "auth/network-request-failed" }), /network/i);

  // 2. Missing email rejected cleanly
  const missingEmailRes = await backend.handleApiPost({
    action: "google_login",
    email: "",
    fullName: "No Email"
  });
  assert.equal(missingEmailRes.success, false);
  assert.equal(missingEmailRes.code, "GOOGLE_EMAIL_MISSING");

  // 3. Brand new Gmail creates a new Firestore user profile via mergeDocById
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
  assert.equal(newGoogleRes.data.fullName, "Priya Verma");
  assert.equal(newGoogleRes.data.email, "brandnew@gmail.com");
  assert.equal(newGoogleRes.data.avatarUrl, "https://lh3.googleusercontent.com/a/priya-photo");
  assert.equal(newGoogleRes.data.latestDeviceId, "onesignal-g-1");
  assert.equal(store.mergeCalls.length, 1);
  assert.equal(store.mergeCalls[0].colName, "users");

  const storedNewUser = store.collections.get("users").get(newGoogleRes.data.userId);
  assert.match(storedNewUser.passwordHash, /^google_oauth_only\$/);
  assert.equal(storedNewUser.authProvider, "google");
  assert.equal(storedNewUser.googleLinked, true);
  assert.equal(storedNewUser.googleUid, "goog_uid_priya_1");

  // Password login on Google-only account returns helpful GOOGLE_ONLY_ACCOUNT message
  const pwAttempt = await backend.handleApiPost({
    action: "login",
    email: "brandnew@gmail.com",
    password: "anyPassword123"
  });
  assert.equal(pwAttempt.success, false);
  assert.equal(pwAttempt.code, "GOOGLE_ONLY_ACCOUNT");
  assert.match(pwAttempt.message, /Continue with Google/i);

  // 4. Existing Email+Password user with saved notes & custom avatar logs in via Google -> SAME account, ZERO data loss
  await backend.handleApiPost({
    action: "send_signup_otp",
    fullName: "Custom Ranjan Name",
    email: "existing@gmail.com",
    password: "strongPassword1",
    theme: "dark"
  });
  const signupRes = await backend.handleApiPost({
    action: "verify_signup_otp",
    email: "existing@gmail.com",
    otp: gasCalls[gasCalls.length - 1].otp
  });
  const existingUserId = signupRes.data.userId;
  const origPasswordHash = store.collections.get("users").get(existingUserId).passwordHash;

  // Upload custom avatar & add a note
  const avatarUploadRes = await backend.handleApiPost({
    action: "upload_image",
    kind: "avatar",
    userId: existingUserId,
    sessionToken: signupRes.data.sessionToken,
    imageData: "data:image/jpeg;base64,ZmFrZQ==",
    fileName: "custom.jpg"
  });
  assert.equal(avatarUploadRes.success, true);
  const customAvatarUrl = avatarUploadRes.data.avatarUrl;
  const savedNoteRes = await backend.handleApiPost({
    action: "add",
    userId: existingUserId,
    sessionToken: signupRes.data.sessionToken,
    title: "Important Old Note",
    content: "Must never be overwritten by Google login!",
    category: "KeepMe"
  });
  assert.equal(savedNoteRes.success, true);

  // Sign in with Google using the SAME Gmail address (different displayName & photoURL)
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
  assert.equal(linkedRes.data.avatarUrl, customAvatarUrl);
  assert.equal(linkedRes.data.theme, "dark");

  // Stored doc preserves original passwordHash and links googleUid
  const linkedDoc = store.collections.get("users").get(existingUserId);
  assert.equal(linkedDoc.passwordHash, origPasswordHash);
  assert.equal(linkedDoc.googleLinked, true);
  assert.equal(linkedDoc.googleUid, "goog_uid_existing_2");

  // Saved note is still intact on the linked session
  const fetchLinked = await backend.handleApiGet({
    action: "fetch",
    userId: linkedRes.data.userId,
    sessionToken: linkedRes.data.sessionToken
  });
  assert.equal(fetchLinked.success, true);
  assert.equal(fetchLinked.data.length, 1);
  assert.equal(fetchLinked.data[0].Title, "Important Old Note");
  assert.equal(fetchLinked.data[0].Category, "KeepMe");

  // Original Email+Password login STILL works!
  const pwStillWorks = await backend.handleApiPost({
    action: "login",
    email: "existing@gmail.com",
    password: "strongPassword1"
  });
  assert.equal(pwStillWorks.success, true);
  assert.equal(pwStillWorks.data.userId, existingUserId);
});




