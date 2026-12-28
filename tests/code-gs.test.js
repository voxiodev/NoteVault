const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

function createGasSandbox() {
  const sheets = new Map();

  function makeSheet(name) {
    let rows = []; // 0-indexed array of arrays

    function ensureShape(rIdx, cIdx) {
      while (rows.length <= rIdx) rows.push([]);
      for (let r = 0; r < rows.length; r++) {
        while (rows[r].length <= cIdx) rows[r].push("");
      }
    }

    const sheetObj = {
      getName: () => name,
      getLastRow: () => rows.length,
      getLastColumn: () => rows.reduce((max, r) => Math.max(max, r.length), 0),
      setFrozenRows: () => {},
      insertRowBefore: (row1) => {
        rows.splice(row1 - 1, 0, []);
      },
      deleteRow: (row1) => {
        rows.splice(row1 - 1, 1);
      },
      deleteColumn: (col1) => {
        for (let r = 0; r < rows.length; r++) {
          if (col1 - 1 < rows[r].length) {
            rows[r].splice(col1 - 1, 1);
          }
        }
      },
      getDataRange: () => {
        const lastR = Math.max(1, sheetObj.getLastRow());
        const lastC = Math.max(1, sheetObj.getLastColumn());
        return sheetObj.getRange(1, 1, lastR, lastC);
      },
      getRange: (row1, col1, numRows = 1, numCols = 1) => {
        const rangeObj = {
          setFontWeight: () => rangeObj,
          setNumberFormat: () => rangeObj,
          getValue: () => {
            const src = rows[row1 - 1] || [];
            return src[col1 - 1] !== undefined ? src[col1 - 1] : "";
          },
          getValues: () => {
            const out = [];
            for (let r = 0; r < numRows; r++) {
              const src = rows[row1 - 1 + r] || [];
              const slice = [];
              for (let c = 0; c < numCols; c++) {
                slice.push(src[col1 - 1 + c] !== undefined ? src[col1 - 1 + c] : "");
              }
              out.push(slice);
            }
            return out;
          },
          setValues: (vals) => {
            for (let r = 0; r < vals.length; r++) {
              ensureShape(row1 - 1 + r, col1 - 1 + (vals[r].length - 1));
              for (let c = 0; c < vals[r].length; c++) {
                rows[row1 - 1 + r][col1 - 1 + c] = vals[r][c];
              }
            }
            return rangeObj;
          },
          setValue: (val) => rangeObj.setValues([[val]])
        };
        return rangeObj;
      }
    };
    return sheetObj;
  }

  const ss = {
    getSheetByName: (name) => sheets.get(name) || null,
    getSheets: () => Array.from(sheets.values()),
    insertSheet: (name) => {
      const s = makeSheet(name);
      sheets.set(name, s);
      return s;
    }
  };

  const propsStore = new Map();
  const cacheStore = new Map();

  const sandbox = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {},
        releaseLock: () => {}
      })
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (propsStore.has(k) ? propsStore.get(k) : null),
        setProperty: (k, v) => { propsStore.set(k, String(v)); },
        deleteProperty: (k) => { propsStore.delete(k); }
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
        put: (k, v) => { cacheStore.set(k, String(v)); },
        remove: (k) => { cacheStore.delete(k); }
      })
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: "SHA-256" },
      Charset: { UTF_8: "utf8" },
      getUuid: () => crypto.randomUUID(),
      computeDigest: (_alg, str) => Array.from(crypto.createHash("sha256").update(String(str)).digest()),
      formatDate: (date) => {
        const d = date instanceof Date ? date : new Date(date || Date.now());
        const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
        const pad = (n) => String(n).padStart(2, "0");
        const day = pad(ist.getUTCDate());
        const month = pad(ist.getUTCMonth() + 1);
        const year = ist.getUTCFullYear();
        let h = ist.getUTCHours();
        const ampm = h >= 12 ? "PM" : "AM";
        h = h % 12 || 12;
        return `${day}-${month}-${year} ${pad(h)}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())} ${ampm}`;
      },
      base64Decode: (b64) => Array.from(Buffer.from(String(b64), "base64")),
      newBlob: (bytes, mimeType, name) => ({ bytes, mimeType, name })
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (txt) => ({
        setMimeType: () => ({
          getContent: () => txt
        })
      })
    },
    Date,
    Object,
    Array,
    String,
    Number,
    Boolean,
    Math,
    JSON,
    parseInt,
    isNaN,
    decodeURIComponent
  };

  const logs = [];
  let urlFetchHandler = null;
  const driveFiles = [];
  sandbox.DriveApp = {
    Access: { ANYONE_WITH_LINK: "ANYONE_WITH_LINK" },
    Permission: { VIEW: "VIEW" },
    getFolderById: (folderId) => ({
      createFile: (blob) => {
        const fileId = "drv_" + (driveFiles.length + 1) + "_abc";
        const record = {
          id: fileId,
          folderId,
          blob,
          access: null,
          permission: null,
          description: "",
          trashed: false
        };
        driveFiles.push(record);
        return {
          getId: () => fileId,
          setSharing: (access, permission) => {
            record.access = access;
            record.permission = permission;
          },
          setDescription: (desc) => {
            record.description = String(desc || "");
          },
          getDescription: () => record.description,
          setTrashed: (flag) => {
            record.trashed = Boolean(flag);
          }
        };
      }
    }),
    getFileById: (fileId) => {
      const record = driveFiles.find((f) => f.id === fileId);
      if (!record) throw new Error("File not found: " + fileId);
      return {
        getId: () => record.id,
        getDescription: () => record.description || "",
        setTrashed: (flag) => {
          record.trashed = Boolean(flag);
        }
      };
    }
  };
  sandbox.UrlFetchApp = {
    fetch: (url, opts) => {
      if (typeof urlFetchHandler === "function") {
        return urlFetchHandler(url, opts);
      }
      throw new Error("UrlFetchApp mock not configured");
    }
  };
  const sentEmails = [];
  sandbox.MailApp = {
    getRemainingDailyQuota: () => 100,
    sendEmail: (opts) => {
      sentEmails.push(opts);
    }
  };

  sandbox.Logger = {
    log: (msg) => logs.push(String(msg))
  };
  sandbox.console = {
    log: (msg) => logs.push(String(msg)),
    error: (msg) => logs.push("ERROR:" + String(msg))
  };

  const code = fs.readFileSync(path.join(__dirname, "..", "Code.gs"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "Code.gs" });

  function callPost(payload) {
    const out = sandbox.doPost({
      parameter: {},
      postData: { contents: JSON.stringify(payload) }
    });
    return JSON.parse(out.getContent());
  }

  function callGet(params) {
    const out = sandbox.doGet({ parameter: params });
    return JSON.parse(out.getContent());
  }

  return {
    callPost,
    callGet,
    ss,
    sandbox,
    propsStore,
    logs,
    driveFiles,
    sentEmails,
    setUrlFetchHandler: (fn) => { urlFetchHandler = fn; }
  };
}

test("Code.gs end-to-end sharing: public link toggle, view/edit, anonymous ?share= fetch, collaborator access, and delete cleanup", () => {
  const gas = createGasSandbox();

  // 1. Signup owner & second user
  const ownerSignup = gas.callPost({
    action: "signup",
    fullName: "Alice Owner",
    email: "alice@example.com",
    username: "alice_owner",
    password: "password123",
    pin: "1234"
  });
  assert.equal(ownerSignup.success, true);
  const owner = ownerSignup.data;

  const bobSignup = gas.callPost({
    action: "signup",
    fullName: "Bob Collaborator",
    email: "bob@example.com",
    username: "bob_collab",
    password: "password123",
    pin: "5678"
  });
  assert.equal(bobSignup.success, true);
  const bob = bobSignup.data;

  // 2. Owner adds a note
  const addRes = gas.callPost({
    action: "add",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    title: "Launch Checklist",
    category: "Work",
    content: "Initial launch items",
    color: "sky",
    pinned: "true"
  });
  assert.equal(addRes.success, true);
  const noteId = addRes.data.Note_ID;

  // 3. Turn ON Public link access (view only) with client token
  const updateViewRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    ownerName: owner.fullName,
    ownerEmail: owner.email,
    publicEnabled: "true",
    publicPermission: "view",
    publicToken: "client_share_token_1234567890"
  });
  assert.equal(updateViewRes.success, true);
  assert.equal(updateViewRes.data.publicEnabled, true);
  assert.equal(updateViewRes.data.publicPermission, "view");
  assert.equal(updateViewRes.data.publicToken, "client_share_token_1234567890");
  assert.equal(updateViewRes.data.ownerName, "Alice Owner");

  // 4. Unauthenticated user opens ?share=<token>
  const pubGet = gas.callGet({
    action: "get_public_share",
    token: "client_share_token_1234567890"
  });
  assert.equal(pubGet.success, true);
  assert.equal(pubGet.data.ownerName, "Alice Owner");
  assert.equal(pubGet.data.permission, "view");
  assert.equal(pubGet.data.note.Title, "Launch Checklist");
  assert.equal(pubGet.data.note.Content, "Initial launch items");

  // 5. Reject unauthenticated edit while permission is view-only
  const blockedEdit = gas.callPost({
    action: "edit_public_share",
    token: "client_share_token_1234567890",
    title: "Hacked",
    category: "Work",
    content: "Should not save"
  });
  assert.equal(blockedEdit.success, false);
  assert.match(blockedEdit.message, /view-only/i);

  // 6. Switch public link to Editor and edit anonymously
  const updateEditRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "true",
    publicPermission: "edit"
  });
  assert.equal(updateEditRes.success, true);
  assert.equal(updateEditRes.data.publicPermission, "edit");
  assert.equal(updateEditRes.data.publicToken, "client_share_token_1234567890");

  const pubEdit = gas.callPost({
    action: "edit_public_share",
    token: "client_share_token_1234567890",
    title: "Launch Checklist v2",
    category: "Work",
    content: "Updated via public editor link",
    editorName: "Guest Editor"
  });
  assert.equal(pubEdit.success, true);
  assert.equal(pubEdit.data.note.Title, "Launch Checklist v2");
  assert.equal(pubEdit.data.lastEditedBy, "Guest Editor");

  // Verify owner fetch sees the public editor's update in Notes_Data!
  const ownerNotes = gas.callGet({
    action: "fetch",
    userId: owner.userId,
    sessionToken: owner.sessionToken
  });
  assert.equal(ownerNotes.success, true);
  assert.equal(ownerNotes.data[0].Title, "Launch Checklist v2");

  // 7. Invite Bob as collaborator (editor) and list_shares for Bob
  const addCollab = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "bob@example.com",
    permission: "edit"
  });
  assert.equal(addCollab.success, true);
  assert.equal(addCollab.data.collaborators.length, 1);

  const bobShares = gas.callGet({
    action: "list_shares",
    userId: bob.userId,
    sessionToken: bob.sessionToken
  });
  assert.equal(bobShares.success, true);
  assert.equal(bobShares.data.sharedWithMe.length, 1);
  assert.equal(bobShares.data.sharedWithMe[0].note.Title, "Launch Checklist v2");

  // Bob edits via edit_collaborator_note
  const bobEdit = gas.callPost({
    action: "edit_collaborator_note",
    userId: bob.userId,
    sessionToken: bob.sessionToken,
    ownerId: owner.userId,
    noteId,
    title: "Launch Checklist v3",
    category: "Work",
    content: "Updated by Bob"
  });
  assert.equal(bobEdit.success, true);
  assert.equal(bobEdit.data.lastEditedBy, "Bob Collaborator");

  // 8. Turning OFF public access clears the token and permanently invalidates the old ?share= link
  const disablePub = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "false"
  });
  assert.equal(disablePub.success, true);
  assert.equal(disablePub.data.publicEnabled, false);
  assert.equal(disablePub.data.publicToken, "");

  const disabledLookup = gas.callGet({
    action: "get_public_share",
    token: "client_share_token_1234567890"
  });
  assert.equal(disabledLookup.success, false);
  assert.equal(disabledLookup.code, "LINK_INVALID");

  // 9. Re-enabling generates a fresh token; the old token stays permanently invalid
  const reenableRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "true"
  });
  assert.equal(reenableRes.success, true);
  assert.ok(reenableRes.data.publicToken);
  assert.notEqual(reenableRes.data.publicToken, "client_share_token_1234567890");
  assert.equal(
    gas.callGet({ action: "get_public_share", token: "client_share_token_1234567890" }).success,
    false
  );
  const newToken = reenableRes.data.publicToken;
  assert.equal(gas.callGet({ action: "get_public_share", token: newToken }).success, true);

  gas.callPost({ action: "trash", userId: owner.userId, sessionToken: owner.sessionToken, noteId });
  const trashedLookup = gas.callGet({ action: "get_public_share", token: newToken });
  assert.equal(trashedLookup.success, false);

  gas.callPost({ action: "delete", userId: owner.userId, sessionToken: owner.sessionToken, noteId });
  const afterDelete = gas.callGet({
    action: "list_shares",
    userId: owner.userId,
    sessionToken: owner.sessionToken
  });
  assert.equal(afterDelete.data.owned.length, 0);
});

