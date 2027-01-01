const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { PassThrough } = require("stream");
const Busboy = require("busboy");
const { google } = require("googleapis");

const DRIVE_FILE_ID_RE = /^[A-Za-z0-9_-]{10,120}$/;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif"
]);

function extractDriveFileIdFromUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  const lh3 = value.match(/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,120})/i);
  if (lh3 && lh3[1]) return lh3[1];
  const drive = value.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]{10,120})/i);
  if (drive && drive[1]) return drive[1];
  const queryId = value.match(/[?&]id=([A-Za-z0-9_-]{10,120})/i);
  if (queryId && queryId[1]) return queryId[1];
  return "";
}

function parseDriveFolderId(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const match = raw.match(/\/folders\/([A-Za-z0-9_-]{10,120})/);
  if (match && match[1]) return match[1];
  if (DRIVE_FILE_ID_RE.test(raw)) return raw;
  return "";
}

function unwrapQuotedKey(input) {
  let key = String(input || "").trim();
  // Normalize smart/curly quotes pasted from mobile notes or messaging apps
  key = key.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  while (key.endsWith(",")) {
    key = key.slice(0, -1).trim();
  }
  const prefixMatch = key.match(/^(?:["']?(?:GOOGLE_PRIVATE_KEY|private_key)["']?\s*[:=]\s*)/i);
  if (prefixMatch) {
    key = key.slice(prefixMatch[0].length).trim();
    while (key.endsWith(",")) {
      key = key.slice(0, -1).trim();
    }
  }
  let changed = true;
  while (changed && key.length >= 2) {
    changed = false;
    if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
      key = key.slice(1, -1).trim();
      changed = true;
      while (key.endsWith(",")) {
        key = key.slice(0, -1).trim();
      }
    }
  }
  if ((key.startsWith('"') || key.startsWith("'")) && !key.endsWith(key[0])) {
    key = key.slice(1).trim();
  } else if ((key.endsWith('"') || key.endsWith("'")) && !key.startsWith(key[key.length - 1])) {
    key = key.slice(0, -1).trim();
  }
  return key;
}

function unescapeNewlines(input) {
  let out = String(input || "");
  for (let i = 0; i < 3; i++) {
    const next = out
      .replace(/\\\\/g, "\\")
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "\n");
    if (next === out) break;
    out = next;
  }
  return out.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function reconstructPem(text) {
  const src = String(text || "");
  const exactMatch = src.match(
    /(-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)([\s\S]*?)(-----END (?:RSA |EC )?PRIVATE KEY-----)/
  );
  if (exactMatch) {
    const header = exactMatch[1];
    const footer = exactMatch[3];
    const body = exactMatch[2].replace(/\s+/g, "");
    if (!body) return `${header}\n${footer}\n`;
    const lines = body.match(/.{1,64}/g) || [body];
    return `${header}\n${lines.join("\n")}\n${footer}\n`;
  }

  // Recover keys where copy/paste or env editors stripped header dashes or clipped the END line
  const relaxedMatch = src.match(
    /-{0,5}\s*BEGIN ((?:RSA |EC )?PRIVATE KEY)\s*-{0,5}\s*([\s\S]*?)(?:\s*-{0,5}\s*END (?:RSA |EC )?PRIVATE KEY\s*-{0,5}|\s*-+)?\s*$/i
  );
  if (relaxedMatch) {
    const label = relaxedMatch[1].toUpperCase();
    const body = relaxedMatch[2].replace(/\s+/g, "");
    if (body.length >= 800 && /^[A-Za-z0-9+/=]+$/.test(body)) {
      const lines = body.match(/.{1,64}/g) || [body];
      return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
    }
  }

  return "";
}

function normalizePrivateKey(rawKey) {
  let raw = String(rawKey || "").trim();
  if (!raw) return "";

  if (raw.startsWith("{") && raw.includes("private_key")) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.private_key === "string") {
        raw = parsed.private_key;
      }
    } catch (_err) {
      // Fall through so PEM extraction can still recover keys with unescaped newlines
    }
  }

  const key = unescapeNewlines(unwrapQuotedKey(raw)).trim();
  if (!key) return "";

  const reconstructed = reconstructPem(key);
  if (reconstructed) return reconstructed;

  // Support base64-encoded PEM values
  const compact = key.replace(/\s+/g, "");
  if (compact.length >= 64 && /^[A-Za-z0-9+/=]+$/.test(compact) && !/BEGIN/i.test(key)) {
    try {
      const decoded = Buffer.from(compact, "base64").toString("utf8");
      const decodedPem = reconstructPem(unescapeNewlines(decoded));
      if (decodedPem) return decodedPem;
    } catch (_err) {}
  }

  return key + "\n";
}

