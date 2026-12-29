const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const TARGET_FOLDER_ID = "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H";

function createMinimalGasSandbox(options = {}) {
  const sentEmails = [];
  const driveFiles = [];
  let remainingQuota = options.quota !== undefined ? options.quota : 100;

  const sandbox = {
    DRIVE_FOLDER_ID: TARGET_FOLDER_ID,
    MailApp: {
      getRemainingDailyQuota: () => remainingQuota,
      sendEmail: (opts) => {
        sentEmails.push(opts);
      }
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: "ANYONE_WITH_LINK" },
      Permission: { VIEW: "VIEW" },
      getFolderById: (folderId) => ({
        createFile: (blob) => {
          const fileId = "drv_" + (driveFiles.length + 1) + "_xyz";
          const record = {
            id: fileId,
            folderId,
            blob,
            access: null,
            permission: null
          };
          driveFiles.push(record);
          return {
            getId: () => fileId,
            getUrl: () => `https://drive.google.com/file/d/${fileId}/view`,
            setSharing: (access, permission) => {
              record.access = access;
              record.permission = permission;
            }
          };
        }
      })
    },
    Utilities: {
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
    encodeURIComponent
  };

  const code = fs.readFileSync(path.join(__dirname, "..", "Code.gs"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "Code.gs" });

  return {
    code,
    sentEmails,
    driveFiles,
    callGet: () => JSON.parse(sandbox.doGet({}).getContent()),
    callPostJson: (payload) =>
      JSON.parse(
        sandbox
          .doPost({
            parameter: {},
            postData: { contents: JSON.stringify(payload) }
          })
          .getContent()
      ),
    callPostForm: (parameter) =>
      JSON.parse(
        sandbox
          .doPost({
            parameter
          })
          .getContent()
      )
  };
}

test("Code.gs contains ZERO Google Sheets, PropertiesService, or CacheService storage", () => {
  const code = fs.readFileSync(path.join(__dirname, "..", "Code.gs"), "utf8");
  assert.doesNotMatch(code, /SpreadsheetApp/i);
  assert.doesNotMatch(code, /PropertiesService/i);
  assert.doesNotMatch(code, /CacheService/i);
  assert.doesNotMatch(code, /LockService/i);
  assert.doesNotMatch(code, /insertSheet/i);
  assert.doesNotMatch(code, /getSheetByName/i);
});

test("Code.gs doGet reports minimal service status and only sendOTP/uploadPhoto actions", () => {
  const gas = createMinimalGasSandbox();
  const status = gas.callGet();
  assert.equal(status.success, true);
  assert.deepEqual(status.actions, ["sendOTP", "uploadPhoto"]);
});

test("Code.gs doPost sendOTP validates input, sends email via MailApp, and handles quota", () => {
  const gas = createMinimalGasSandbox();

  const badEmail = gas.callPostJson({ action: "sendOTP", email: "not-an-email", otp: "123456" });
  assert.equal(badEmail.success, false);
  assert.equal(badEmail.code, "INVALID_EMAIL");

  const badOtp = gas.callPostJson({ action: "sendOTP", email: "user@example.com", otp: "12ab" });
  assert.equal(badOtp.success, false);
  assert.equal(badOtp.code, "INVALID_OTP");

  const ok = gas.callPostJson({
    action: "sendOTP",
    email: "Alice@Example.com",
    otp: "654321",
    purpose: "signup",
    fullName: "Alice"
  });
  assert.equal(ok.success, true);
  assert.equal(gas.sentEmails.length, 1);
  assert.equal(gas.sentEmails[0].to, "alice@example.com");
  assert.match(gas.sentEmails[0].body, /654321/);
  assert.match(gas.sentEmails[0].htmlBody, /654321/);

  const quotaGas = createMinimalGasSandbox({ quota: 0 });
  const noQuota = quotaGas.callPostJson({ action: "sendOTP", email: "a@b.com", otp: "111111" });
  assert.equal(noQuota.success, false);
  assert.equal(noQuota.code, "EMAIL_QUOTA_EXCEEDED");
});

test("Code.gs doPost uploadPhoto uploads base64 image to target Drive folder with public VIEW permission", () => {
  const gas = createMinimalGasSandbox();
  const sampleBase64 = Buffer.from("fake-jpeg-binary-data").toString("base64");

  const res = gas.callPostJson({
    action: "uploadPhoto",
    imageData: `data:image/jpeg;base64,${sampleBase64}`,
    fileName: "avatar-crop.jpg"
  });

  assert.equal(res.success, true);
  assert.equal(gas.driveFiles.length, 1);
  assert.equal(gas.driveFiles[0].folderId, TARGET_FOLDER_ID);
  assert.equal(gas.driveFiles[0].access, "ANYONE_WITH_LINK");
  assert.equal(gas.driveFiles[0].permission, "VIEW");
  assert.equal(res.fileId, gas.driveFiles[0].id);
  assert.equal(res.url, `https://lh3.googleusercontent.com/d/${gas.driveFiles[0].id}`);
  assert.equal(res.data.avatarUrl, res.url);
  assert.equal(res.data.mimeType, "image/jpeg");

  // Also test form-encoded fallback and bad MIME rejection
  const formRes = gas.callPostForm({
    action: "uploadPhoto",
    imageData: `data:image/png;base64,${sampleBase64}`,
    fileName: "badge.png"
  });
  assert.equal(formRes.success, true);
  assert.equal(gas.driveFiles.length, 2);

  const badMime = gas.callPostJson({
    action: "uploadPhoto",
    imageData: `data:text/html;base64,${sampleBase64}`,
    fileName: "bad.html"
  });
  assert.equal(badMime.success, false);
  assert.equal(badMime.code, "INVALID_IMAGE_TYPE");
});

test("Code.gs rejects legacy actions (login, signup, fetch, etc.)", () => {
  const gas = createMinimalGasSandbox();
  for (const legacyAction of ["login", "signup", "fetch", "add", "check_session", "update_share"]) {
    const res = gas.callPostJson({ action: legacyAction });
    assert.equal(res.success, false);
    assert.equal(res.code, "UNSUPPORTED_ACTION");
  }
});