test("Code.gs auto-deletes Shared_Notes row when public link is turned off with no collaborators, and preserves row while collaborators exist", () => {
  const gas = createGasSandbox();
  const owner = gas.callPost({
    action: "signup",
    fullName: "Alice Owner",
    email: "alice@example.com",
    username: "alice_row_del",
    password: "password123",
    pin: "1234"
  }).data;

  const noteId = gas.callPost({
    action: "add",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    title: "Temp Public Note",
    content: "Will be turned off"
  }).data.Note_ID;

  const sharedSheet = gas.ss.getSheetByName("Shared_Notes");
  assert.equal(sharedSheet.getDataRange().getValues().length, 1);

  // Turning on public link creates a row in Shared_Notes
  const enableRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "true",
    publicPermission: "view",
    publicToken: "temp_row_delete_token_123456"
  });
  assert.equal(enableRes.success, true);
  assert.equal(sharedSheet.getDataRange().getValues().length, 2);
  assert.equal(gas.callGet({ action: "get_public_share", token: "temp_row_delete_token_123456" }).success, true);

  // Turning off public link with no collaborators invalidates token AND deletes row from Shared_Notes
  const disableRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "false"
  });
  assert.equal(disableRes.success, true);
  assert.equal(disableRes.data.publicEnabled, false);
  assert.equal(disableRes.data.publicToken, "");
  assert.equal(sharedSheet.getDataRange().getValues().length, 1);
  assert.equal(gas.callGet({ action: "get_public_share", token: "temp_row_delete_token_123456" }).success, false);

  // Calling update_share with publicEnabled:false when no row exists must NOT insert a dead row
  const noopRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "false",
    publicPermission: "edit"
  });
  assert.equal(noopRes.success, true);
  assert.equal(sharedSheet.getDataRange().getValues().length, 1);

  // Re-enable public link AND add a collaborator -> row exists
  const reenableRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "true",
    publicPermission: "view"
  });
  const secondToken = reenableRes.data.publicToken;
  assert.notEqual(secondToken, "temp_row_delete_token_123456");
  gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "friend@example.com",
    permission: "view"
  });
  assert.equal(sharedSheet.getDataRange().getValues().length, 2);

  // Turning off public link while a collaborator exists keeps the row (with link invalidated)
  gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "false"
  });
  assert.equal(sharedSheet.getDataRange().getValues().length, 2);
  assert.equal(gas.callGet({ action: "get_public_share", token: secondToken }).success, false);

  // Removing the last collaborator while public link is OFF deletes the Shared_Notes row automatically
  const remRes = gas.callPost({
    action: "remove_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "friend@example.com"
  });
  assert.equal(remRes.success, true);
  assert.equal(remRes.data.collaborators.length, 0);
  assert.equal(sharedSheet.getDataRange().getValues().length, 1);
});

test("Code.gs update_profile updates name and email/username, blocks duplicates, and syncs shares", () => {
  const gas = createGasSandbox();

  const alice = gas.callPost({
    action: "signup",
    fullName: "Alice Old",
    email: "alice@example.com",
    username: "alice_old",
    password: "password123",
    pin: "1234"
  }).data;

  gas.callPost({
    action: "signup",
    fullName: "Bob Existing",
    email: "bob@example.com",
    username: "bob_existing",
    password: "password123",
    pin: "5678"
  });

  // Add note and share it with bob
  const noteId = gas.callPost({
    action: "add",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    title: "Shared Spec",
    category: "Work",
    content: "Profile sync test"
  }).data.Note_ID;

  gas.callPost({
    action: "update_share",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    noteId,
    ownerName: alice.fullName,
    ownerEmail: alice.email,
    publicEnabled: "true",
    publicPermission: "view",
    publicToken: "share_tok_profile_update_01"
  });

  // Name-only update succeeds directly WITHOUT sending any OTP email
  const nameOnlyRes = gas.callPost({
    action: "update_profile",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    fullName: "Alice Renamed",
    email: "alice@example.com"
  });
  assert.equal(nameOnlyRes.success, true);
  assert.equal(nameOnlyRes.data.fullName, "Alice Renamed");
  assert.equal(nameOnlyRes.data.email, "alice@example.com");
  assert.equal(gas.sentEmails.length, 0);

  // Direct update_profile with a changed email is blocked with OTP_REQUIRED
  const unverifiedEmailRes = gas.callPost({
    action: "update_profile",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    fullName: "Alice Renamed",
    email: "alice.new@example.com"
  });
  assert.equal(unverifiedEmailRes.success, false);
  assert.equal(unverifiedEmailRes.code, "OTP_REQUIRED");

  // Reject duplicate email on send_profile_email_otp
  const dupOtpRes = gas.callPost({
    action: "send_profile_email_otp",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    fullName: "Alice New",
    newEmail: "bob@example.com"
  });
  assert.equal(dupOtpRes.success, false);
  assert.equal(dupOtpRes.code, "EMAIL_EXISTS");
  assert.equal(gas.sentEmails.length, 0);

  // Send 6-digit OTP to valid new email
  const sendOtpRes = gas.callPost({
    action: "send_profile_email_otp",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    fullName: "Alice New",
    newEmail: "alice.new@example.com"
  });
  assert.equal(sendOtpRes.success, true);
  assert.equal(gas.sentEmails.length, 1);
  assert.equal(gas.sentEmails[0].to, "alice.new@example.com");
  const otpMatch = String(gas.sentEmails[0].body || "").match(/\b(\d{6})\b/);
  assert.ok(otpMatch, "Expected 6-digit OTP in email body");
  const sentOtp = otpMatch[1];

  // Wrong OTP is rejected with OTP_INVALID
  const badVerifyRes = gas.callPost({
    action: "verify_profile_email_otp",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    fullName: "Alice New",
    newEmail: "alice.new@example.com",
    otp: sentOtp === "000000" ? "111111" : "000000"
  });
  assert.equal(badVerifyRes.success, false);
  assert.equal(badVerifyRes.code, "OTP_INVALID");

  // Valid 6-digit OTP completes email + name change
  const okVerifyRes = gas.callPost({
    action: "verify_profile_email_otp",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    fullName: "Alice New",
    newEmail: "alice.new@example.com",
    otp: sentOtp
  });
  assert.equal(okVerifyRes.success, true);
  assert.equal(okVerifyRes.data.fullName, "Alice New");
  assert.equal(okVerifyRes.data.email, "alice.new@example.com");

  // Old email cannot log in; new email can log in
  const oldLogin = gas.callPost({ action: "login", email: "alice@example.com", password: "password123" });
  assert.equal(oldLogin.success, false);
  const newLogin = gas.callPost({ action: "login", email: "alice.new@example.com", password: "password123" });
  assert.equal(newLogin.success, true);
  assert.equal(newLogin.data.fullName, "Alice New");

  // Share metadata reflects updated owner name
  const pubGet = gas.callGet({ action: "get_public_share", token: "share_tok_profile_update_01" });
  assert.equal(pubGet.success, true);
  assert.equal(pubGet.data.ownerName, "Alice New");
});

test("Code.gs removes PIN/PIN_Hash via cleanupUnusedColumns and auto-syncs removed schema columns safely", () => {
  const gas = createGasSandbox();

  // Seed legacy Users_Data sheet containing Pin & PIN_Hash columns alongside real user data
  const usersSheet = gas.ss.insertSheet("Users_Data");
  usersSheet.getRange(1, 1, 2, 12).setValues([
    ["User_ID", "Full_Name", "Email", "Username", "Password_Hash", "Pin", "PIN_Hash", "Session_Token", "Created_At", "Theme", "Avatar_URL", "LatestDeviceID"],
    ["USR_1", "Alice", "alice@example.com", "alice", "hash_pw", "1234", "hash_pin", "tok_1", "14-12-2026 07:30:00 PM", "dark", "", "N/A"]
  ]);

  // Also seed a sheet with an extra column that is not in active SCHEMA_CONFIG
  const notesSheet = gas.ss.insertSheet("Notes_Data");
  notesSheet.getRange(1, 1, 2, 4).setValues([
    ["Note_ID", "User_ID", "Old_Legacy_Col", "Title"],
    ["N_1", "USR_1", "obsolete-data", "Keep Me"]
  ]);

  // Run one-time cleanup function
  const res = gas.sandbox.cleanupUnusedColumns();
  assert.equal(res.success, true);

  const userHeaders = usersSheet.getRange(1, 1, 1, usersSheet.getLastColumn()).getValues()[0];
  assert.equal(userHeaders.includes("Pin"), false);
  assert.equal(userHeaders.includes("PIN_Hash"), false);
  assert.equal(userHeaders.includes("Email"), true);
  assert.equal(userHeaders.includes("Password_Hash"), true);

  const aliceRow = usersSheet.getRange(2, 1, 1, userHeaders.length).getValues()[0];
  assert.equal(aliceRow[userHeaders.indexOf("User_ID")], "USR_1");
  assert.equal(aliceRow[userHeaders.indexOf("Email")], "alice@example.com");
  assert.equal(aliceRow[userHeaders.indexOf("Password_Hash")], "hash_pw");
  assert.equal(aliceRow[userHeaders.indexOf("Session_Token")], "tok_1");

  // Extra unused column removed from Notes_Data while active data stays intact
  const noteHeaders = notesSheet.getRange(1, 1, 1, notesSheet.getLastColumn()).getValues()[0];
  assert.equal(noteHeaders.includes("Old_Legacy_Col"), false);
  const noteRow = notesSheet.getRange(2, 1, 1, noteHeaders.length).getValues()[0];
  assert.equal(noteRow[noteHeaders.indexOf("Note_ID")], "N_1");
  assert.equal(noteRow[noteHeaders.indexOf("Title")], "Keep Me");

  // Auto-sync test: if a new obsolete column appears or deployment schema changes,
  // doPost automatically removes it without hurting active columns
  usersSheet.getRange(1, userHeaders.length + 1).setValue("Pin");
  usersSheet.getRange(2, userHeaders.length + 1).setValue("9999");
  const health = gas.callPost({ action: "health" });
  assert.equal(health.success, true);
  const headersAfterPost = usersSheet.getRange(1, 1, 1, usersSheet.getLastColumn()).getValues()[0];
  assert.equal(headersAfterPost.includes("Pin"), false);
  assert.equal(usersSheet.getRange(2, headersAfterPost.indexOf("Email") + 1).getValue(), "alice@example.com");
  assert.equal(headersAfterPost.includes("PIN_Hash"), false);

  // update_pin and legacy PIN reset_password endpoints are disabled
  assert.equal(gas.callPost({ action: "update_pin", userId: "USR_1", sessionToken: "tok_1" }).success, false);
  assert.equal(gas.callPost({ action: "reset_password", email: "alice@example.com", pin: "1234", newPassword: "newpassword" }).success, false);
});