function describePrivateKeyIssue(rawKey) {
  const normalized = normalizePrivateKey(rawKey).trim();
  if (!normalized) return "env var is empty";

  if (/^[0-9a-f]{32,64}$/i.test(normalized)) {
    return "looks like private_key_id instead of private_key";
  }
  if (/-----BEGIN (?:PUBLIC KEY|CERTIFICATE)-----/i.test(normalized)) {
    return "contains a public key or certificate instead of a private key";
  }
  const pemMatch = normalized.match(
    /(-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)([\s\S]*?)(-----END (?:RSA |EC )?PRIVATE KEY-----)/
  );
  if (!pemMatch) {
    return "missing BEGIN/END PRIVATE KEY header";
  }
  const body = pemMatch[2].replace(/\s+/g, "");
  if (!body || /[^A-Za-z0-9+/=]/.test(body)) {
    return "unexpected characters inside key body";
  }
  if (!/EC PRIVATE KEY/.test(pemMatch[1]) && body.length < 800) {
    return "key appears truncated or incomplete";
  }
  try {
    crypto.createPrivateKey(normalized + "\n");
    return "";
  } catch (_err) {
    return "key contents are corrupted or incomplete";
  }
}

function bufferToBinaryStream(buffer) {
  const stream = new PassThrough();
  stream.end(buffer);
  return stream;
}

