const crypto = require("node:crypto");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizePrivateKey,
  describePrivateKeyIssue,
  getDriveConfig,
  resolveFirebaseProjectId,
  extractGoogleDriveErrorInfo,
  detectImageMimeFromMagicBytes,
  buildDirectImageUrl,
  handleUploadRequest,
  handleDeleteRequest
} = require("../lib/google-drive-service");

const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x02, 0x03
]);

const VALID_ENV = {
  GOOGLE_SERVICE_ACCOUNT_EMAIL: "notevault-bot@example-project.iam.gserviceaccount.com",
  GOOGLE_PRIVATE_KEY: "\"-----BEGIN PRIVATE KEY-----\\nabc123\\n-----END PRIVATE KEY-----\\n\"",
  GOOGLE_DRIVE_FOLDER_ID: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H"
};

const SILENT_LOGGER = { log() {}, info() {}, warn() {}, error() {} };

test("normalizePrivateKey unescapes newlines and trims wrapping quotes", () => {
  const key = normalizePrivateKey(VALID_ENV.GOOGLE_PRIVATE_KEY);
  assert.equal(key, "-----BEGIN PRIVATE KEY-----\nabc123\n-----END PRIVATE KEY-----\n");
});

test("getDriveConfig reports missing required environment variables", () => {
  const res = getDriveConfig({ GOOGLE_DRIVE_FOLDER_ID: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H" });
  assert.equal(res.ok, false);
  assert.deepEqual(res.missing, ["GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_PRIVATE_KEY"]);
});

test("detectImageMimeFromMagicBytes accepts valid image headers and rejects spoofed bytes", () => {
  assert.equal(detectImageMimeFromMagicBytes(VALID_JPEG), "image/jpeg");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  assert.equal(detectImageMimeFromMagicBytes(png), "image/png");
  const gif = Buffer.from("GIF89a000000");
  assert.equal(detectImageMimeFromMagicBytes(gif), "image/gif");
  const webp = Buffer.from("RIFF0000WEBP");
  assert.equal(detectImageMimeFromMagicBytes(webp), "image/webp");
  assert.equal(detectImageMimeFromMagicBytes(Buffer.from("<script>alert(1)</script>")), "");
});

test("handleUploadRequest uploads image to configured Drive folder, sets anyone reader permission, and returns direct URL", async () => {
  let createArgs = null;
  let permArgs = null;

  const result = await handleUploadRequest(
    { method: "POST", headers: { host: "note-vault-tau-one.vercel.app" } },
    {
      env: VALID_ENV,
      logger: SILENT_LOGGER,
      parsedUpload: {
        fields: { userId: "user_1", sessionToken: "tok_1", name: "my-avatar.jpg" },
        file: { filename: "my-avatar.jpg", mimeType: "image/jpeg", buffer: VALID_JPEG }
      },
      sessionVerifier: async () => ({ ok: true, userId: "user_1", ownedAvatarIds: new Set() }),
      driveClientFactory: () => ({
        files: {
          async create(args) {
            createArgs = args;
            return {
              data: {
                id: "uploadedFileId_001",
                name: "my-avatar.jpg",
                mimeType: "image/jpeg",
                size: String(VALID_JPEG.length),
                parents: [VALID_ENV.GOOGLE_DRIVE_FOLDER_ID]
              }
            };
          }
        },
        permissions: {
          async create(args) {
            permArgs = args;
            return { data: { id: "anyoneWithLink" } };
          }
        }
      })
    }
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.success, true);
  assert.equal(result.body.fileId, "uploadedFileId_001");
  assert.equal(result.body.url, buildDirectImageUrl("uploadedFileId_001"));
  assert.deepEqual(createArgs.requestBody.parents, [VALID_ENV.GOOGLE_DRIVE_FOLDER_ID]);
  assert.equal(createArgs.requestBody.appProperties.ownerUserId, "user_1");
  assert.deepEqual(permArgs.requestBody, { role: "reader", type: "anyone" });
  assert.equal(permArgs.fileId, "uploadedFileId_001");
});

test("handleUploadRequest rejects spoofed non-image bytes and missing credentials", async () => {
  const unconfigured = await handleUploadRequest(
    { method: "POST", headers: {} },
    { env: {}, logger: SILENT_LOGGER }
  );
  assert.equal(unconfigured.status, 503);
  assert.equal(unconfigured.body.code, "UPLOAD_NOT_CONFIGURED");

  const spoofed = await handleUploadRequest(
    { method: "POST", headers: {} },
    {
      env: VALID_ENV,
      logger: SILENT_LOGGER,
      parsedUpload: {
        fields: { userId: "user_1", sessionToken: "tok_1" },
        file: { filename: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not-really-an-image-bytes") }
      },
      sessionVerifier: async () => ({ ok: true, userId: "user_1", ownedAvatarIds: new Set() })
    }
  );
  assert.equal(spoofed.status, 400);
  assert.equal(spoofed.body.code, "INVALID_FILE_TYPE");
});

test("handleDeleteRequest verifies ownership via user doc or Drive appProperties and deletes file", async () => {
  const deletedIds = [];

  // 1. Owned via Firestore user doc
  const ownRes = await handleDeleteRequest(
    { method: "POST", headers: {}, query: {} },
    {
      env: VALID_ENV,
      logger: SILENT_LOGGER,
      body: { fileId: "ownedAvatar_12345", userId: "user_1", sessionToken: "tok_1" },
      sessionVerifier: async () => ({
        ok: true,
        userId: "user_1",
        ownedAvatarIds: new Set(["ownedAvatar_12345"])
      }),
      driveClientFactory: () => ({
        files: {
          async delete({ fileId }) {
            deletedIds.push(fileId);
          }
        }
      })
    }
  );
  assert.equal(ownRes.status, 200);
  assert.equal(ownRes.body.deleted, true);
  assert.deepEqual(deletedIds, ["ownedAvatar_12345"]);

  // 2. Rejects deleting another user's file
  const forbiddenRes = await handleDeleteRequest(
    { method: "POST", headers: {}, query: {} },
    {
      env: VALID_ENV,
      logger: SILENT_LOGGER,
      body: { fileId: "otherUsersFile_999", userId: "user_1", sessionToken: "tok_1" },
      sessionVerifier: async () => ({
        ok: true,
        userId: "user_1",
        ownedAvatarIds: new Set()
      }),
      driveClientFactory: () => ({
        files: {
          async get() {
            return {
              data: {
                id: "otherUsersFile_999",
                parents: [VALID_ENV.GOOGLE_DRIVE_FOLDER_ID],
                appProperties: { ownerUserId: "user_2" }
              }
            };
          },
          async delete() {
            throw new Error("Should not delete unauthorized file");
          }
        }
      })
    }
  );
  assert.equal(forbiddenRes.status, 403);
  assert.equal(forbiddenRes.body.code, "FORBIDDEN");

  // 3. Treats Drive 404 as already deleted
  const goneRes = await handleDeleteRequest(
    { method: "DELETE", headers: {}, query: { fileId: "missingFile_12345" } },
    {
      env: VALID_ENV,
      logger: SILENT_LOGGER,
      body: { userId: "user_1", sessionToken: "tok_1" },
      sessionVerifier: async () => ({
        ok: true,
        userId: "user_1",
        ownedAvatarIds: new Set(["missingFile_12345"])
      }),
      driveClientFactory: () => ({
        files: {
          async delete() {
            const err = new Error("File not found");
            err.code = 404;
            throw err;
          }
        }
      })
    }
  );
  assert.equal(goneRes.status, 200);
  assert.equal(goneRes.body.alreadyDeleted, true);
});

test("resolveFirebaseProjectId ignores commented placeholder and falls back to active project", () => {
  assert.equal(resolveFirebaseProjectId({}), "notevault-250e4");
  assert.equal(resolveFirebaseProjectId({ FIREBASE_PROJECT_ID: "custom-proj-123" }), "custom-proj-123");
});

test("normalizePrivateKey handles double-escaped newlines and trailing commas", () => {
  const messy = '"-----BEGIN PRIVATE KEY-----\\\\nabc123\\\\n-----END PRIVATE KEY-----\\\\n",';
  assert.equal(
    normalizePrivateKey(messy),
    "-----BEGIN PRIVATE KEY-----\nabc123\n-----END PRIVATE KEY-----\n"
  );
});

test("extractGoogleDriveErrorInfo maps quota, PEM key, invalid_grant, and disabled API errors clearly", () => {
  const quota = extractGoogleDriveErrorInfo({
    code: 403,
    errors: [{ reason: "storageQuotaExceeded", message: "Service Accounts do not have storage quota." }]
  });
  assert.equal(quota.code, "STORAGE_QUOTA_EXCEEDED");
  assert.equal(quota.status, 403);

  const badKey = extractGoogleDriveErrorInfo({
    code: "ERR_OSSL_UNSUPPORTED",
    message: "error:1E08010C:DECODER routines::unsupported"
  });
  assert.equal(badKey.code, "INVALID_PRIVATE_KEY");

  const grant = extractGoogleDriveErrorInfo({
    message: "invalid_grant: Invalid JWT Signature."
  });
  assert.equal(grant.code, "INVALID_SERVICE_ACCOUNT");
  assert.equal(grant.status, 401);

  const disabled = extractGoogleDriveErrorInfo({
    response: {
      status: 403,
      data: { error: { errors: [{ reason: "accessNotConfigured" }], message: "Google Drive API has not been used." } }
    }
  });
  assert.equal(disabled.code, "DRIVE_API_DISABLED");
});

test("handleUploadRequest sends binary non-objectMode stream and succeeds even if permissions call warns", async () => {
  let receivedObjectMode = null;

  const result = await handleUploadRequest(
    { method: "POST", headers: {} },
    {
      env: VALID_ENV,
      logger: SILENT_LOGGER,
      parsedUpload: {
        fields: { userId: "user_1", sessionToken: "tok_1" },
        file: { filename: "pic.jpg", mimeType: "image/jpeg", buffer: VALID_JPEG }
      },
      sessionVerifier: async () => ({ ok: true, userId: "user_1", ownedAvatarIds: new Set() }),
      driveClientFactory: () => ({
        files: {
          async create(args) {
            receivedObjectMode = args.media.body.readableObjectMode;
            return { data: { id: "binaryStreamId_001", parents: [VALID_ENV.GOOGLE_DRIVE_FOLDER_ID] } };
          }
        },
        permissions: {
          async create() {
            throw new Error("Transient permission warning");
          }
        }
      })
    }
  );

  assert.equal(receivedObjectMode, false);
  assert.equal(result.status, 200);
  assert.equal(result.body.success, true);
  assert.equal(result.body.fileId, "binaryStreamId_001");
});

test("normalizePrivateKey reconstructs valid PEM from spaces, JSON, prefixes, smart quotes, and base64", () => {
  const { privateKey: realPem } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" }
  });
  const canonical = normalizePrivateKey(realPem);
  assert.equal(describePrivateKeyIssue(canonical), "");

  // 1. Spaces replacing newlines (common when pasted via mobile chat/notes)
  const spaced = realPem.replace(/\n+/g, " ");
  assert.equal(normalizePrivateKey(spaced), canonical);
  assert.equal(crypto.createPrivateKey(normalizePrivateKey(spaced)).type, "private");

  // 2. Full Service Account JSON pasted into GOOGLE_PRIVATE_KEY
  const fullJson = JSON.stringify({
    type: "service_account",
    client_email: "bot@example.iam.gserviceaccount.com",
    private_key: realPem
  });
  assert.equal(normalizePrivateKey(fullJson), canonical);

  // 3. Partial JSON property line with smart quotes and trailing comma
  const escaped = realPem.replace(/\n/g, "\\n");
  const prefixedSmart = `\u201Cprivate_key\u201D: \u201C${escaped}\u201D,`;
  assert.equal(normalizePrivateKey(prefixedSmart), canonical);

  // 4. Base64-encoded PEM string
  const b64 = Buffer.from(realPem, "utf8").toString("base64");
  assert.equal(normalizePrivateKey(b64), canonical);

  // 4b. Stripped leading dashes and clipped END footer line (common env/mobile paste quirk)
  const bodyOnly = canonical
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .trim();
  const mangledHeaderFooter = "-BEGIN PRIVATE KEY-----\n" + bodyOnly + "\n-";
  assert.equal(normalizePrivateKey(mangledHeaderFooter.replace(/\n/g, "\\n")), canonical);
  assert.equal(crypto.createPrivateKey(normalizePrivateKey(mangledHeaderFooter)).type, "private");

  // 5. Missing header or truncated key returns safe non-secret hint
  assert.equal(describePrivateKeyIssue("0123456789abcdef0123456789abcdef01234567"), "looks like private_key_id instead of private_key");
  assert.equal(describePrivateKeyIssue("-----BEGIN PRIVATE KEY-----\nabcdef"), "missing BEGIN/END PRIVATE KEY header");
  assert.equal(describePrivateKeyIssue("-----BEGIN PRIVATE KEY-----\nabc123\n-----END PRIVATE KEY-----\n"), "key appears truncated or incomplete");
  assert.equal(describePrivateKeyIssue("-----BEGIN PUBLIC KEY-----\nabc123\n-----END PUBLIC KEY-----\n"), "contains a public key or certificate instead of a private key");
});

test("handleUploadRequest returns non-secret format hint when GOOGLE_PRIVATE_KEY fails to parse", async () => {
  const secretFragment = "SUPERSECRETKEYBODYFRAG";
  const result = await handleUploadRequest(
    { method: "POST", headers: {} },
    {
      env: {
        ...VALID_ENV,
        GOOGLE_PRIVATE_KEY: `-----BEGIN PRIVATE KEY-----\n${secretFragment}`
      },
      logger: SILENT_LOGGER,
      parsedUpload: {
        fields: { userId: "user_1", sessionToken: "tok_1" },
        file: { filename: "pic.jpg", mimeType: "image/jpeg", buffer: VALID_JPEG }
      },
      sessionVerifier: async () => ({ ok: true, userId: "user_1", ownedAvatarIds: new Set() }),
      driveClientFactory: () => ({
        files: {
          async create() {
            const err = new Error(`error:1E08010C:DECODER routines::unsupported`);
            err.code = "ERR_OSSL_UNSUPPORTED";
            throw err;
          }
        }
      })
    }
  );

  assert.equal(result.status, 500);
  assert.equal(result.body.code, "INVALID_PRIVATE_KEY");
  assert.match(result.body.message, /missing BEGIN\/END PRIVATE KEY header/i);
  assert.equal(result.body.message.includes(secretFragment), false);
});

test("getDriveConfig prefers OAuth2 refresh token mode for personal My Drive folders", () => {
  const oauthEnv = {
    GOOGLE_OAUTH_CLIENT_ID: "client-id.apps.googleusercontent.com",
    GOOGLE_OAUTH_CLIENT_SECRET: "client-secret",
    GOOGLE_OAUTH_REFRESH_TOKEN: "refresh-token",
    GOOGLE_DRIVE_FOLDER_ID: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H"
  };
  const cfg = getDriveConfig(oauthEnv);
  assert.equal(cfg.ok, true);
  assert.equal(cfg.mode, "oauth_refresh");
  assert.equal(cfg.folderId, "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H");

  const grantErr = extractGoogleDriveErrorInfo(
    { message: "invalid_grant" },
    "upload",
    "oauth_refresh"
  );
  assert.equal(grantErr.code, "INVALID_SERVICE_ACCOUNT");
  assert.match(grantErr.message, /GOOGLE_OAUTH_REFRESH_TOKEN/);
});

test("parseMultipartUpload handles pre-buffered req.rawBody on serverless runtimes", async () => {
  const { parseMultipartUpload } = require("../lib/google-drive-service");
  const boundary = "----NoteVaultTestBoundary";
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="userId"\r\n\r\nuser_raw_1\r\n` +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="avatar.jpg"\r\n` +
      `Content-Type: image/jpeg\r\n\r\n`
    ),
    VALID_JPEG,
    Buffer.from(`\r\n--${boundary}--\r\n`)
  ]);
  const parsed = await parseMultipartUpload({
    headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
    rawBody: body
  });
  assert.equal(parsed.fields.userId, "user_raw_1");
  assert.ok(parsed.file);
  assert.equal(parsed.file.filename, "avatar.jpg");
  assert.equal(Buffer.compare(parsed.file.buffer, VALID_JPEG), 0);
});