test("Code.gs enforces single-device login: new login immediately invalidates old device and prevents old logout from kicking active device", () => {
  const gas = createGasSandbox();

  // Signup creates Device A session
  const signupRes = gas.callPost({
    action: "signup",
    fullName: "Single Device User",
    email: "single@example.com",
    username: "single_device",
    password: "password123",
    pin: "4321"
  });
  assert.equal(signupRes.success, true);
  const userId = signupRes.data.userId;
  const tokenA = signupRes.data.sessionToken;

  // Device A is valid
  const checkA1 = gas.callGet({ action: "check_session", userId, sessionToken: tokenA });
  assert.equal(checkA1.success, true);
  assert.equal(checkA1.data.valid, true);

  const fetchA1 = gas.callGet({ action: "fetch", userId, sessionToken: tokenA });
  assert.equal(fetchA1.success, true);

  // Device B logs in with same username/password
  const loginB = gas.callPost({
    action: "login",
    email: "single@example.com",
    password: "password123"
  });
  assert.equal(loginB.success, true);
  const tokenB = loginB.data.sessionToken;
  assert.notEqual(tokenB, tokenA);

  // Device A is immediately invalidated on check_session, fetch, and write actions
  const checkA2 = gas.callGet({ action: "check_session", userId, sessionToken: tokenA });
  assert.equal(checkA2.success, false);
  assert.equal(checkA2.code, "SESSION_REPLACED");
  assert.match(checkA2.message, /another device/i);

  const fetchA2 = gas.callGet({ action: "fetch", userId, sessionToken: tokenA });
  assert.equal(fetchA2.success, false);
  assert.equal(fetchA2.code, "SESSION_REPLACED");
  assert.match(fetchA2.message, /unauthorized/i);

  const addA2 = gas.callPost({
    action: "add",
    userId,
    sessionToken: tokenA,
    title: "Stale Device Note",
    category: "General",
    content: "Should be blocked"
  });
  assert.equal(addA2.success, false);
  assert.match(addA2.message, /unauthorized/i);

  // Old User_Sessions rows should be cleared so only Device B remains
  const sessSheet = gas.ss.getSheetByName("User_Sessions");
  const sessRows = sessSheet.getDataRange().getValues();
  const activeTokensForUser = sessRows
    .slice(1)
    .filter((row) => row[1] === userId)
    .map((row) => row[0]);
  assert.deepEqual(activeTokensForUser, [tokenB]);

  // Device A sending logout with stale token must NOT log out Device B
  const staleLogout = gas.callPost({ action: "logout", userId, sessionToken: tokenA });
  assert.equal(staleLogout.success, true);

  const checkB1 = gas.callGet({ action: "check_session", userId, sessionToken: tokenB });
  assert.equal(checkB1.success, true);
  assert.equal(checkB1.data.valid, true);

  // Device B can fetch notes cleanly
  const fetchB1 = gas.callGet({ action: "fetch", userId, sessionToken: tokenB });
  assert.equal(fetchB1.success, true);

  // When Device B logs out explicitly, tokenB is invalidated
  const activeLogout = gas.callPost({ action: "logout", userId, sessionToken: tokenB });
  assert.equal(activeLogout.success, true);
  const checkB2 = gas.callGet({ action: "check_session", userId, sessionToken: tokenB });
  assert.equal(checkB2.success, false);
  assert.equal(checkB2.code, "SESSION_REPLACED");

  // Re-login Device C and confirm update_password revokes it
  const loginC = gas.callPost({ action: "login", email: "single@example.com", password: "password123" });
  const tokenC = loginC.data.sessionToken;
  assert.equal(gas.callGet({ action: "check_session", userId, sessionToken: tokenC }).success, true);
  const resetRes = gas.callPost({
    action: "update_password",
    userId,
    sessionToken: tokenC,
    newPassword: "newpassword789"
  });
  assert.equal(resetRes.success, true);
  assert.equal(gas.callGet({ action: "check_session", userId, sessionToken: tokenC }).success, false);
});

test("notes support Reminder_At on add, fetch, edit, reminder action, and clear on trash", () => {
  const gas = createGasSandbox();
  const signup = gas.callPost({
    action: "signup",
    fullName: "Rem User",
    email: "rem@example.com",
    username: "rem_user",
    password: "password123",
    pin: "1234"
  });
  assert.equal(signup.success, true);
  const { userId, sessionToken } = signup.data;

  const iso1 = "2026-12-26T15:00:00.000Z";
  const iso2 = "2026-12-27T09:30:00.000Z";

  const addRes = gas.callPost({
    action: "add",
    userId,
    sessionToken,
    title: "Call dentist",
    content: "Confirm morning appointment",
    reminderAt: iso1
  });
  assert.equal(addRes.success, true);
  assert.equal(addRes.data.Reminder_At, iso1);
  const noteId = addRes.data.Note_ID;

  const fetch1 = gas.callGet({ action: "fetch", userId, sessionToken });
  assert.equal(fetch1.success, true);
  assert.equal(fetch1.data[0].Reminder_At, iso1);

  const remRes = gas.callPost({
    action: "reminder",
    userId,
    sessionToken,
    noteId,
    reminderAt: iso2
  });
  assert.equal(remRes.success, true);
  assert.equal(remRes.data.Reminder_At, iso2);

  const editRes = gas.callPost({
    action: "edit",
    userId,
    sessionToken,
    noteId,
    title: "Call dentist tomorrow",
    reminderAt: ""
  });
  assert.equal(editRes.success, true);
  assert.equal(editRes.data.Reminder_At, "");

  gas.callPost({ action: "reminder", userId, sessionToken, noteId, reminderAt: iso2 });
  const trashRes = gas.callPost({ action: "trash", userId, sessionToken, noteId });
  assert.equal(trashRes.success, true);
  const fetchAfterTrash = gas.callGet({ action: "fetch", userId, sessionToken });
  assert.equal(fetchAfterTrash.data[0].Status, "Trashed");
  assert.equal(fetchAfterTrash.data[0].Reminder_At, "");
});

test("delete_account enforces session, email, password, and PIN checks and cascades user data cleanup", () => {
  const gas = createGasSandbox();

  const aliceSignup = gas.callPost({
    action: "signup",
    fullName: "Alice Delete",
    email: "alice.del@example.com",
    username: "alice_del",
    password: "StrongPassword1!",
    pin: "2468"
  });
  assert.equal(aliceSignup.success, true);
  const alice = aliceSignup.data;

  const bobSignup = gas.callPost({
    action: "signup",
    fullName: "Bob Keep",
    email: "bob.keep@example.com",
    username: "bob_keep",
    password: "OtherPassword2!",
    pin: "1357"
  });
  assert.equal(bobSignup.success, true);
  const bob = bobSignup.data;

  // Add notes for both Alice and Bob
  const aliceNote = gas.callPost({
    action: "add",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    title: "Alice Private",
    content: "Should be removed"
  });
  assert.equal(aliceNote.success, true);

  const bobNote = gas.callPost({
    action: "add",
    userId: bob.userId,
    sessionToken: bob.sessionToken,
    title: "Bob Private",
    content: "Should remain"
  });
  assert.equal(bobNote.success, true);

  // Share Alice's note with Bob, and Bob's note with Alice
  assert.equal(
    gas.callPost({
      action: "update_share",
      userId: alice.userId,
      sessionToken: alice.sessionToken,
      noteId: aliceNote.data.Note_ID,
      publicEnabled: true,
      publicPermission: "view"
    }).success,
    true
  );
  assert.equal(
    gas.callPost({
      action: "add_collaborator",
      userId: alice.userId,
      sessionToken: alice.sessionToken,
      noteId: aliceNote.data.Note_ID,
      email: "bob.keep@example.com",
      permission: "edit"
    }).success,
    true
  );
  assert.equal(
    gas.callPost({
      action: "add_collaborator",
      userId: bob.userId,
      sessionToken: bob.sessionToken,
      noteId: bobNote.data.Note_ID,
      email: "alice.del@example.com",
      permission: "view"
    }).success,
    true
  );

  // Invalid session rejected
  const badSession = gas.callPost({
    action: "delete_account",
    userId: alice.userId,
    sessionToken: "wrong-token",
    email: "alice.del@example.com",
    password: "StrongPassword1!",
    pin: "2468"
  });
  assert.equal(badSession.success, false);
  assert.equal(badSession.code, "UNAUTHORIZED");

  // Wrong email rejected
  const badEmail = gas.callPost({
    action: "delete_account",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "bob.keep@example.com",
    password: "StrongPassword1!",
    pin: "2468"
  });
  assert.equal(badEmail.success, false);
  assert.equal(badEmail.code, "INVALID_CREDENTIALS");

  // Wrong password rejected
  const badPass = gas.callPost({
    action: "delete_account",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "alice.del@example.com",
    password: "WrongPassword!"
  });
  assert.equal(badPass.success, false);
  assert.equal(badPass.code, "INVALID_CREDENTIALS");

  // Wrong email/password never sends deletion OTP
  const badSendEmail = gas.callPost({
    action: "send_delete_account_otp",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "bob.keep@example.com",
    password: "StrongPassword1!"
  });
  assert.equal(badSendEmail.success, false);
  assert.equal(badSendEmail.code, "INVALID_CREDENTIALS");

  const badSendPass = gas.callPost({
    action: "send_delete_account_otp",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "alice.del@example.com",
    password: "WrongPassword!"
  });
  assert.equal(badSendPass.success, false);
  assert.equal(badSendPass.code, "INVALID_CREDENTIALS");
  assert.equal(gas.sentEmails.length, 0);

  // Valid credentials send 6-digit deletion OTP email
  const sendDelOtp = gas.callPost({
    action: "send_delete_account_otp",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "ALICE.DEL@example.com",
    password: "StrongPassword1!"
  });
  assert.equal(sendDelOtp.success, true);
  assert.equal(sendDelOtp.targetEmail, "alice.del@example.com");
  assert.equal(gas.sentEmails.length, 1);
  assert.equal(gas.sentEmails[0].to, "alice.del@example.com");
  const delOtpMatch = String(gas.sentEmails[0].body || "").match(/\b(\d{6})\b/);
  assert.ok(delOtpMatch, "Expected 6-digit deletion OTP in email body");
  const delOtp = delOtpMatch[1];

  // Missing OTP is rejected without deleting anything
  const missingOtpRes = gas.callPost({
    action: "delete_account",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "ALICE.DEL@example.com",
    password: "StrongPassword1!"
  });
  assert.equal(missingOtpRes.success, false);
  assert.equal(missingOtpRes.code, "OTP_REQUIRED");

  // Wrong OTP is rejected without deleting anything
  const badOtpRes = gas.callPost({
    action: "delete_account",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "ALICE.DEL@example.com",
    password: "StrongPassword1!",
    otp: delOtp === "000000" ? "111111" : "000000"
  });
  assert.equal(badOtpRes.success, false);
  assert.equal(badOtpRes.code, "OTP_INVALID");

  // Alice's note is still intact after rejected attempts
  const stillThere = gas.callGet({
    action: "fetch",
    userId: alice.userId,
    sessionToken: alice.sessionToken
  });
  assert.equal(stillThere.success, true);
  assert.equal(stillThere.data.length, 1);

  // Valid deletion with verified 6-digit OTP succeeds
  const delRes = gas.callPost({
    action: "delete_account",
    userId: alice.userId,
    sessionToken: alice.sessionToken,
    email: "ALICE.DEL@example.com",
    password: "StrongPassword1!",
    otp: delOtp
  });
  assert.equal(delRes.success, true);

  // Alice can no longer log in or validate session
  assert.equal(
    gas.callPost({ action: "login", email: "alice.del@example.com", password: "StrongPassword1!" }).success,
    false
  );
  assert.equal(
    gas.callGet({ action: "check_session", userId: alice.userId, sessionToken: alice.sessionToken }).success,
    false
  );

  // Verify Alice's rows are completely removed from every sheet while Bob's stay intact
  const usersRows = gas.ss.getSheetByName("Users_Data").getDataRange().getValues();
  assert.equal(usersRows.length, 2); // header + Bob
  assert.equal(usersRows[1][2], "bob.keep@example.com");

  const notesRows = gas.ss.getSheetByName("Notes_Data").getDataRange().getValues();
  assert.equal(notesRows.length, 2); // header + Bob's note
  assert.equal(notesRows[1][1], bob.userId);

  const sharedRows = gas.ss.getSheetByName("Shared_Notes").getDataRange().getValues();
  assert.equal(sharedRows.length, 2); // header + Bob's share (created when Alice was added as collaborator)
  assert.equal(sharedRows[1][2], bob.userId);

  const collabRows = gas.ss.getSheetByName("Note_Collaborators").getDataRange().getValues();
  assert.equal(collabRows.length, 1); // header only; both Alice-owned and Alice-collab rows removed

  const sessionRows = gas.ss.getSheetByName("User_Sessions").getDataRange().getValues();
  assert.ok(sessionRows.slice(1).every((r) => r[1] === bob.userId));
});