function sanitizeSafeErrorDetail(raw) {
  return String(raw || "")
    .replace(/-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g, "[redacted-key]")
    .replace(/ya29\.[A-Za-z0-9._-]+/g, "[redacted-token]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

function extractGoogleDriveErrorInfo(err, action = "upload", authMode = "service_account") {
  const numericStatus =
    Number(err && err.response && err.response.status) ||
    Number(err && err.status) ||
    (Number.isFinite(Number(err && err.code)) ? Number(err.code) : 0);
  const rawCode = err && typeof err.code === "string" ? err.code : "";
  const respError = err && err.response && err.response.data ? err.response.data.error : null;
  const reason =
    (err && Array.isArray(err.errors) && err.errors[0] && err.errors[0].reason) ||
    (respError && Array.isArray(respError.errors) && respError.errors[0] && respError.errors[0].reason) ||
    (typeof respError === "string" ? respError : "") ||
    "";
  const rawMsg =
    (respError && typeof respError.message === "string" && respError.message) ||
    (err && typeof err.message === "string" && err.message) ||
    "";
  const combined = `${reason} ${rawCode} ${rawMsg}`.toLowerCase();

  if (
    reason === "storageQuotaExceeded" ||
    combined.includes("service accounts do not have storage quota") ||
    combined.includes("storage quota has been exceeded")
  ) {
    return {
      status: 403,
      code: "STORAGE_QUOTA_EXCEEDED",
      message: "Personal My Drive folders cannot be written by a Service Account. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, and GOOGLE_OAUTH_REFRESH_TOKEN in your environment variables (or move the folder to a Workspace Shared Drive)."
    };
  }
  if (
    rawCode.startsWith("ERR_OSSL_") ||
    combined.includes("decoder routines") ||
    combined.includes("invalid pem") ||
    combined.includes("unsupported") && combined.includes("key")
  ) {
    return {
      status: 500,
      code: "INVALID_PRIVATE_KEY",
      message: "GOOGLE_PRIVATE_KEY format is invalid. Copy the exact private_key value (with BEGIN/END lines) from your Service Account JSON."
    };
  }
  if (
    reason === "invalid_grant" ||
    reason === "unauthorized_client" ||
    combined.includes("invalid_grant") ||
    combined.includes("invalid jwt")
  ) {
    return {
      status: 401,
      code: "INVALID_SERVICE_ACCOUNT",
      message: authMode === "oauth_refresh"
        ? "Google OAuth2 refresh token auth failed. Verify GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, and GOOGLE_OAUTH_REFRESH_TOKEN."
        : "Google Service Account auth failed. Verify GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY."
    };
  }
  if (
    reason === "accessNotConfigured" ||
    combined.includes("google drive api has not been used") ||
    combined.includes("drive api") && combined.includes("disabled")
  ) {
    return {
      status: 403,
      code: "DRIVE_API_DISABLED",
      message: "Enable Google Drive API in Google Cloud Console for this Service Account's project."
    };
  }
  if (numericStatus === 403 || numericStatus === 404) {
    return {
      status: numericStatus,
      code: "FOLDER_ACCESS_DENIED",
      message: "Storage folder is not accessible. Share the Google Drive folder with your Service Account email as Editor."
    };
  }

  const detail = sanitizeSafeErrorDetail(rawMsg || reason || rawCode);
  const label = action === "delete" ? "delete" : "upload";
  return {
    status: numericStatus >= 400 && numericStatus < 600 ? numericStatus : 502,
    code: action === "delete" ? "DELETE_FAILED" : "UPLOAD_FAILED",
    message: detail
      ? `Failed to ${label} photo (${numericStatus || rawCode || "Drive error"}: ${detail})`
      : `Failed to ${label} photo. Please try again.`
  };
}

function getDriveConfig(env = process.env) {
  const folderId = parseDriveFolderId(env.GOOGLE_DRIVE_FOLDER_ID);
  const oauthClientId = String(env.GOOGLE_OAUTH_CLIENT_ID || "").trim();
  const oauthClientSecret = String(env.GOOGLE_OAUTH_CLIENT_SECRET || "").trim();
  const oauthRefreshToken = String(env.GOOGLE_OAUTH_REFRESH_TOKEN || "").trim();

  if (oauthClientId && oauthClientSecret && oauthRefreshToken && folderId) {
    return {
      ok: true,
      mode: "oauth_refresh",
      missing: [],
      oauthClientId,
      oauthClientSecret,
      oauthRefreshToken,
      folderId
    };
  }

  const clientEmail = String(env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "").trim();
  const privateKey = normalizePrivateKey(env.GOOGLE_PRIVATE_KEY);
  const missing = [];
  if (!clientEmail) missing.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  if (!privateKey) missing.push("GOOGLE_PRIVATE_KEY");
  if (!folderId) missing.push("GOOGLE_DRIVE_FOLDER_ID");
  return {
    ok: missing.length === 0,
    mode: missing.length === 0 ? "service_account" : "none",
    missing,
    clientEmail,
    privateKey,
    folderId
  };
}

const DEFAULT_FIREBASE_PROJECT_ID = "notevault-250e4";

function resolveFirebaseProjectId(env = process.env) {
  if (typeof env.FIREBASE_PROJECT_ID === "string" && env.FIREBASE_PROJECT_ID.trim()) {
    return env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const cfgPath = path.join(__dirname, "..", "js", "firebase-config.js");
    const cfgSrc = fs.readFileSync(cfgPath, "utf8");
    const stripped = cfgSrc
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    const match = stripped.match(/\bprojectId\s*:\s*["']([^"']+)["']/);
    if (match && match[1] && !/^YOUR_/i.test(match[1].trim())) {
      return match[1].trim();
    }
  } catch (_err) {}
  return DEFAULT_FIREBASE_PROJECT_ID;
}

function readFirestoreString(fields, key) {
  const entry = fields && fields[key];
  return entry && typeof entry.stringValue === "string" ? entry.stringValue : "";
}

function collectOwnedAvatarIdsFromFields(fields) {
  const ids = new Set();
  if (!fields || typeof fields !== "object") return ids;
  const directKeys = ["avatarDriveFileId", "avatarFileId", "previousAvatarDriveFileId"];
  for (const key of directKeys) {
    const val = readFirestoreString(fields, key).trim();
    if (DRIVE_FILE_ID_RE.test(val)) ids.add(val);
  }
  const urlKeys = ["avatarUrl", "avatarURL", "avatar_url", "photoURL", "photoUrl"];
  for (const key of urlKeys) {
    const extracted = extractDriveFileIdFromUrl(readFirestoreString(fields, key));
    if (DRIVE_FILE_ID_RE.test(extracted)) ids.add(extracted);
  }
  return ids;
}

async function verifyUserSessionInFirestore({
  userId,
  sessionToken,
  env = process.env,
  fetchImpl = fetch
}) {
  const projectId = resolveFirebaseProjectId(env);
  if (!projectId) {
    return { ok: false, status: 503, code: "CONFIG_ERROR", message: "Authentication database is not configured." };
  }
  const cleanUid = String(userId || "").trim();
  const cleanTok = String(sessionToken || "").trim();
  if (!cleanUid || !cleanTok) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Sign in required." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const docUrl =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
      `/databases/(default)/documents/users/${encodeURIComponent(cleanUid)}`;
    const res = await fetchImpl(docUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal
    });
    if (res.status === 404) {
      return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Invalid session." };
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch (_err) {}
    if (!res.ok || !json || !json.fields) {
      return { ok: false, status: 503, code: "AUTH_UNAVAILABLE", message: "Unable to verify session right now." };
    }
    const activeToken = readFirestoreString(json.fields, "sessionToken");
    if (!activeToken || activeToken !== cleanTok) {
      return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Invalid or expired session." };
    }
    return {
      ok: true,
      userId: cleanUid,
      fields: json.fields,
      ownedAvatarIds: collectOwnedAvatarIdsFromFields(json.fields)
    };
  } catch (_err) {
    return { ok: false, status: 503, code: "AUTH_UNAVAILABLE", message: "Unable to verify session right now." };
  } finally {
    clearTimeout(timer);
  }
}

function isSameOriginAllowed(req) {
  const origin = req && req.headers ? req.headers.origin : "";
  if (!origin) return true;
  const host = String(
    (req.headers["x-forwarded-host"] || req.headers.host || "")
  )
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (!host) return true;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch (_e) {
    return false;
  }
}

function sanitizeFileName(name, fallback = "profile-photo.jpg") {
  const clean = String(name || fallback)
    .replace(/[\r\n\t\\/:*?"<>|]+/g, "_")
    .trim();
  return clean.slice(0, 120) || fallback;
}

function detectImageMimeFromMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return "";
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  // GIF: GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return "image/gif";
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return "";
}

function createGoogleDriveClient(config) {
  if (config && config.mode === "oauth_refresh") {
    const auth = new google.auth.OAuth2(config.oauthClientId, config.oauthClientSecret);
    auth.setCredentials({ refresh_token: config.oauthRefreshToken });
    return google.drive({ version: "v3", auth });
  }
  const auth = new google.auth.JWT({
    email: config.clientEmail,
    key: config.privateKey,
    scopes: ["https://www.googleapis.com/auth/drive"]
  });
  return google.drive({ version: "v3", auth });
}

function parseMultipartUpload(req) {
  return new Promise((resolve, reject) => {
    const contentType = String((req && req.headers && req.headers["content-type"]) || "");
    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      const err = new Error("Request must be multipart/form-data.");
      err.status = 400;
      err.code = "INVALID_CONTENT_TYPE";
      reject(err);
      return;
    }

    let busboy;
    try {
      busboy = Busboy({
        headers: req.headers,
        limits: {
          files: 1,
          fields: 10,
          fieldSize: 4096,
          fileSize: MAX_UPLOAD_BYTES
        }
      });
    } catch (_err) {
      const err = new Error("Invalid multipart form payload.");
      err.status = 400;
      err.code = "INVALID_MULTIPART";
      reject(err);
      return;
    }

    const fields = {};
    let fileInfo = null;
    let fileTooLarge = false;
    let finished = false;

    const fail = (err) => {
      if (finished) return;
      finished = true;
      reject(err);
    };

    busboy.on("field", (name, val) => {
      if (typeof name === "string" && name.length <= 64) {
        fields[name] = String(val || "");
      }
    });

    busboy.on("file", (_fieldName, stream, info) => {
      const chunks = [];
      let totalBytes = 0;
      const declaredMime = String((info && info.mimeType) || "").trim().toLowerCase();
      const rawName = (info && info.filename) || "profile-photo.jpg";

      stream.on("data", (chunk) => {
        totalBytes += chunk.length;
        if (totalBytes <= MAX_UPLOAD_BYTES) {
          chunks.push(chunk);
        }
      });

      stream.on("limit", () => {
        fileTooLarge = true;
      });

      stream.on("end", () => {
        if (fileTooLarge) return;
        fileInfo = {
          filename: rawName,
          mimeType: declaredMime,
          buffer: Buffer.concat(chunks)
        };
      });

      stream.on("error", () => {
        const err = new Error("Could not read uploaded file.");
        err.status = 400;
        err.code = "FILE_READ_ERROR";
        fail(err);
      });
    });

    busboy.on("filesLimit", () => {
      const err = new Error("Only one file may be uploaded per request.");
      err.status = 400;
      err.code = "TOO_MANY_FILES";
      fail(err);
    });

    busboy.on("error", () => {
      const err = new Error("Malformed multipart upload.");
      err.status = 400;
      err.code = "INVALID_MULTIPART";
      fail(err);
    });

    busboy.on("finish", () => {
      if (finished) return;
      finished = true;
      if (fileTooLarge) {
        const err = new Error("Image is too large. Maximum size is 5 MB.");
        err.status = 413;
        err.code = "FILE_TOO_LARGE";
        reject(err);
        return;
      }
      resolve({ fields, file: fileInfo });
    });

    const preBuffered = Buffer.isBuffer(req && req.rawBody)
      ? req.rawBody
      : Buffer.isBuffer(req && req.body)
        ? req.body
        : null;

    if (preBuffered) {
      busboy.end(preBuffered);
      return;
    }

    if (req && typeof req.on === "function") {
      req.on("error", () => {
        const err = new Error("Upload stream failed.");
        err.status = 400;
        err.code = "FILE_READ_ERROR";
        fail(err);
      });
      req.on("aborted", () => {
        const err = new Error("Upload was interrupted.");
        err.status = 400;
        err.code = "FILE_READ_ERROR";
        fail(err);
      });
    }

    req.pipe(busboy);
  });
}

function buildDirectImageUrl(fileId) {
  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}`;
}

async function handleUploadRequest(req, options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || fetch;
  const driveClientFactory = options.driveClientFactory || createGoogleDriveClient;
  const sessionVerifier = options.sessionVerifier || verifyUserSessionInFirestore;
  const logger = options.logger || console;

  if (req.method !== "POST") {
    return {
      status: 405,
      headers: { Allow: "POST" },
      body: { success: false, code: "METHOD_NOT_ALLOWED", message: "Method not allowed. Use POST." }
    };
  }

  if (!isSameOriginAllowed(req)) {
    return {
      status: 403,
      body: { success: false, code: "FORBIDDEN_ORIGIN", message: "Cross-origin upload request rejected." }
    };
  }

  const driveConfig = getDriveConfig(env);
  if (!driveConfig.ok) {
    logger.warn("[DriveUpload] Missing env vars:", driveConfig.missing.join(", "));
    return {
      status: 503,
      body: {
        success: false,
        code: "UPLOAD_NOT_CONFIGURED",
        message: "Server photo storage is not configured on this deployment. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REFRESH_TOKEN, and GOOGLE_DRIVE_FOLDER_ID (or Service Account variables) in your hosting environment variables."
      }
    };
  }

  let parsed;
  try {
    parsed = options.parsedUpload || (await parseMultipartUpload(req));
  } catch (err) {
    return {
      status: err.status || 400,
      body: {
        success: false,
        code: err.code || "INVALID_UPLOAD",
        message: err.message || "Invalid file upload."
      }
    };
  }

  const fields = parsed.fields || {};
  const file = parsed.file;
  const userId = String(fields.userId || req.headers["x-user-id"] || "").trim();
  const sessionToken = String(fields.sessionToken || req.headers["x-session-token"] || "").trim();

  const authCheck = await sessionVerifier({ userId, sessionToken, env, fetchImpl });
  if (!authCheck.ok) {
    return {
      status: authCheck.status || 401,
      body: {
        success: false,
        code: authCheck.code || "UNAUTHORIZED",
        message: authCheck.message || "Sign in required."
      }
    };
  }

  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    return {
      status: 400,
      body: { success: false, code: "MISSING_FILE", message: "Please attach an image file to upload." }
    };
  }

  if (file.buffer.length > MAX_UPLOAD_BYTES) {
    return {
      status: 413,
      body: { success: false, code: "FILE_TOO_LARGE", message: "Image is too large. Maximum size is 5 MB." }
    };
  }

  const detectedMime = detectImageMimeFromMagicBytes(file.buffer);
  const declaredMime = String(file.mimeType || "").trim().toLowerCase();
  if (!detectedMime || (declaredMime && !ALLOWED_MIME_TYPES.has(declaredMime))) {
    return {
      status: 400,
      body: {
        success: false,
        code: "INVALID_FILE_TYPE",
        message: "Only valid JPEG, PNG, WebP, or GIF images are allowed."
      }
    };
  }

  const extMap = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif"
  };
  const fallbackName = `profile-${authCheck.userId}-${Date.now()}${extMap[detectedMime] || ".jpg"}`;
  const fileName = sanitizeFileName(fields.name || file.filename, fallbackName);

  try {
    const drive = driveClientFactory(driveConfig);
    const createRes = await drive.files.create({
      requestBody: {
        name: fileName,
        parents: [driveConfig.folderId],
        mimeType: detectedMime,
        appProperties: {
          ownerUserId: authCheck.userId,
          app: "notevault"
        }
      },
      media: {
        mimeType: detectedMime,
        body: bufferToBinaryStream(file.buffer)
      },
      fields: "id,name,mimeType,size,parents",
      supportsAllDrives: true
    });

    const createdData = createRes && createRes.data ? createRes.data : {};
    const fileId = String(createdData.id || "").trim();
    if (!DRIVE_FILE_ID_RE.test(fileId)) {
      logger.error("[DriveUpload] Drive returned empty or invalid file ID.");
      return {
        status: 502,
        body: { success: false, code: "UPLOAD_FAILED", message: "Could not save photo to storage." }
      };
    }

    try {
      await drive.permissions.create({
        fileId,
        requestBody: {
          role: "reader",
          type: "anyone"
        },
        supportsAllDrives: true
      });
    } catch (permErr) {
      logger.warn("[DriveUpload] Permission update warning:", sanitizeSafeErrorDetail(permErr && permErr.message));
    }

    const url = buildDirectImageUrl(fileId);
    return {
      status: 200,
      body: {
        success: true,
        fileId,
        driveFileId: fileId,
        url,
        avatarUrl: url,
        name: createdData.name || fileName,
        mimeType: createdData.mimeType || detectedMime,
        size: Number(createdData.size || file.buffer.length),
        folderId: driveConfig.folderId
      }
    };
  } catch (err) {
    const mapped = extractGoogleDriveErrorInfo(err, "upload", driveConfig.mode);
    let message = mapped.message;
    let safeLogDetail = sanitizeSafeErrorDetail(err && err.message);
    if (mapped.code === "INVALID_PRIVATE_KEY") {
      const hint = describePrivateKeyIssue(env.GOOGLE_PRIVATE_KEY);
      if (hint) {
        message = `GOOGLE_PRIVATE_KEY format is invalid (${hint}). Copy the exact private_key value (with BEGIN/END lines) from your Service Account JSON.`;
        safeLogDetail = hint;
      }
    }
    logger.error("[DriveUpload] Service account upload failed:", mapped.code, mapped.status, safeLogDetail);
    return {
      status: mapped.status,
      body: {
        success: false,
        code: mapped.code,
        message
      }
    };
  }
}

async function handleDeleteRequest(req, options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || fetch;
  const driveClientFactory = options.driveClientFactory || createGoogleDriveClient;
  const sessionVerifier = options.sessionVerifier || verifyUserSessionInFirestore;
  const logger = options.logger || console;

  if (req.method !== "POST" && req.method !== "DELETE") {
    return {
      status: 405,
      headers: { Allow: "POST, DELETE" },
      body: { success: false, code: "METHOD_NOT_ALLOWED", message: "Method not allowed. Use POST or DELETE." }
    };
  }

  if (!isSameOriginAllowed(req)) {
    return {
      status: 403,
      body: { success: false, code: "FORBIDDEN_ORIGIN", message: "Cross-origin delete request rejected." }
    };
  }

  const driveConfig = getDriveConfig(env);
  if (!driveConfig.ok) {
    logger.warn("[DriveDelete] Missing env vars:", driveConfig.missing.join(", "));
    return {
      status: 503,
      body: {
        success: false,
        code: "DELETE_NOT_CONFIGURED",
        message: "Server photo storage is not configured on this deployment. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REFRESH_TOKEN, and GOOGLE_DRIVE_FOLDER_ID (or Service Account variables) in your hosting environment variables."
      }
    };
  }

  const body = options.body && typeof options.body === "object" ? options.body : {};
  const query = req.query && typeof req.query === "object" ? req.query : {};
  const fileId = String(body.fileId || body.driveFileId || query.fileId || "").trim();
  const userId = String(body.userId || query.userId || req.headers["x-user-id"] || "").trim();
  const sessionToken = String(body.sessionToken || query.sessionToken || req.headers["x-session-token"] || "").trim();

  if (!DRIVE_FILE_ID_RE.test(fileId)) {
    return {
      status: 400,
      body: { success: false, code: "INVALID_FILE_ID", message: "A valid fileId is required." }
    };
  }

  const authCheck = await sessionVerifier({ userId, sessionToken, env, fetchImpl });
  if (!authCheck.ok) {
    return {
      status: authCheck.status || 401,
      body: {
        success: false,
        code: authCheck.code || "UNAUTHORIZED",
        message: authCheck.message || "Sign in required."
      }
    };
  }

  try {
    const drive = driveClientFactory(driveConfig);

    let isAuthorizedOwner = Boolean(authCheck.ownedAvatarIds && authCheck.ownedAvatarIds.has(fileId));
    if (!isAuthorizedOwner) {
      try {
        const metaRes = await drive.files.get({
          fileId,
          fields: "id,parents,appProperties",
          supportsAllDrives: true
        });
        const meta = metaRes && metaRes.data ? metaRes.data : {};
        const appProps = meta.appProperties && typeof meta.appProperties === "object" ? meta.appProperties : {};
        const parents = Array.isArray(meta.parents) ? meta.parents : [];
        if (appProps.ownerUserId === authCheck.userId && parents.includes(driveConfig.folderId)) {
          isAuthorizedOwner = true;
        }
      } catch (metaErr) {
        const metaStatus = Number((metaErr && (metaErr.code || (metaErr.response && metaErr.response.status))) || 0);
        if (metaStatus === 404) {
          return {
            status: 200,
            body: { success: true, fileId, alreadyDeleted: true }
          };
        }
        throw metaErr;
      }
    }

    if (!isAuthorizedOwner) {
      return {
        status: 403,
        body: { success: false, code: "FORBIDDEN", message: "You do not have permission to delete this file." }
      };
    }

    await drive.files.delete({
      fileId,
      supportsAllDrives: true
    });

    return {
      status: 200,
      body: { success: true, fileId, deleted: true }
    };
  } catch (err) {
    const statusCode = Number(err && err.response && err.response.status) || Number(err && err.status) || Number(err && err.code) || 0;
    if (statusCode === 404) {
      return {
        status: 200,
        body: { success: true, fileId, alreadyDeleted: true }
      };
    }
    const mapped = extractGoogleDriveErrorInfo(err, "delete", driveConfig.mode);
    let message = mapped.message;
    let safeLogDetail = sanitizeSafeErrorDetail(err && err.message);
    if (mapped.code === "INVALID_PRIVATE_KEY") {
      const hint = describePrivateKeyIssue(env.GOOGLE_PRIVATE_KEY);
      if (hint) {
        message = `GOOGLE_PRIVATE_KEY format is invalid (${hint}). Copy the exact private_key value (with BEGIN/END lines) from your Service Account JSON.`;
        safeLogDetail = hint;
      }
    }
    logger.error("[DriveDelete] Service account delete failed:", mapped.code, mapped.status, safeLogDetail);
    return {
      status: mapped.status,
      body: {
        success: false,
        code: mapped.code,
        message
      }
    };
  }
}

module.exports = {
  DRIVE_FILE_ID_RE,
  MAX_UPLOAD_BYTES,
  extractDriveFileIdFromUrl,
  parseDriveFolderId,
  normalizePrivateKey,
  describePrivateKeyIssue,
  getDriveConfig,
  resolveFirebaseProjectId,
  extractGoogleDriveErrorInfo,
  detectImageMimeFromMagicBytes,
  buildDirectImageUrl,
  collectOwnedAvatarIdsFromFields,
  isSameOriginAllowed,
  parseMultipartUpload,
  handleUploadRequest,
  handleDeleteRequest
};