test("v2 salted hashing, legacy upgrade, rate limiting, unified errors, check_session data, and trash/purge share cleanup", () => {
  const gas = createGasSandbox();

  // Signup stores salted v2$ hashes (never raw SHA-256)
  const su = gas.callPost({
    action: "signup",
    fullName: "Sec User",
    email: "sec@example.com",
    username: "sec_user",
    password: "MyPassword1!",
    pin: "4321",
    theme: "light"
  });
  assert.equal(su.success, true);
  const { userId, sessionToken } = su.data;

  const usersSheet = gas.ss.getSheetByName("Users_Data");
  const uRows = usersSheet.getDataRange().getValues();
  assert.ok(String(uRows[1][4]).startsWith("v2$"));

  // check_session returns verified user profile fields
  const cs = gas.callPost({ action: "check_session", userId, sessionToken });
  assert.equal(cs.success, true);
  assert.equal(cs.data.valid, true);
  assert.equal(cs.data.userId, userId);
  assert.equal(cs.data.email, "sec@example.com");
  assert.equal(cs.data.fullName, "Sec User");
  assert.equal(cs.data.theme, "light");

  // Unified login error message prevents account enumeration
  const unknownLogin = gas.callPost({ action: "login", email: "nobody@example.com", password: "wrong" });
  const wrongPwLogin = gas.callPost({ action: "login", email: "sec@example.com", password: "wrong" });
  assert.equal(unknownLogin.success, false);
  assert.equal(wrongPwLogin.success, false);
  assert.equal(unknownLogin.message, wrongPwLogin.message);

  // Rate limit triggers after 5 failed login attempts
  for (let i = 0; i < 4; i++) {
    gas.callPost({ action: "login", email: "sec@example.com", password: "wrong" });
  }
  const blockedLogin = gas.callPost({ action: "login", email: "sec@example.com", password: "MyPassword1!" });
  assert.equal(blockedLogin.success, false);
  assert.equal(blockedLogin.code, "RATE_LIMITED");

  // Legacy unsalted SHA-256 hash transparently upgrades to v2$ on successful login
  const legacyHash = crypto.createHash("sha256").update("LegacyPass1!").digest("hex");
  usersSheet.getRange(2, 5).setValue(legacyHash);
  const su2 = gas.callPost({
    action: "signup",
    fullName: "Legacy User",
    email: "legacy@example.com",
    username: "legacy_user",
    password: "LegacyPass1!"
  });
  assert.equal(su2.success, true);
  usersSheet.getRange(3, 5).setValue(legacyHash);
  const legacyLogin = gas.callPost({ action: "login", email: "legacy@example.com", password: "LegacyPass1!" });
  assert.equal(legacyLogin.success, true);
  assert.ok(String(usersSheet.getDataRange().getValues()[2][4]).startsWith("v2$"));

  // Trashing a shared note disables its public link
  const noteRes = gas.callPost({
    action: "add",
    userId,
    sessionToken,
    title: "Shared Secret",
    content: "Top secret"
  });
  assert.equal(noteRes.success, true);
  const shareRes = gas.callPost({
    action: "update_share",
    userId,
    sessionToken,
    noteId: noteRes.data.Note_ID,
    publicEnabled: true,
    publicPermission: "view"
  });
  assert.equal(shareRes.success, true);
  assert.equal(shareRes.data.publicEnabled, true);
  const trashRes = gas.callPost({ action: "trash", userId, sessionToken, noteId: noteRes.data.Note_ID });
  assert.equal(trashRes.success, true);
  const afterTrashPub = gas.callGet({ action: "get_public_share", token: shareRes.data.publicToken });
  assert.equal(afterTrashPub.success, false);

  assert.equal(gas.sandbox.SCHEMA_CONFIG.TRASH_RETENTION_DAYS, 7);

  // Trashed note at 5 days stays in Recycle Bin; note at 8 days is purged
  const notesSheet = gas.ss.getSheetByName("Notes_Data");
  const fiveDaysAgoStr = gas.sandbox.Utilities.formatDate(new Date(Date.now() - 5 * 24 * 60 * 60 * 1000));
  notesSheet.getRange(2, 10).setValue(fiveDaysAgoStr);
  const fetchKept = gas.callGet({ action: "fetch", userId, sessionToken });
  assert.equal(fetchKept.success, true);
  assert.equal(fetchKept.purgedCount, 0);
  assert.equal(fetchKept.data.length, 1);

  const eightDaysAgoStr = gas.sandbox.Utilities.formatDate(new Date(Date.now() - 8 * 24 * 60 * 60 * 1000));
  notesSheet.getRange(2, 10).setValue(eightDaysAgoStr);
  const fetchRes = gas.callGet({ action: "fetch", userId, sessionToken });
  assert.equal(fetchRes.success, true);
  assert.equal(fetchRes.purgedCount, 1);
  assert.equal(gas.ss.getSheetByName("Shared_Notes").getDataRange().getValues().length, 1); // header only
});

test("Code.gs parses reminder times strictly in IST and preserves Subscription_ID across add/edit/reminder/sync_subscription", () => {
  const gas = createGasSandbox();
  const signup = gas.callPost({
    action: "signup",
    fullName: "IST User",
    email: "ist@example.com",
    username: "ist_user",
    password: "password123",
    pin: "1234"
  });
  assert.equal(signup.success, true);
  const { userId, sessionToken } = signup.data;

  // Naive YYYY-MM-DDTHH:mm must be interpreted as IST (+05:30): 20:30 IST === 15:00 UTC
  assert.equal(gas.sandbox.normalizeReminderAt_("2026-12-26T20:30"), "2026-12-26T15:00:00.000Z");
  assert.equal(gas.sandbox.normalizeReminderAt_("2026-12-26 20:30:00"), "2026-12-26T15:00:00.000Z");
  assert.equal(gas.sandbox.normalizeReminderAt_("26-12-2026 08:30:00 PM"), "2026-12-26T15:00:00.000Z");
  assert.equal(gas.sandbox.normalizeReminderAt_("2026-12-26T15:00:00.000Z"), "2026-12-26T15:00:00.000Z");

  // Add note with naive IST time & Subscription_ID
  const addRes = gas.callPost({
    action: "add",
    userId,
    sessionToken,
    title: "IST Medicine",
    content: "Take tablet",
    reminderAt: "2026-12-26T20:30",
    subscriptionId: "sub-mobile-001"
  });
  assert.equal(addRes.success, true);
  assert.equal(addRes.data.Reminder_At, "2026-12-26T15:00:00.000Z");
  assert.equal(addRes.data.Subscription_ID, "sub-mobile-001");
  assert.equal(addRes.data.Reminder_Sent, "No");
  assert.equal(addRes.data.subscriptionSaved, true);
  const noteId = addRes.data.Note_ID;

  // Editing from another device with empty subscriptionId MUST preserve existing sub-mobile-001
  const editRes = gas.callPost({
    action: "edit",
    userId,
    sessionToken,
    noteId,
    title: "IST Medicine Updated",
    subscriptionId: ""
  });
  assert.equal(editRes.success, true);
  assert.equal(editRes.data.Subscription_ID, "sub-mobile-001");

  // Reminder action saves new Subscription_ID and resets Reminder_Sent/Reminder_Error
  const remRes = gas.callPost({
    action: "reminder",
    userId,
    sessionToken,
    noteId,
    reminderAt: "2026-12-26T21:00",
    subscriptionId: "sub-mobile-002"
  });
  assert.equal(remRes.success, true);
  assert.equal(remRes.data.Reminder_At, "2026-12-26T15:30:00.000Z");
  assert.equal(remRes.data.Subscription_ID, "sub-mobile-002");
  assert.equal(remRes.data.Reminder_Sent, "No");
  assert.equal(remRes.data.Reminder_Error, "");

  // Add second note without Subscription_ID and sync it via sync_subscription
  const noSubNote = gas.callPost({
    action: "add",
    userId,
    sessionToken,
    title: "Later Reminder",
    content: "Check email",
    reminderAt: "2020-01-01T10:00",
    subscriptionId: ""
  });
  assert.equal(noSubNote.data.Subscription_ID, "");
  assert.equal(noSubNote.data.subscriptionSaved, false);

  const syncRes = gas.callPost({
    action: "sync_subscription",
    userId,
    sessionToken,
    subscriptionId: "sub-mobile-003"
  });
  assert.equal(syncRes.success, true);
  assert.equal(syncRes.data.updatedCount, 2);

  const fetched = gas.callGet({ action: "fetch", userId, sessionToken });
  assert.equal(fetched.success, true);
  const syncedRow = fetched.data.find((n) => n.Note_ID === noSubNote.data.Note_ID);
  assert.equal(syncedRow.Subscription_ID, "sub-mobile-003");
});

test("checkAndSendOneSignalReminders uses api.onesignal.com/notifications, Script Properties key, Users_Data.LatestDeviceID, and surfaces real errors", () => {
  const gas = createGasSandbox();
  // User A has NO LatestDeviceID yet
  const signupNoDev = gas.callPost({
    action: "signup",
    fullName: "No Device User",
    email: "nodev@example.com",
    username: "nodev_user",
    password: "password123",
    pin: "1234"
  });
  const missingSubNote = gas.callPost({
    action: "add",
    userId: signupNoDev.data.userId,
    sessionToken: signupNoDev.data.sessionToken,
    title: "No Sub",
    content: "Missing device ID",
    reminderAt: "2020-01-01T10:00",
    subscriptionId: ""
  });

  // User B has a valid LatestDeviceID saved
  const signup = gas.callPost({
    action: "signup",
    fullName: "Push User",
    email: "push@example.com",
    username: "push_user",
    password: "password123",
    pin: "1234"
  });
  const { userId, sessionToken } = signup.data;

  // Due note with valid Subscription_ID also sets Users_Data.LatestDeviceID
  const validNote = gas.callPost({
    action: "add",
    userId,
    sessionToken,
    title: "Meeting",
    content: "Standup in 5m",
    reminderAt: "2020-01-01T10:00",
    subscriptionId: "sub-valid-999"
  });

  // 1. Missing ONESIGNAL_REST_API_KEY must surface real error & keep Reminder_Sent = "No"
  const noKeySummary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(noKeySummary.ok, false);
  assert.equal(noKeySummary.missingSubId, 1);
  assert.equal(noKeySummary.failed, 1);

  let fetchedNoDev = gas.callGet({ action: "fetch", userId: signupNoDev.data.userId, sessionToken: signupNoDev.data.sessionToken });
  let nMissing = fetchedNoDev.data.find((n) => n.Note_ID === missingSubNote.data.Note_ID);
  assert.match(nMissing.Reminder_Error, /Missing LatestDeviceID/);
  assert.equal(nMissing.Reminder_Sent, "No");

  let fetched = gas.callGet({ action: "fetch", userId, sessionToken });
  let nValid = fetched.data.find((n) => n.Note_ID === validNote.data.Note_ID);
  assert.match(nValid.Reminder_Error, /ONESIGNAL_REST_API_KEY/);
  assert.equal(nValid.Reminder_Sent, "No");

  // 2. Configure API key in Script Properties, simulate OneSignal HTTP 200 with errors[]
  gas.propsStore.set("ONESIGNAL_REST_API_KEY", "test-rest-key-123");
  const captured = [];
  gas.setUrlFetchHandler((url, opts) => {
    captured.push({ url, opts, payload: JSON.parse(opts.payload) });
    return {
      getResponseCode: () => 200,
      getContentText: () => JSON.stringify({ id: "", errors: ["All included players are not subscribed"] })
    };
  });

  const softErrSummary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(softErrSummary.ok, false);
  assert.equal(softErrSummary.failed, 1);
  assert.equal(captured.length, 1); // User A was NOT sent because LatestDeviceID is missing
  assert.equal(captured[0].url, "https://api.onesignal.com/notifications");
  assert.equal(captured[0].opts.headers.Authorization, "Key test-rest-key-123");
  assert.equal(captured[0].payload.target_channel, "push");
  assert.equal(captured[0].payload.included_segments, undefined);
  assert.deepEqual(captured[0].payload.include_subscription_ids, ["sub-valid-999"]);

  fetched = gas.callGet({ action: "fetch", userId, sessionToken });
  nValid = fetched.data.find((n) => n.Note_ID === validNote.data.Note_ID);
  assert.equal(nValid.Reminder_Sent, "Failed");
  assert.match(nValid.Reminder_Error, /not subscribed/);

  // 3. Re-saving reminder resets Reminder_Sent -> "No" & clears Reminder_Error; valid OneSignal response marks "Yes"
  gas.callPost({
    action: "reminder",
    userId,
    sessionToken,
    noteId: validNote.data.Note_ID,
    reminderAt: "2020-01-01T10:05",
    subscriptionId: "sub-valid-999"
  });
  gas.setUrlFetchHandler(() => ({
    getResponseCode: () => 200,
    getContentText: () => JSON.stringify({ id: "notif-uuid-abc", recipients: 1 })
  }));

  const okSummary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(okSummary.sent, 1);
  fetched = gas.callGet({ action: "fetch", userId, sessionToken });
  nValid = fetched.data.find((n) => n.Note_ID === validNote.data.Note_ID);
  assert.equal(nValid.Reminder_Sent, "Yes");
  assert.equal(nValid.Reminder_Error, "");

  // 4. Direct thrown exception is NOT swallowed
  const errResult = gas.sandbox.sendOneSignalPush_(
    "app-123",
    "test-rest-key-123",
    "sub-valid-999",
    "Title",
    "Body"
  );
  assert.equal(errResult.ok, true);
  gas.setUrlFetchHandler(() => { throw new Error("DNS failure"); });
  const throwResult = gas.sandbox.sendOneSignalPush_(
    "app-123",
    "test-rest-key-123",
    "sub-valid-999",
    "Title",
    "Body"
  );
  assert.equal(throwResult.ok, false);
  assert.match(throwResult.error, /DNS failure/);
});

test("Code.gs enforces required unique Username + Email as one unified account in Users_Data", () => {
  const gas = createGasSandbox();

  // 1. Missing username is rejected
  const missingUser = gas.callPost({
    action: "signup",
    fullName: "Priya Nair",
    email: "priya@example.com",
    password: "password123",
    pin: "1234"
  });
  assert.equal(missingUser.success, false);
  assert.match(missingUser.message, /username is required/i);

  // 2. Invalid username formats are rejected
  const shortUser = gas.callPost({
    action: "signup",
    fullName: "Priya Nair",
    email: "priya@example.com",
    username: "pn",
    password: "password123",
    pin: "1234"
  });
  assert.equal(shortUser.success, false);

  const badCharUser = gas.callPost({
    action: "signup",
    fullName: "Priya Nair",
    email: "priya@example.com",
    username: "priya nair!",
    password: "password123",
    pin: "1234"
  });
  assert.equal(badCharUser.success, false);

  // 3. Valid signup saves normalized Username & Email in Users_Data
  const ok = gas.callPost({
    action: "signup",
    fullName: "Priya Nair",
    email: "Priya@Example.com",
    username: "@Priya_Nair",
    password: "password123",
    pin: "2468"
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.email, "priya@example.com");
  assert.equal(ok.data.username, "priya_nair");

  const usersRows = gas.ss.getSheetByName("Users_Data").getDataRange().getValues();
  const headers = usersRows[0];
  const emailCol = headers.indexOf("Email");
  const usernameCol = headers.indexOf("Username");
  assert.equal(usernameCol, emailCol + 1);
  assert.equal(usersRows[1][emailCol], "priya@example.com");
  assert.equal(usersRows[1][usernameCol], "priya_nair");

  // 4. Duplicate email or duplicate username (case-insensitive / leading @) are blocked
  const dupEmail = gas.callPost({
    action: "signup",
    fullName: "Other Person",
    email: "PRIYA@example.com",
    username: "other_person",
    password: "password123",
    pin: "1111"
  });
  assert.equal(dupEmail.success, false);
  assert.match(dupEmail.message, /already exists/i);

  const dupUsername = gas.callPost({
    action: "signup",
    fullName: "Other Person",
    email: "other@example.com",
    username: "@PRIYA_NAIR",
    password: "password123",
    pin: "1111"
  });
  assert.equal(dupUsername.success, false);
  assert.match(dupUsername.message, /username/i);

  // Second account created cleanly
  const second = gas.callPost({
    action: "signup",
    fullName: "Ravi Kumar",
    email: "ravi@example.com",
    username: "ravi_k",
    password: "password123",
    pin: "3579"
  });
  assert.equal(second.success, true);

  // 5. Login works with either Email OR Username (with or without @) as ONE account
  const loginByEmail = gas.callPost({
    action: "login",
    email: "priya@example.com",
    password: "password123"
  });
  assert.equal(loginByEmail.success, true);
  assert.equal(loginByEmail.data.userId, ok.data.userId);
  assert.equal(loginByEmail.data.email, "priya@example.com");
  assert.equal(loginByEmail.data.username, "priya_nair");

  const loginByUsername = gas.callPost({
    action: "login",
    email: "@PRIYA_NAIR",
    password: "password123"
  });
  assert.equal(loginByUsername.success, true);
  assert.equal(loginByUsername.data.userId, ok.data.userId);
  assert.equal(loginByUsername.data.email, "priya@example.com");
  assert.equal(loginByUsername.data.username, "priya_nair");

  // 6. check_session includes username
  const sessCheck = gas.callGet({
    action: "check_session",
    userId: ok.data.userId,
    sessionToken: loginByUsername.data.sessionToken
  });
  assert.equal(sessCheck.success, true);
  assert.equal(sessCheck.data.email, "priya@example.com");
  assert.equal(sessCheck.data.username, "priya_nair");

  // 7. update_profile blocks taking another user's username and saves a unique username
  const takeRavi = gas.callPost({
    action: "update_profile",
    userId: ok.data.userId,
    sessionToken: loginByUsername.data.sessionToken,
    fullName: "Priya Nair",
    email: "priya@example.com",
    username: "ravi_k"
  });
  assert.equal(takeRavi.success, false);
  assert.match(takeRavi.message, /username/i);

  const renameUser = gas.callPost({
    action: "update_profile",
    userId: ok.data.userId,
    sessionToken: loginByUsername.data.sessionToken,
    fullName: "Priya Nair",
    email: "priya@example.com",
    username: "@priya.codes"
  });
  assert.equal(renameUser.success, true);
  assert.equal(renameUser.data.username, "priya.codes");

  // 8. update_password works for signed-in username session
  const resetByUsername = gas.callPost({
    action: "update_password",
    userId: ok.data.userId,
    sessionToken: loginByUsername.data.sessionToken,
    newPassword: "newPassword99!"
  });
  assert.equal(resetByUsername.success, true);

  // Re-login with email + new password, send deletion OTP, and delete_account using @username + verified OTP
  const reLogin = gas.callPost({
    action: "login",
    email: "priya@example.com",
    password: "newPassword99!"
  });
  assert.equal(reLogin.success, true);

  const sendOtpByUsername = gas.callPost({
    action: "send_delete_account_otp",
    userId: ok.data.userId,
    sessionToken: reLogin.data.sessionToken,
    email: "@priya.codes",
    password: "newPassword99!"
  });
  assert.equal(sendOtpByUsername.success, true);
  const lastMail = gas.sentEmails[gas.sentEmails.length - 1];
  const priyaOtpMatch = String((lastMail && lastMail.body) || "").match(/\b(\d{6})\b/);
  assert.ok(priyaOtpMatch, "Expected 6-digit OTP for @username account deletion");

  const delByUsername = gas.callPost({
    action: "delete_account",
    userId: ok.data.userId,
    sessionToken: reLogin.data.sessionToken,
    email: "@priya.codes",
    password: "newPassword99!",
    otp: priyaOtpMatch[1]
  });
  assert.equal(delByUsername.success, true);
  assert.equal(gas.ss.getSheetByName("Users_Data").getDataRange().getValues().length, 2); // header + Ravi
});

test("upload_image authenticates, saves real .jpg to target Drive folder with public view sharing, stores direct URL in Avatar_URL, and never writes Base64 to Sheets", () => {
  const gas = createGasSandbox();
  const sampleJpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const sampleDataUri = "data:image/jpeg;base64," + sampleJpegBytes.toString("base64");

  const signup = gas.callPost({
    action: "signup",
    fullName: "Asha Mehta",
    email: "asha@example.com",
    username: "asha.mehta",
    password: "password123",
    pin: "1357"
  });
  assert.equal(signup.success, true);
  assert.equal(signup.data.avatarUrl, "");

  // 1. Unauthorized upload rejected
  const unauth = gas.callPost({
    action: "upload_image",
    userId: signup.data.userId,
    sessionToken: "wrong-token",
    imageData: sampleDataUri,
    fileName: "avatar.png",
    kind: "avatar"
  });
  assert.equal(unauth.success, false);
  assert.equal(unauth.code, "UNAUTHORIZED");
  assert.equal(gas.driveFiles.length, 0);

  // 2. Non-image MIME rejected
  const badMime = gas.callPost({
    action: "upload_image",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken,
    imageData: "data:text/html;base64," + Buffer.from("<script>alert(1)</script>").toString("base64"),
    fileName: "xss.html",
    kind: "note"
  });
  assert.equal(badMime.success, false);
  assert.equal(gas.driveFiles.length, 0);

  // 3. Valid avatar upload saves .jpg in target Drive folder and updates Users_Data.Avatar_URL
  const avatarUpload = gas.callPost({
    action: "upload_image",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken,
    imageData: sampleDataUri,
    fileName: "my selfie.png",
    kind: "avatar"
  });
  assert.equal(avatarUpload.success, true);
  assert.equal(gas.driveFiles.length, 1);
  const f1 = gas.driveFiles[0];
  assert.equal(f1.folderId, "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H");
  assert.equal(f1.blob.mimeType, "image/jpeg");
  assert.match(f1.blob.name, /\.jpg$/i);
  assert.equal(f1.access, "ANYONE_WITH_LINK");
  assert.equal(f1.permission, "VIEW");
  const expectedAvatarUrl = "https://lh3.googleusercontent.com/d/" + f1.id;
  assert.equal(avatarUpload.data.url, expectedAvatarUrl);
  assert.equal(avatarUpload.data.avatarUrl, expectedAvatarUrl);

  // Sheet contains URL and zero Base64
  const userRows = gas.ss.getSheetByName("Users_Data").getDataRange().getValues();
  const avatarCol = userRows[0].indexOf("Avatar_URL");
  assert.ok(avatarCol >= 0);
  assert.equal(userRows[1][avatarCol], expectedAvatarUrl);
  assert.equal(JSON.stringify(userRows).includes("base64"), false);
  assert.equal(JSON.stringify(userRows).includes(sampleJpegBytes.toString("base64")), false);

  // 4. check_session & login return persisted avatarUrl
  const sessionCheck = gas.callGet({
    action: "check_session",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken
  });
  assert.equal(sessionCheck.success, true);
  assert.equal(sessionCheck.data.avatarUrl, expectedAvatarUrl);

  const loginRes = gas.callPost({
    action: "login",
    email: "asha.mehta",
    password: "password123"
  });
  assert.equal(loginRes.success, true);
  assert.equal(loginRes.data.avatarUrl, expectedAvatarUrl);

  // 5. Note photo upload creates real .jpg without overwriting Avatar_URL
  const noteUpload = gas.callPost({
    action: "upload_image",
    userId: signup.data.userId,
    sessionToken: loginRes.data.sessionToken,
    imageData: sampleJpegBytes.toString("base64"),
    fileName: "whiteboard.webp",
    kind: "note"
  });
  assert.equal(noteUpload.success, true);
  assert.equal(gas.driveFiles.length, 2);
  assert.equal(gas.driveFiles[1].folderId, "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H");
  assert.match(gas.driveFiles[1].blob.name, /\.jpg$/i);
  assert.equal(gas.ss.getSheetByName("Users_Data").getDataRange().getValues()[1][avatarCol], expectedAvatarUrl);

  // 6. Health & unknown action stay stealthy
  const health = gas.callGet({ action: "health" });
  assert.equal(health.success, true);
  assert.equal(/apps script|google sheet|drive/i.test(health.message), false);

  const unknown = gas.callPost({ action: "does_not_exist" });
  assert.equal(unknown.success, false);
  assert.equal(unknown.code, "UNSUPPORTED_ACTION");
  assert.equal(/unsupported post action/i.test(unknown.message), false);

  // 7. remove_avatar permanently deletes the avatar file from Drive and clears Avatar_URL cleanly (leaving note photos intact)
  const permanentlyDeletedIds = [];
  gas.sandbox.Drive = {
    Files: {
      remove: (id) => {
        permanentlyDeletedIds.push(id);
      }
    }
  };
  const removed = gas.callPost({
    action: "remove_avatar",
    userId: signup.data.userId,
    sessionToken: loginRes.data.sessionToken
  });
  assert.equal(removed.success, true);
  assert.equal(removed.data.avatarUrl, "");
  assert.equal(removed.data.fileDeleted, true);
  assert.equal(/drive|sheet|apps script/i.test(removed.message), false);
  assert.deepEqual(permanentlyDeletedIds, [f1.id]);
  assert.equal(gas.driveFiles[1].trashed, false);
  assert.equal(gas.ss.getSheetByName("Users_Data").getDataRange().getValues()[1][avatarCol], "");

  // 8. When Advanced Drive service is unavailable, remove_avatar falls back to DriveApp.getFileById().setTrashed(true)
  delete gas.sandbox.Drive;
  const reUpload = gas.callPost({
    action: "upload_image",
    userId: signup.data.userId,
    sessionToken: loginRes.data.sessionToken,
    imageData: sampleDataUri,
    fileName: "avatar2.jpg",
    kind: "avatar"
  });
  assert.equal(reUpload.success, true);
  const f3 = gas.driveFiles[2];
  assert.equal(f3.trashed, false);

  const removedFallback = gas.callPost({
    action: "remove_avatar",
    userId: signup.data.userId,
    sessionToken: loginRes.data.sessionToken
  });
  assert.equal(removedFallback.success, true);
  assert.equal(removedFallback.data.fileDeleted, true);
  assert.equal(f3.trashed, true);
  assert.equal(gas.driveFiles[1].trashed, false);
  assert.equal(gas.ss.getSheetByName("Users_Data").getDataRange().getValues()[1][avatarCol], "");
});

test("archive action marks notes Archived, clears Pinned, preserves Archived on fetch, and supports unarchive", () => {
  const gas = createGasSandbox();
  const signup = gas.callPost({
    action: "signup",
    fullName: "Neha Rao",
    email: "neha@example.com",
    username: "neha_rao",
    password: "password123",
    pin: "4321"
  });
  assert.equal(signup.success, true);

  const created = gas.callPost({
    action: "add",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken,
    title: "Railone",
    category: "Personal",
    content: "Test body",
    color: "yellow",
    pinned: "true"
  });
  assert.equal(created.success, true);
  const noteId = created.data.Note_ID;

  const archived = gas.callPost({
    action: "archive",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken,
    noteId,
    archived: "true"
  });
  assert.equal(archived.success, true);
  assert.equal(archived.status, "Archived");

  const fetchedArchived = gas.callGet({
    action: "fetch",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken
  });
  assert.equal(fetchedArchived.success, true);
  const matchA = fetchedArchived.data.find((n) => n.Note_ID === noteId);
  assert.equal(matchA.Status, "Archived");
  assert.equal(matchA.Pinned, false);

  const unarchived = gas.callPost({
    action: "archive",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken,
    noteId,
    archived: "false"
  });
  assert.equal(unarchived.success, true);
  assert.equal(unarchived.status, "Active");

  const fetchedActive = gas.callGet({
    action: "fetch",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken
  });
  const matchB = fetchedActive.data.find((n) => n.Note_ID === noteId);
  assert.equal(matchB.Status, "Active");
});

test("update_password updates password for signed-in session without requiring PIN and revokes session", () => {
  const gas = createGasSandbox();
  const signup = gas.callPost({
    action: "signup",
    fullName: "Pass Tester",
    username: "passtest",
    email: "passtest@example.com",
    password: "oldpass123",
    pin: "4321"
  });
  assert.equal(signup.success, true);

  const unauth = gas.callPost({
    action: "update_password",
    userId: signup.data.userId,
    sessionToken: "bad-token",
    newPassword: "newpass123"
  });
  assert.equal(unauth.success, false);

  const res = gas.callPost({
    action: "update_password",
    userId: signup.data.userId,
    sessionToken: signup.data.sessionToken,
    newPassword: "newpass123"
  });
  assert.equal(res.success, true);

  const oldLogin = gas.callPost({
    action: "login",
    email: "passtest",
    password: "oldpass123"
  });
  assert.equal(oldLogin.success, false);

  const newLogin = gas.callPost({
    action: "login",
    email: "passtest",
    password: "newpass123"
  });
  assert.equal(newLogin.success, true);
});

test("upload_media persists permanent Drive IDs/URLs for image, drawing, and audio in Sheets, and delete_media removes from Drive and Sheet with ownership enforcement", () => {
  const gas = createGasSandbox();
  const sampleJpeg = "data:image/jpeg;base64," + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString("base64");
  const samplePng = "data:image/png;base64," + Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]).toString("base64");
  const sampleAudio = "data:audio/webm;codecs=opus;base64," + Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x02]).toString("base64");

  const owner = gas.callPost({
    action: "signup",
    fullName: "Media Owner",
    username: "mediaowner",
    email: "owner@example.com",
    password: "password123",
    pin: "1234"
  });
  const other = gas.callPost({
    action: "signup",
    fullName: "Other User",
    username: "otheruser",
    email: "other@example.com",
    password: "password123",
    pin: "5678"
  });
  assert.equal(owner.success, true);
  assert.equal(other.success, true);

  const created = gas.callPost({
    action: "add",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    title: "Media Note",
    category: "Personal",
    content: "Has photo, drawing, audio",
    color: "white"
  });
  assert.equal(created.success, true);
  const noteId = created.data.Note_ID;

  // Upload image, drawing, and audio linked to the note
  const imgUp = gas.callPost({
    action: "upload_media",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId,
    kind: "image",
    fileName: "photo.jpg",
    mediaData: sampleJpeg
  });
  assert.equal(imgUp.success, true);
  assert.equal(imgUp.data.url, "https://lh3.googleusercontent.com/d/" + imgUp.data.fileId);

  const drwUp = gas.callPost({
    action: "upload_media",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId,
    kind: "drawing",
    fileName: "sketch.png",
    mediaData: samplePng
  });
  assert.equal(drwUp.success, true);
  assert.equal(drwUp.data.url, "https://lh3.googleusercontent.com/d/" + drwUp.data.fileId);
  assert.equal(drwUp.data.mimeType, "image/png");

  const audUp = gas.callPost({
    action: "upload_media",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId,
    kind: "audio",
    fileName: "voice.webm",
    mediaData: sampleAudio
  });
  assert.equal(audUp.success, true);
  assert.equal(audUp.data.url, "https://drive.google.com/uc?export=download&id=" + audUp.data.fileId);
  assert.equal(audUp.data.mimeType, "audio/webm");

  // All uploaded files set ANYONE_WITH_LINK + VIEW
  gas.driveFiles.forEach((f) => {
    assert.equal(f.access, "ANYONE_WITH_LINK");
    assert.equal(f.permission, "VIEW");
  });

  // Google Sheet row stores Drive File IDs with zero JSON and zero base64
  const notesSheet = gas.ss.getSheetByName("Notes_Data").getDataRange().getValues();
  const attCol = notesSheet[0].indexOf("Attachments");
  assert.ok(attCol >= 0);
  const rawCell = String(notesSheet[1][attCol] || "");
  assert.ok(rawCell.includes(imgUp.data.fileId));
  assert.ok(rawCell.includes(drwUp.data.fileId));
  assert.ok(rawCell.includes(audUp.data.fileId));
  assert.equal(rawCell.includes("base64"), false);
  assert.equal(rawCell.includes("blob:"), false);
  assert.equal(rawCell.includes("{"), false);

  // Fetch returns all 3 permanent media entries after simulated reload/device switch
  const fetched = gas.callGet({
    action: "fetch",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken
  });
  assert.equal(fetched.success, true);
  assert.equal(fetched.data[0].Attachments.length, 3);
  assert.equal(fetched.data[0].Attachments[0].url, imgUp.data.url);
  assert.equal(fetched.data[0].Attachments[1].url, drwUp.data.url);
  assert.equal(fetched.data[0].Attachments[2].url, audUp.data.url);

  // Another user CANNOT delete owner's media
  const forbidden = gas.callPost({
    action: "delete_media",
    userId: other.data.userId,
    sessionToken: other.data.sessionToken,
    noteId,
    fileId: audUp.data.fileId
  });
  assert.equal(forbidden.success, false);
  assert.equal(forbidden.code, "FORBIDDEN");

  // Deleting an arbitrary fileId not belonging to this note is rejected
  const arbitrary = gas.callPost({
    action: "delete_media",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId,
    fileId: "arbitrary_other_file_123"
  });
  assert.equal(arbitrary.success, false);
  assert.equal(arbitrary.code, "FORBIDDEN");

  // Track Drive.Files.remove calls
  const removedIds = [];
  gas.sandbox.Drive = {
    Files: {
      remove: (id) => removedIds.push(id)
    }
  };

  // Owner deletes audio -> permanently removed from Drive AND cleared from Sheet cell
  const delAud = gas.callPost({
    action: "delete_media",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId,
    fileId: audUp.data.fileId
  });
  assert.equal(delAud.success, true);
  assert.equal(delAud.data.fileDeleted, true);
  assert.deepEqual(removedIds, [audUp.data.fileId]);
  assert.equal(delAud.data.attachments.length, 2);

  const cellAfterAudDelete = String(gas.ss.getSheetByName("Notes_Data").getDataRange().getValues()[1][attCol] || "");
  assert.equal(cellAfterAudDelete.includes(audUp.data.fileId), false);
  assert.ok(cellAfterAudDelete.includes(imgUp.data.fileId));
  assert.ok(cellAfterAudDelete.includes(drwUp.data.fileId));

  // Unsaved TEMP_ upload can be deleted by its owner and blocked for other users
  const tempUp = gas.callPost({
    action: "upload_media",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId: "TEMP_12345",
    kind: "image",
    fileName: "draft.jpg",
    mediaData: sampleJpeg
  });
  assert.equal(tempUp.success, true);
  const tempDenied = gas.callPost({
    action: "delete_media",
    userId: other.data.userId,
    sessionToken: other.data.sessionToken,
    noteId: "TEMP_12345",
    fileId: tempUp.data.fileId
  });
  assert.equal(tempDenied.success, false);
  const tempDeleted = gas.callPost({
    action: "delete_media",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId: "TEMP_12345",
    fileId: tempUp.data.fileId
  });
  assert.equal(tempDeleted.success, true);
  assert.ok(removedIds.includes(tempUp.data.fileId));

  // Permanently deleting the note cleans up remaining image & drawing files from Drive
  const delNote = gas.callPost({
    action: "delete",
    userId: owner.data.userId,
    sessionToken: owner.data.sessionToken,
    noteId
  });
  assert.equal(delNote.success, true);
  assert.equal(delNote.deletedMediaCount, 2);
  assert.ok(removedIds.includes(imgUp.data.fileId));
  assert.ok(removedIds.includes(drwUp.data.fileId));
});

test("OneSignal LatestDeviceID enforces strict per-user isolation and last-login single-device delivery", () => {
  const gas = createGasSandbox();
  gas.propsStore.set("ONESIGNAL_REST_API_KEY", "test-key-privacy-999");

  gas.sandbox.ensureSchema_();
  const usersSheet = gas.ss.getSheetByName("Users_Data");
  const initialHeaders = usersSheet.getDataRange().getValues()[0];
  assert.ok(initialHeaders.includes("LatestDeviceID"), "Users_Data must include LatestDeviceID column");

  // Sign up User A and User B
  const userA = gas.callPost({
    action: "signup",
    fullName: "Alice Privacy",
    email: "alice.priv@example.com",
    username: "alice_priv",
    password: "Password1!",
    pin: "1111",
    subscriptionId: "alice_phone_1"
  });
  assert.equal(userA.success, true);
  assert.equal(userA.data.latestDeviceId, "alice_phone_1");

  const userB = gas.callPost({
    action: "signup",
    fullName: "Bob Privacy",
    email: "bob.priv@example.com",
    username: "bob_priv",
    password: "Password1!",
    pin: "2222",
    subscriptionId: "bob_phone_1"
  });
  assert.equal(userB.success, true);
  assert.equal(userB.data.latestDeviceId, "bob_phone_1");

  const getLatestDevice = (uid) => {
    const h = gas.sandbox.getHeaderMap_(usersSheet);
    const rows = usersSheet.getDataRange().getValues();
    const match = rows.find((r, i) => i > 0 && String(r[h.User_ID]).trim() === uid);
    return match ? String(match[h.LatestDeviceID] || "").trim() : "";
  };

  assert.equal(getLatestDevice(userA.data.userId), "alice_phone_1");
  assert.equal(getLatestDevice(userB.data.userId), "bob_phone_1");

  // User A creates a due reminder while on Phone 1 (stores stale alice_phone_1 in Notes_Data.Subscription_ID)
  const noteA = gas.callPost({
    action: "add",
    userId: userA.data.userId,
    sessionToken: userA.data.sessionToken,
    title: "Alice Private Reminder",
    content: "Only for Alice latest device",
    reminderAt: "2020-01-01T10:00",
    subscriptionId: "alice_phone_1"
  });
  assert.equal(noteA.success, true);

  // User A logs in on Phone 2 -> overwrites LatestDeviceID to alice_phone_2
  const loginPhone2 = gas.callPost({
    action: "login",
    email: "alice.priv@example.com",
    password: "Password1!",
    latestDeviceId: "alice_phone_2"
  });
  assert.equal(loginPhone2.success, true);
  assert.equal(loginPhone2.data.latestDeviceId, "alice_phone_2");
  assert.equal(getLatestDevice(userA.data.userId), "alice_phone_2");

  // Revoked Phone 1 CANNOT overwrite LatestDeviceID back via sync_subscription
  const hijackAttempt = gas.callPost({
    action: "sync_subscription",
    userId: userA.data.userId,
    sessionToken: userA.data.sessionToken,
    subscriptionId: "alice_phone_1"
  });
  assert.equal(hijackAttempt.success, false);
  assert.equal(getLatestDevice(userA.data.userId), "alice_phone_2");

  // Send reminders -> MUST target ONLY alice_phone_2 (ignoring stale Notes_Data.Subscription_ID alice_phone_1),
  // NEVER include bob_phone_1, and NEVER contain included_segments
  const sentPayloads = [];
  gas.setUrlFetchHandler((url, opts) => {
    sentPayloads.push({ url, payload: JSON.parse(opts.payload) });
    return {
      getResponseCode: () => 200,
      getContentText: () => JSON.stringify({ id: "notif-123", recipients: 1 })
    };
  });

  const summary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(summary.sent, 1);
  assert.equal(sentPayloads.length, 1);
  assert.deepEqual(sentPayloads[0].payload.include_subscription_ids, ["alice_phone_2"]);
  assert.equal(sentPayloads[0].payload.included_segments, undefined);
  assert.equal(sentPayloads[0].payload.filters, undefined);
  assert.equal(sentPayloads[0].payload.headings.en, "Alice Private Reminder");

  // User A logs in on Phone 3 with NO subscriptionId yet -> clears LatestDeviceID to "N/A"
  // so old Phone 2 stops receiving reminders IMMEDIATELY
  const loginPhone3NoSub = gas.callPost({
    action: "login",
    email: "alice.priv@example.com",
    password: "Password1!",
    subscriptionId: ""
  });
  assert.equal(loginPhone3NoSub.success, true);
  assert.equal(loginPhone3NoSub.data.latestDeviceId, "");
  assert.equal(getLatestDevice(userA.data.userId), "N/A");

  // Add another due reminder with stale Subscription_ID — must STILL skip sending when LatestDeviceID is empty!
  gas.callPost({
    action: "reminder",
    userId: userA.data.userId,
    sessionToken: loginPhone3NoSub.data.sessionToken,
    noteId: noteA.data.Note_ID,
    reminderAt: "2020-01-01T10:15",
    subscriptionId: ""
  });
  sentPayloads.length = 0;
  const skippedSummary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(skippedSummary.sent, 0);
  assert.equal(skippedSummary.missingSubId, 1);
  assert.equal(sentPayloads.length, 0);

  // Syncing Phone 3's ID later updates LatestDeviceID cleanly
  const syncPhone3 = gas.callPost({
    action: "sync_subscription",
    userId: userA.data.userId,
    sessionToken: loginPhone3NoSub.data.sessionToken,
    latestDeviceId: "alice_phone_3"
  });
  assert.equal(syncPhone3.success, true);
  assert.equal(getLatestDevice(userA.data.userId), "alice_phone_3");

  // Invalid / broadcast-like IDs are rejected
  assert.equal(gas.sandbox.sanitizeDeviceSubscriptionId_("all"), "");
  assert.equal(gas.sandbox.sanitizeDeviceSubscriptionId_("ALL"), "");
  assert.equal(gas.sandbox.sanitizeDeviceSubscriptionId_("*"), "");
  assert.equal(gas.sandbox.sanitizeDeviceSubscriptionId_("short"), "");
  const badPush = gas.sandbox.sendOneSignalPush_("app-1", "key-1", "all", "Title", "Body");
  assert.equal(badPush.ok, false);

  // Manual logout invalidates Session_Token while PRESERVING LatestDeviceID
  // so scheduled reminders still reach the last device where the user logged in.
  const logoutRes = gas.callPost({
    action: "logout",
    userId: userA.data.userId,
    sessionToken: loginPhone3NoSub.data.sessionToken
  });
  assert.equal(logoutRes.success, true);
  assert.equal(getLatestDevice(userA.data.userId), "alice_phone_3");
  const afterLogoutCheck = gas.callGet({
    action: "check_session",
    userId: userA.data.userId,
    sessionToken: loginPhone3NoSub.data.sessionToken
  });
  assert.equal(afterLogoutCheck.success, false);

  // Reminder created earlier still delivers strictly to alice_phone_3 even though User A logged out!
  sentPayloads.length = 0;
  const loggedOutSummary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(loggedOutSummary.sent, 1);
  assert.equal(sentPayloads.length, 1);
  assert.deepEqual(sentPayloads[0].payload.include_subscription_ids, ["alice_phone_3"]);

  // Shared Device Safety: User B logs in on the SAME browser (alice_phone_3)
  // -> User B claims alice_phone_3 and User A's row is IMMEDIATELY cleared to "N/A"!
  const bobClaimsSharedBrowser = gas.callPost({
    action: "login",
    email: "bob.priv@example.com",
    password: "Password1!",
    last_device_id: "alice_phone_3"
  });
  assert.equal(bobClaimsSharedBrowser.success, true);
  assert.equal(getLatestDevice(userB.data.userId), "alice_phone_3");
  assert.equal(getLatestDevice(userA.data.userId), "N/A");

  // User A logs back in on alice_phone_4 and creates a due reminder, then User C signs up on alice_phone_4
  const aliceRelogin = gas.callPost({
    action: "login",
    email: "alice.priv@example.com",
    password: "Password1!",
    last_device_id: "alice_phone_4"
  });
  assert.equal(aliceRelogin.success, true);
  gas.callPost({
    action: "reminder",
    userId: userA.data.userId,
    sessionToken: aliceRelogin.data.sessionToken,
    noteId: noteA.data.Note_ID,
    reminderAt: "2020-01-01T10:20",
    subscriptionId: "alice_phone_4"
  });
  const charlieSignupShared = gas.callPost({
    action: "signup",
    fullName: "Charlie Shared",
    email: "charlie.shared@example.com",
    username: "charlie_shared",
    password: "Password1!",
    last_device_id: "alice_phone_4"
  });
  assert.equal(charlieSignupShared.success, true);
  assert.equal(getLatestDevice(charlieSignupShared.data.userId), "alice_phone_4");
  assert.equal(getLatestDevice(userA.data.userId), "N/A");

  // When User A's reminder runs now, ZERO notifications leak to Charlie's shared browser!
  sentPayloads.length = 0;
  const noLeakSummary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(noLeakSummary.sent, 0);
  assert.equal(noLeakSummary.missingSubId, 1);
  assert.equal(sentPayloads.length, 0);

  // User B's reminder on shared browser alice_phone_3 delivers strictly to Bob's latest device only
  gas.callPost({
    action: "add",
    userId: userB.data.userId,
    sessionToken: bobClaimsSharedBrowser.data.sessionToken,
    title: "Bob Private Reminder",
    content: "Only for Bob",
    reminderAt: "2020-01-01T10:25",
    subscriptionId: "alice_phone_3"
  });
  sentPayloads.length = 0;
  const bobOnlySummary = gas.sandbox.checkAndSendOneSignalReminders();
  assert.equal(bobOnlySummary.sent, 1);
  assert.deepEqual(sentPayloads[0].payload.include_subscription_ids, ["alice_phone_3"]);
  assert.equal(sentPayloads[0].payload.headings.en, "Bob Private Reminder");
});

test("Code.gs persists scenic & custom gradient backgrounds and coral/indigo colors in Notes_Data", () => {
  const gas = createGasSandbox();
  gas.sandbox.ensureSchema_();

  const notesSheet = gas.ss.getSheetByName("Notes_Data");
  const headers = notesSheet.getDataRange().getValues()[0];
  assert.ok(headers.includes("Background"), "Notes_Data schema must include Background column");

  const signup = gas.callPost({
    action: "signup",
    fullName: "Neha Bg",
    email: "neha.bg@example.com",
    username: "neha_bg",
    password: "Password1!",
    pin: "1234"
  });
  assert.equal(signup.success, true);
  const { userId, sessionToken } = signup.data;

  // Add note with coral color and custom gradient background
  const added = gas.callPost({
    action: "add",
    userId,
    sessionToken,
    title: "Gradient Note",
    content: "Saved with custom gradient",
    color: "coral",
    background: "grad:#6366F1:#EC4899:135"
  });
  assert.equal(added.success, true);
  assert.equal(added.data.Color, "coral");
  assert.equal(added.data.Background, "grad:#6366f1:#ec4899:135");

  // Edit note background only -> aurora_gradient
  const edited = gas.callPost({
    action: "edit",
    userId,
    sessionToken,
    noteId: added.data.Note_ID,
    background: "aurora_gradient"
  });
  assert.equal(edited.success, true);
  assert.equal(edited.data.Title, "Gradient Note");
  assert.equal(edited.data.Color, "coral");
  assert.equal(edited.data.Background, "aurora_gradient");

  // Edit note with custom gradient + indigo color and verify via fetch
  const editedGrad = gas.callPost({
    action: "edit",
    userId,
    sessionToken,
    noteId: added.data.Note_ID,
    color: "indigo",
    background: "grad:#1E1B4B:#312E81:225"
  });
  assert.equal(editedGrad.success, true);
  assert.equal(editedGrad.data.Color, "indigo");
  assert.equal(editedGrad.data.Background, "grad:#1e1b4b:#312e81:225");

  const fetched = gas.callGet({ action: "fetch", userId, sessionToken });
  assert.equal(fetched.success, true);
  assert.equal(fetched.data.length, 1);
  assert.equal(fetched.data[0].Background, "grad:#1e1b4b:#312e81:225");
  assert.equal(fetched.data[0].Color, "indigo");

  // Invalid backgrounds sanitize safely to "none"
  assert.equal(gas.sandbox.normalizeBackground_("javascript:alert(1)"), "none");
  assert.equal(gas.sandbox.normalizeBackground_("grad:#zzzzzz:#111111:135"), "none");
  assert.equal(gas.sandbox.normalizeBackground_("sunset_arch"), "sunset_arch");

  // Rainbow colors Red, Orange, Yellow, Green, Blue, Indigo, Violet all persist cleanly
  for (const colKey of ["red", "orange", "yellow", "green", "blue", "indigo", "violet"]) {
    const resCol = gas.callPost({
      action: "edit",
      userId,
      sessionToken,
      noteId: added.data.Note_ID,
      color: colKey
    });
    assert.equal(resCol.success, true);
    assert.equal(resCol.data.Color, colKey);
  }
});

test("Code.gs resolves collaborator usernames/@usernames, rejects self-invites and unknown usernames, and supports legacy username rows", () => {
  const gas = createGasSandbox();
  gas.sandbox.ensureSchema_();

  const ownerRes = gas.callPost({
    action: "signup",
    fullName: "Aarav Owner",
    email: "aarav.own@example.com",
    username: "aarav_own",
    password: "Password1!",
    pin: "1234"
  });
  assert.equal(ownerRes.success, true);
  const owner = ownerRes.data;

  const priyaRes = gas.callPost({
    action: "signup",
    fullName: "Priya Team",
    email: "priya.team@example.com",
    username: "priya_team",
    password: "Password1!",
    pin: "5678"
  });
  assert.equal(priyaRes.success, true);
  const priya = priyaRes.data;

  const noteRes = gas.callPost({
    action: "add",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    title: "Sprint Plan",
    content: "Initial draft"
  });
  assert.equal(noteRes.success, true);
  const noteId = noteRes.data.Note_ID;

  // 1. Unknown bare username is rejected without polluting Shared_Notes or Note_Collaborators
  const unknownRes = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "ghost_user_99",
    permission: "view"
  });
  assert.equal(unknownRes.success, false);
  assert.equal(unknownRes.code, "USER_NOT_FOUND");
  assert.equal(gas.ss.getSheetByName("Shared_Notes").getDataRange().getValues().length, 1);
  assert.equal(gas.ss.getSheetByName("Note_Collaborators").getDataRange().getValues().length, 1);

  // 2. Invalid whitespace recipient is rejected
  const spacesRes = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "bad user",
    permission: "view"
  });
  assert.equal(spacesRes.success, false);
  assert.equal(spacesRes.code, "INVALID_RECIPIENT");

  // 3. Self-invite by username and @username is blocked
  const selfPlain = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "aarav_own",
    permission: "edit"
  });
  assert.equal(selfPlain.success, false);
  assert.match(selfPlain.message, /already own/i);

  const selfAt = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "@AARAV_OWN",
    permission: "edit"
  });
  assert.equal(selfAt.success, false);
  assert.match(selfAt.message, /already own/i);

  // 4. Inviting by username resolves to canonical email and appears in Shared with me
  const inviteByUsername = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "priya_team",
    permission: "view"
  });
  assert.equal(inviteByUsername.success, true);
  assert.equal(inviteByUsername.updated, false);
  assert.equal(inviteByUsername.resolvedEmail, "priya.team@example.com");
  assert.equal(inviteByUsername.data.collaborators.length, 1);
  assert.equal(inviteByUsername.data.collaborators[0].email, "priya.team@example.com");
  assert.equal(inviteByUsername.data.collaborators[0].permission, "view");

  // 5. Re-inviting by @USERNAME updates permission in place instead of duplicating
  const upgradeByAtUsername = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "@PRIYA_TEAM",
    permission: "edit"
  });
  assert.equal(upgradeByAtUsername.success, true);
  assert.equal(upgradeByAtUsername.updated, true);
  assert.equal(upgradeByAtUsername.data.collaborators.length, 1);
  assert.equal(upgradeByAtUsername.data.collaborators[0].permission, "edit");

  // Priya sees note in sharedWithMe and can edit it
  const priyaShares = gas.callGet({
    action: "list_shares",
    userId: priya.userId,
    sessionToken: priya.sessionToken
  });
  assert.equal(priyaShares.success, true);
  assert.equal(priyaShares.data.sharedWithMe.length, 1);
  assert.equal(priyaShares.data.sharedWithMe[0].noteId, noteId);

  const editByCollab = gas.callPost({
    action: "edit_collaborator_note",
    userId: priya.userId,
    sessionToken: priya.sessionToken,
    ownerId: owner.userId,
    noteId,
    title: "Sprint Plan",
    content: "Updated by Priya"
  });
  assert.equal(editByCollab.success, true);
  assert.equal(editByCollab.data.note.Content, "Updated by Priya");

  // 6. Legacy row storing raw username still shows in sharedWithMe and can be removed by username
  const collabSheet = gas.ss.getSheetByName("Note_Collaborators");
  const ch = gas.sandbox.getHeaderMap_(collabSheet);
  collabSheet.getRange(2, ch.Collaborator_Email + 1).setValue("priya_team");

  const priyaLegacyShares = gas.callGet({
    action: "list_shares",
    userId: priya.userId,
    sessionToken: priya.sessionToken
  });
  assert.equal(priyaLegacyShares.success, true);
  assert.equal(priyaLegacyShares.data.sharedWithMe.length, 1);

  const removeLegacy = gas.callPost({
    action: "remove_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "@priya_team"
  });
  assert.equal(removeLegacy.success, true);
  assert.equal(removeLegacy.data.collaborators.length, 0);
  // Shared_Notes row is also auto-cleaned when no collaborators and public link is OFF
  assert.equal(gas.ss.getSheetByName("Shared_Notes").getDataRange().getValues().length, 1);
});

test("Code.gs shares only title and body without labels and preserves owner's private Category on edits", () => {
  const gas = createGasSandbox();
  gas.sandbox.ensureSchema_();

  const owner = gas.callPost({
    action: "signup",
    fullName: "Neha Owner",
    email: "neha.owner@example.com",
    username: "neha_owner",
    password: "Password1!",
    pin: "1111"
  }).data;

  const friend = gas.callPost({
    action: "signup",
    fullName: "Ravi Friend",
    email: "ravi.friend@example.com",
    username: "ravi_friend",
    password: "Password1!",
    pin: "2222"
  }).data;

  const noteId = gas.callPost({
    action: "add",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    title: "Trip Itinerary",
    category: "SecretTrip,PrivateLabel",
    content: "Day 1: Arrive"
  }).data.Note_ID;

  // Enable public editor link
  const pubRes = gas.callPost({
    action: "update_share",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    publicEnabled: "true",
    publicPermission: "edit",
    publicToken: "nolabel_public_token_1234567890",
    category: "SecretTrip,PrivateLabel"
  });
  assert.equal(pubRes.success, true);
  assert.equal("Category" in pubRes.data.note, false);

  // Verify Shared_Notes.Note_Category is NOT storing owner's label
  const shareSheet = gas.ss.getSheetByName("Shared_Notes");
  const sh = gas.sandbox.getHeaderMap_(shareSheet);
  const shareRows = shareSheet.getDataRange().getValues();
  assert.equal(shareRows.length, 2);
  assert.equal(shareRows[1][sh.Note_Category], gas.sandbox.SCHEMA_CONFIG.DEFAULT_VALUE);

  // Public GET omits Category
  const pubGet = gas.callGet({
    action: "get_public_share",
    token: "nolabel_public_token_1234567890"
  });
  assert.equal(pubGet.success, true);
  assert.equal("Category" in pubGet.data.note, false);
  assert.equal(pubGet.data.note.Title, "Trip Itinerary");
  assert.equal(pubGet.data.note.Content, "Day 1: Arrive");

  // Public EDIT ignores any category parameter and preserves owner's Notes_Data.Category
  const pubEdit = gas.callPost({
    action: "edit_public_share",
    token: "nolabel_public_token_1234567890",
    title: "Trip Itinerary v2",
    category: "OverwrittenByGuest",
    content: "Day 1: Arrive\nDay 2: Beach"
  });
  assert.equal(pubEdit.success, true);
  assert.equal("Category" in pubEdit.data.note, false);
  assert.equal(
    shareSheet.getDataRange().getValues()[1][sh.Note_Category],
    gas.sandbox.SCHEMA_CONFIG.DEFAULT_VALUE
  );

  // Collaborator invite + list_shares omits Category
  const collabAdd = gas.callPost({
    action: "add_collaborator",
    userId: owner.userId,
    sessionToken: owner.sessionToken,
    noteId,
    email: "ravi.friend@example.com",
    permission: "edit",
    category: "SecretTrip,PrivateLabel"
  });
  assert.equal(collabAdd.success, true);
  assert.equal("Category" in collabAdd.data.note, false);

  const friendList = gas.callGet({
    action: "list_shares",
    userId: friend.userId,
    sessionToken: friend.sessionToken
  });
  assert.equal(friendList.success, true);
  assert.equal(friendList.data.sharedWithMe.length, 1);
  assert.equal("Category" in friendList.data.sharedWithMe[0].note, false);

  // Collaborator EDIT ignores category and preserves owner's private label
  const collabEdit = gas.callPost({
    action: "edit_collaborator_note",
    userId: friend.userId,
    sessionToken: friend.sessionToken,
    ownerId: owner.userId,
    noteId,
    title: "Trip Itinerary v3",
    category: "OverwrittenByCollab",
    content: "Day 1: Arrive\nDay 2: Explore"
  });
  assert.equal(collabEdit.success, true);
  assert.equal("Category" in collabEdit.data.note, false);

  // Owner's private Category in Notes_Data is completely untouched
  const ownerFetch = gas.callGet({
    action: "fetch",
    userId: owner.userId,
    sessionToken: owner.sessionToken
  });
  assert.equal(ownerFetch.success, true);
  assert.equal(ownerFetch.data[0].Title, "Trip Itinerary v3");
  assert.equal(ownerFetch.data[0].Content, "Day 1: Arrive\nDay 2: Explore");
  assert.equal(ownerFetch.data[0].Category, "SecretTrip,PrivateLabel");
});

test("Code.gs returns updated Full_Name consistently across update_profile, login, check_session, and fetch for multi-device sync", () => {
  const gas = createGasSandbox();
  gas.sandbox.ensureSchema_();

  const su = gas.callPost({
    action: "signup",
    fullName: "Original Device Name",
    email: "syncname@example.com",
    username: "sync_name",
    password: "Password1!",
    pin: "1234"
  });
  assert.equal(su.success, true);
  assert.equal(su.data.fullName, "Original Device Name");

  // Device A updates Full_Name
  const upd = gas.callPost({
    action: "update_profile",
    userId: su.data.userId,
    sessionToken: su.data.sessionToken,
    fullName: "Updated Cross Device Name",
    email: "syncname@example.com"
  });
  assert.equal(upd.success, true);
  assert.equal(upd.data.fullName, "Updated Cross Device Name");

  // Existing session check_session and fetch immediately reflect the updated Full_Name
  const cs = gas.callGet({
    action: "check_session",
    userId: su.data.userId,
    sessionToken: su.data.sessionToken
  });
  assert.equal(cs.success, true);
  assert.equal(cs.data.fullName, "Updated Cross Device Name");

  const fetched = gas.callGet({
    action: "fetch",
    userId: su.data.userId,
    sessionToken: su.data.sessionToken
  });
  assert.equal(fetched.success, true);
  assert.equal(fetched.fullName, "Updated Cross Device Name");
  assert.equal(fetched.email, "syncname@example.com");
  assert.equal(fetched.username, "sync_name");

  // Device B logs into the same account and receives the updated Full_Name
  const loginDeviceB = gas.callPost({
    action: "login",
    email: "syncname@example.com",
    password: "Password1!"
  });
  assert.equal(loginDeviceB.success, true);
  assert.equal(loginDeviceB.data.fullName, "Updated Cross Device Name");

  const fetchDeviceB = gas.callGet({
    action: "fetch",
    userId: loginDeviceB.data.userId,
    sessionToken: loginDeviceB.data.sessionToken
  });
  assert.equal(fetchDeviceB.success, true);
  assert.equal(fetchDeviceB.fullName, "Updated Cross Device Name");
});





