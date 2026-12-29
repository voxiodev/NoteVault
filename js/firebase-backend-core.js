/**
 * NoteVault Firestore Backend Core (Modular, Testable, Zero Google Sheets)
 * -------------------------------------------------------------------------
 * Stores ALL user accounts, sessions, OTP verification records, notes,
 * reminders/OneSignal subscription IDs, and shares in Firebase Firestore.
 * Uses Google Apps Script ONLY for:
 *   1) action === "sendOTP"
 *   2) action === "uploadPhoto"
 */

export const TRASH_RETENTION_DAYS = 7;
export const OTP_EXPIRY_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const MAX_OTP_ATTEMPTS = 5;
export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const VALID_COLORS = new Set([
  "white",
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "sky",
  "blue",
  "indigo",
  "purple",
  "violet",
  "lavender",
  "mint",
  "pink"
]);
const VALID_BACKGROUNDS = new Set([
  "none",
  "sunset_arch",
  "beach",
  "groceries",
  "notes_pencil",
  "forest",
  "aurora_gradient",
  "custom_gradient",
  "food",
  "music",
  "recipes",
  "notes",
  "places",
  "travel",
  "video",
  "celebration"
]);

function getWebCrypto() {
  if (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  throw new Error("WebCrypto API is not available in this environment.");
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomHex(byteLength = 16) {
  const buf = new Uint8Array(byteLength);
  getWebCrypto().getRandomValues(buf);
  return bytesToHex(buf);
}

function generateNumericOtp() {
  const buf = new Uint32Array(1);
  getWebCrypto().getRandomValues(buf);
  return String((buf[0] % 900000) + 100000);
}

function generateToken(prefix = "tok") {
  return `${prefix}_${randomHex(18)}`;
}

function generateShareToken() {
  return randomHex(18);
}

function constantTimeEquals(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  const len = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < len; i++) {
    const ca = i < strA.length ? strA.charCodeAt(i) : 0;
    const cb = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

async function sha256Raw(inputBytes) {
  const digest = await getWebCrypto().subtle.digest("SHA-256", inputBytes);
  return new Uint8Array(digest);
}

async function sha256Hex(input) {
  const enc = new TextEncoder();
  const digest = await sha256Raw(enc.encode(String(input || "")));
  return bytesToHex(digest);
}

function normalizeExpectedDigestHex(rawExpected) {
  const str = String(rawExpected || "").trim();
  if (/^[0-9a-f]{64}$/i.test(str)) {
    return str.toLowerCase();
  }
  if (/^[A-Za-z0-9+/]{43}=?$/.test(str) && typeof atob === "function") {
    try {
      const bin = atob(str);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytesToHex(bytes);
    } catch (_e) {}
  }
  return str.toLowerCase();
}

function toNonNegativeInt(val) {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

async function derivePbkdf2Hex(password, salt, iterations) {
  const enc = new TextEncoder();
  const keyMaterial = await getWebCrypto().subtle.importKey(
    "raw",
    enc.encode(String(password || "")),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await getWebCrypto().subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: enc.encode(String(salt || "")),
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function checkIteratedHexChain(initialInput, nextStepFn, rounds, expectedHex) {
  let h = await sha256Hex(initialInput);
  if (rounds === 1 && constantTimeEquals(h, expectedHex)) return true;
  for (let i = 1; i < rounds; i++) {
    h = await sha256Hex(nextStepFn(h));
  }
  if (constantTimeEquals(h, expectedHex)) return true;
  h = await sha256Hex(nextStepFn(h));
  return constantTimeEquals(h, expectedHex);
}

async function checkIteratedBytesChain(initialInput, rounds, expectedHex) {
  const enc = new TextEncoder();
  let bytes = await sha256Raw(enc.encode(initialInput));
  if (rounds === 1 && constantTimeEquals(bytesToHex(bytes), expectedHex)) return true;
  for (let i = 1; i < rounds; i++) {
    bytes = await sha256Raw(bytes);
  }
  if (constantTimeEquals(bytesToHex(bytes), expectedHex)) return true;
  bytes = await sha256Raw(bytes);
  return constantTimeEquals(bytesToHex(bytes), expectedHex);
}

async function verifyLegacyV2Rounds(raw, rounds, salt, expectedRaw) {
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 10000 || !salt || !expectedRaw) {
    return false;
  }
  const expectedHex = normalizeExpectedDigestHex(expectedRaw);

  // 1. Check PBKDF2-SHA256 with `rounds` iterations first (fast native check)
  try {
    const pbkdf2Actual = await derivePbkdf2Hex(raw, salt, rounds);
    if (constantTimeEquals(pbkdf2Actual, expectedHex)) return true;
  } catch (_e) {}

  // 2. Check standard Google Apps Script iterated SHA-256 chains in parallel
  const checks = await Promise.all([
    checkIteratedBytesChain(`${salt}:${raw}`, rounds, expectedHex),
    checkIteratedBytesChain(`${raw}:${salt}`, rounds, expectedHex),
    checkIteratedBytesChain(`${salt}${raw}`, rounds, expectedHex),
    checkIteratedHexChain(`${salt}:${raw}`, (h) => `${salt}:${h}`, rounds, expectedHex),
    checkIteratedHexChain(`${salt}:${raw}`, (h) => h, rounds, expectedHex),
    checkIteratedHexChain(`${salt}:${raw}`, (h) => `${h}:${salt}`, rounds, expectedHex),
    checkIteratedHexChain(`${salt}:${raw}`, (h) => `${h}:${raw}`, rounds, expectedHex),
    checkIteratedHexChain(`${salt}:${raw}`, (h) => `${salt}:${h}:${raw}`, rounds, expectedHex),
    checkIteratedHexChain(`${salt}:${raw}`, (h) => `${h}:${salt}:${raw}`, rounds, expectedHex),
    checkIteratedHexChain(`${raw}:${salt}`, (h) => `${h}:${salt}`, rounds, expectedHex),
    checkIteratedHexChain(`${raw}:${salt}`, (h) => `${salt}:${h}`, rounds, expectedHex),
    checkIteratedHexChain(`${salt}${raw}`, (h) => `${salt}${h}`, rounds, expectedHex),
    checkIteratedHexChain(`${salt}${raw}`, (h) => h, rounds, expectedHex)
  ]);
  return checks.some(Boolean);
}

export async function hashPassword(password) {
  const raw = String(password || "");
  const salt = randomHex(16);
  const hex = await derivePbkdf2Hex(raw, salt, 100000);
  return `v3$${salt}$${hex}`;
}

export async function verifyPassword(password, storedHash) {
  const raw = String(password || "");
  const stored = String(storedHash || "").trim();
  if (!stored) return { valid: false, needsUpgrade: false };
  if (stored.startsWith("google_oauth_only$")) {
    return { valid: false, needsUpgrade: false, googleOnly: true };
  }

  if (stored.startsWith("v3$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return { valid: false, needsUpgrade: false };
    const [, salt, expected] = parts;
    const actual = await derivePbkdf2Hex(raw, salt, 100000);
    return { valid: constantTimeEquals(actual, String(expected || "").trim().toLowerCase()), needsUpgrade: false };
  }

  if (stored.startsWith("v2$")) {
    const parts = stored.split("$");
    if (parts.length === 3) {
      const [, salt, expected] = parts;
      const actual = await sha256Hex(`${salt}:${raw}`);
      const valid = constantTimeEquals(actual, normalizeExpectedDigestHex(expected));
      return { valid, needsUpgrade: valid };
    }
    if (parts.length === 4) {
      const [, roundsRaw, salt, expected] = parts;
      const rounds = Number(roundsRaw);
      const valid = await verifyLegacyV2Rounds(raw, rounds, salt, expected);
      return { valid, needsUpgrade: valid };
    }
    return { valid: false, needsUpgrade: false };
  }

  const legacyHex = await sha256Hex(raw);
  const valid = constantTimeEquals(legacyHex, normalizeExpectedDigestHex(stored));
  return { valid, needsUpgrade: valid };
}

export async function hashOtp(otp, scope) {
  const salt = randomHex(12);
  const digest = await sha256Hex(`${salt}:${scope}:${String(otp || "").trim()}`);
  return `otp$${salt}$${digest}`;
}

export async function verifyOtpHash(otp, scope, storedHash) {
  const parts = String(storedHash || "").split("$");
  if (parts.length !== 3 || parts[0] !== "otp") return false;
  const [, salt, expected] = parts;
  const actual = await sha256Hex(`${salt}:${scope}:${String(otp || "").trim()}`);
  return constantTimeEquals(actual, expected);
}

export function formatIST(inputDate) {
  const d = inputDate instanceof Date ? inputDate : new Date(inputDate || Date.now());
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, "0");
  const day = pad(ist.getUTCDate());
  const month = pad(ist.getUTCMonth() + 1);
  const year = ist.getUTCFullYear();
  let hours = ist.getUTCHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${day}-${month}-${year} ${pad(hours)}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())} ${ampm}`;
}

export function parseTimestampToMs(raw) {
  if (!raw && raw !== 0) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const str = String(raw).trim();
  if (!str) return null;

  const dmyMatch = str.match(
    /^(\d{2})-(\d{2})-(\d{4})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?$/i
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    let hour = Number(dmyMatch[4] || 0);
    const minute = Number(dmyMatch[5] || 0);
    const second = Number(dmyMatch[6] || 0);
    const meridiem = (dmyMatch[7] || "").toUpperCase();
    if (meridiem === "PM" && hour < 12) hour += 12;
    if (meridiem === "AM" && hour === 12) hour = 0;
    return Date.UTC(year, month - 1, day, hour, minute, second) - IST_OFFSET_MS;
  }

  const naiveIsoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (naiveIsoMatch) {
    return (
      Date.UTC(
        Number(naiveIsoMatch[1]),
        Number(naiveIsoMatch[2]) - 1,
        Number(naiveIsoMatch[3]),
        Number(naiveIsoMatch[4]),
        Number(naiveIsoMatch[5]),
        Number(naiveIsoMatch[6] || 0)
      ) - IST_OFFSET_MS
    );
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
}

export function normalizeReminderAt(value) {
  const str = String(value || "").trim();
  if (!str) return "";
  const ms = parseTimestampToMs(str);
  if (ms === null || !Number.isFinite(ms)) return "";
  return new Date(ms).toISOString();
}

function sanitizeEmail(raw) {
  return String(raw || "").trim().toLowerCase().slice(0, 160);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function sanitizeUsername(raw) {
  return String(raw || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 30);
}

function deriveDefaultUsername(fullName, email) {
  const baseFromEmail = sanitizeUsername(String(email || "").split("@")[0] || "");
  if (baseFromEmail.length >= 3) return baseFromEmail.slice(0, 24);
  const baseFromName = sanitizeUsername(String(fullName || "").replace(/\s+/g, "_"));
  if (baseFromName.length >= 3) return baseFromName.slice(0, 24);
  return "user_" + randomHex(3);
}

function sanitizeSafeHttpsUrl(raw) {
  const clean = String(raw || "").trim();
  if (!clean) return "";
  if (/^https:\/\/[^\s]+$/i.test(clean) && clean.length <= 512) return clean;
  return "";
}

function clampString(raw, maxLen) {
  return String(raw === undefined || raw === null ? "" : raw).slice(0, maxLen);
}

function classifyBackendError(err) {
  const rawMessage = err && err.message ? String(err.message) : String(err || "");
  let extractedError = rawMessage;
  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed && parsed.error) {
      extractedError = String(parsed.error);
    }
  } catch (_e) {}

  const codeStr = err && err.code ? String(err.code).toLowerCase() : "";
  const combined = `${codeStr} ${extractedError} ${rawMessage}`.toLowerCase();

  if (
    combined.includes("permission-denied") ||
    combined.includes("permission_denied") ||
    combined.includes("missing or insufficient permissions")
  ) {
    return {
      success: false,
      code: "FIRESTORE_PERMISSION_DENIED",
      message:
        "Firestore permission denied. Open Firebase Console -> Firestore Database -> Rules for project notevault-250e4 and publish firestore.rules."
    };
  }

  if (
    combined.includes("unavailable") ||
    combined.includes("offline") ||
    combined.includes("failed to fetch") ||
    combined.includes("network") ||
    combined.includes("timed out")
  ) {
    return {
      success: false,
      code: "BACKEND_UNAVAILABLE",
      message: "Unable to reach Firebase Firestore right now. Check your internet connection and try again."
    };
  }

  return {
    success: false,
    code: "BACKEND_ERROR",
    message: "Unable to complete request with Firestore right now. Please try again."
  };
}

export function mapGoogleAuthErrorMessage(err) {
  const code = String((err && err.code) || "").trim().toLowerCase();
  if (code === "auth/popup-closed-by-user") {
    return "Google sign-in popup was closed before finishing. Please try again.";
  }
  if (code === "auth/cancelled-popup-request") {
    return "Google sign-in was cancelled. Please try again.";
  }
  if (code === "auth/popup-blocked") {
    return "Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.";
  }
  if (code === "auth/unauthorized-domain") {
    return "This website domain is not authorized in Firebase Authentication. Add it under Authentication -> Settings -> Authorized domains.";
  }
  if (code === "auth/operation-not-allowed") {
    return "Google Sign-In is not enabled in Firebase Authentication yet. Enable Google under Sign-in method in Firebase Console.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error during Google Sign-In. Please check your internet connection and try again.";
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "An account already exists with this email using a different sign-in method.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many sign-in attempts. Please wait a moment and try again.";
  }
  const msg = err && err.message ? String(err.message).trim() : "";
  if (msg && !/firebase:/i.test(msg) && msg.length <= 160) return msg;
  return "Google Sign-In failed. Please try again.";
}

function cleanLegacyString(raw) {
  if (raw === undefined || raw === null) return "";
  const str = String(raw).trim();
  if (!str || str.toUpperCase() === "N/A") return "";
  return str;
}

function normalizeColor(raw) {
  const c = cleanLegacyString(raw).toLowerCase();
  return VALID_COLORS.has(c) ? c : "white";
}

function normalizeBackground(raw) {
  const b = cleanLegacyString(raw);
  if (!b) return "none";
  const lower = b.toLowerCase();
  if (VALID_BACKGROUNDS.has(lower)) return lower;
  if (/^grad:#[0-9a-f]{3,8}:#[0-9a-f]{3,8}:\d{1,3}$/i.test(b)) return b;
  return "none";
}

function normalizeStatus(raw) {
  const s = cleanLegacyString(raw).toLowerCase();
  if (s === "archived") return "Archived";
  if (s === "trashed" || s === "trash") return "Trashed";
  return "Active";
}

function parseBool(val) {
  if (val === true || val === 1) return true;
  const s = String(val || "").trim().toLowerCase();
  return s === "true" || s === "1" || s === "yes";
}

function getSubscriptionIdFromPayload(payload) {
  if (!payload || typeof payload !== "object") return "";
  const candidates = [
    payload.subscriptionId,
    payload.latestDeviceId,
    payload.latestDeviceID,
    payload.last_device_id
  ];
  for (let i = 0; i < candidates.length; i++) {
    const val = cleanLegacyString(candidates[i]);
    if (val) return val.slice(0, 180);
  }
  return "";
}

function buildShareNoteSnapshot(sourceNote, fallbackUpdatedAt) {
  const src = sourceNote && typeof sourceNote === "object" ? sourceNote : {};
  // Privacy rule: NEVER include Category / labels in shared note payloads
  return {
    Title: clampString(
      String(src.Title !== undefined ? src.Title : src.title || "Untitled Note").trim() || "Untitled Note",
      500
    ),
    Content: clampString(src.Content !== undefined ? src.Content : src.content || "", 100000),
    Color: normalizeColor(src.Color !== undefined ? src.Color : src.color),
    Updated_At: String(
      cleanLegacyString(src.Updated_At !== undefined ? src.Updated_At : src.updatedAt) ||
        fallbackUpdatedAt ||
        formatIST(new Date())
    )
  };
}

function encodeDocKey(str) {
  return encodeURIComponent(String(str || "").trim().toLowerCase()).replace(/%/g, "_");
}

function extractDriveFileId(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const lh3 = raw.match(/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,120})/i);
  if (lh3 && lh3[1]) return lh3[1];
  const drive = raw.match(/\/d\/([A-Za-z0-9_-]{10,120})/i);
  if (drive && drive[1]) return drive[1];
  const queryId = raw.match(/[?&]id=([A-Za-z0-9_-]{10,120})/i);
  if (queryId && queryId[1]) return queryId[1];
  if (/^[A-Za-z0-9_-]{10,120}$/.test(raw)) return raw;
  return "";
}

function appendAttachmentToken(existingSerialized, newRecord) {
  const parts = String(existingSerialized || "")
    .split("||")
    .map((s) => s.trim())
    .filter(Boolean);
  const recordStr = [
    newRecord.kind || "image",
    newRecord.fileId,
    String(newRecord.mimeType || "image/jpeg").replace(/\|\||::/g, ""),
    String(newRecord.name || "photo.jpg").replace(/\|\||::/g, "_")
  ].join("::");
  const filtered = parts.filter((entry) => {
    const segs = entry.split("::");
    return segs[1] !== newRecord.fileId;
  });
  filtered.push(recordStr);
  return filtered.join("||");
}

function removeAttachmentToken(existingSerialized, fileIdToRemove) {
  const cleanId = extractDriveFileId(fileIdToRemove);
  const parts = String(existingSerialized || "")
    .split("||")
    .map((s) => s.trim())
    .filter(Boolean);
  const kept = parts.filter((entry) => {
    const segs = entry.split("::");
    return segs[1] !== cleanId && segs[1] !== fileIdToRemove;
  });
  return {
    serialized: kept.join("||"),
    attachments: kept
      .map((entry) => {
        const [kind, fileId, mimeType, name] = entry.split("::");
        if (!fileId) return null;
        return {
          id: `${kind === "audio" ? "aud_" : "att_"}${fileId}`,
          fileId,
          driveFileId: fileId,
          kind: kind || "image",
          mimeType: mimeType || "image/jpeg",
          name: name || "photo.jpg",
          url: `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}`
        };
      })
      .filter(Boolean)
  };
}

export function normalizeUserData(docId, data) {
  const u = data && typeof data === "object" ? data : {};
  const userId = cleanLegacyString(u.userId || u.userID || docId);
  const fullName = clampString(cleanLegacyString(u.fullName || u.name) || "User", 120);
  const email = sanitizeEmail(u.email);
  const username = sanitizeUsername(u.username);
  const avatarUrl = sanitizeSafeHttpsUrl(cleanLegacyString(u.avatarUrl || u.avatarURL));
  const latestDeviceId = cleanLegacyString(u.latestDeviceId || u.latestDeviceID);
  const theme = String(u.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";
  return {
    ...u,
    userId,
    fullName,
    email,
    username,
    avatarUrl,
    latestDeviceId,
    theme,
    failedLoginCount: toNonNegativeInt(u.failedLoginCount),
    loginLockedUntilMs: toNonNegativeInt(u.loginLockedUntilMs)
  };
}

export function normalizeNoteData(docId, data) {
  const n = data && typeof data === "object" ? data : {};
  const noteId = cleanLegacyString(n.Note_ID || n.noteID || n.noteId || docId);
  const userId = cleanLegacyString(n.User_ID || n.userID || n.userId);
  const rawTitle = n.Title !== undefined ? n.Title : n.title;
  const rawCategory = n.Category !== undefined ? n.Category : n.category;
  const rawContent = n.Content !== undefined ? n.Content : n.content;
  const rawColor = n.Color !== undefined ? n.Color : n.color;
  const rawBackground = n.Background !== undefined ? n.Background : n.background;
  const rawStatus = n.Status !== undefined ? n.Status : n.status;
  const rawPinned = n.Pinned !== undefined ? n.Pinned : n.pinned;
  const rawSortOrder = n.Sort_Order !== undefined ? n.Sort_Order : n.sortOrder;
  const rawCreatedAt =
    n.Created_At !== undefined ? n.Created_At : n.dateTime !== undefined ? n.dateTime : n.createdAt;
  const rawUpdatedAt = n.Updated_At !== undefined ? n.Updated_At : n.updatedAt;
  const rawTrashedAt = n.Trashed_At !== undefined ? n.Trashed_At : n.trashedAt;
  const rawReminderAt = n.Reminder_At !== undefined ? n.Reminder_At : n.reminderAt;
  const rawSubId =
    n.Subscription_ID !== undefined
      ? n.Subscription_ID
      : n.subscriptionID !== undefined
        ? n.subscriptionID
        : n.subscriptionId;
  const rawReminderSent = n.Reminder_Sent !== undefined ? n.Reminder_Sent : n.reminderSent;
  const rawReminderError = n.Reminder_Error !== undefined ? n.Reminder_Error : n.reminderError;
  const rawAttachments = n.Attachments !== undefined ? n.Attachments : n.attachments;

  const reminderAt = cleanLegacyString(rawReminderAt);
  const reminderSentClean = cleanLegacyString(rawReminderSent);
  const parsedOrder = Number(rawSortOrder);

  return {
    Note_ID: clampString(noteId, 128),
    User_ID: clampString(userId, 128),
    Title: clampString(rawTitle !== undefined && rawTitle !== null ? String(rawTitle) : "", 500),
    Category: clampString(cleanLegacyString(rawCategory) || "General", 300),
    Content: clampString(rawContent !== undefined && rawContent !== null ? String(rawContent) : "", 100000),
    Color: normalizeColor(rawColor),
    Background: normalizeBackground(rawBackground),
    Status: normalizeStatus(rawStatus),
    Pinned: parseBool(rawPinned),
    Sort_Order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
    Created_At: cleanLegacyString(rawCreatedAt),
    Updated_At: cleanLegacyString(rawUpdatedAt),
    Trashed_At: cleanLegacyString(rawTrashedAt),
    Reminder_At: reminderAt,
    Subscription_ID: cleanLegacyString(rawSubId),
    Reminder_Sent: reminderSentClean || (reminderAt ? "No" : ""),
    Reminder_Error: cleanLegacyString(rawReminderError),
    Attachments: clampString(cleanLegacyString(rawAttachments), 20000)
  };
}

export function normalizeFolderData(docId, data) {
  const f = data && typeof data === "object" ? data : {};
  const parsedOrder = Number(f.Sort_Order !== undefined ? f.Sort_Order : f.sortOrder);
  return {
    Folder_ID: cleanLegacyString(f.Folder_ID || f.folderID || f.folderId || docId),
    User_ID: cleanLegacyString(f.User_ID || f.userID || f.userId),
    Name: cleanLegacyString(f.Name !== undefined ? f.Name : f.name) || "Untitled Folder",
    Color: normalizeColor(f.Color !== undefined ? f.Color : f.color),
    Sort_Order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
    Created_At: cleanLegacyString(f.Created_At || f.createdAt || f.dateTime),
    Updated_At: cleanLegacyString(f.Updated_At || f.updatedAt)
  };
}

function needsNoteSchemaMigration(docId, rawData) {
  const n = rawData && typeof rawData === "object" ? rawData : {};
  if (!cleanLegacyString(n.User_ID)) return true;
  if (cleanLegacyString(n.Note_ID) !== String(docId || "")) return true;
  const st = n.Status;
  if (st !== "Active" && st !== "Archived" && st !== "Trashed") return true;
  return false;
}

function serializeNoteResponse(docId, data) {
  return normalizeNoteData(docId, data);
}

export function createFirestoreBackend({ firestoreOps, callGas, nowFn = () => Date.now() }) {
  if (!firestoreOps) throw new Error("firestoreOps adapter is required.");
  if (typeof callGas !== "function") throw new Error("callGas transport function is required.");

  async function queryUserNotes(userId) {
    const uid = String(userId || "").trim();
    if (!uid) return [];
    const results = await Promise.all([
      firestoreOps.queryWhereEq("notes", "User_ID", uid).catch(() => []),
      firestoreOps.queryWhereEq("notes", "userID", uid).catch(() => [])
    ]);
    const byId = new Map();
    for (const list of results) {
      for (const item of Array.isArray(list) ? list : []) {
        if (item && item.id && !byId.has(item.id)) {
          byId.set(item.id, {
            id: item.id,
            raw: item.data || {},
            data: normalizeNoteData(item.id, item.data)
          });
        }
      }
    }
    return Array.from(byId.values());
  }

  async function queryUserFolders(userId) {
    const uid = String(userId || "").trim();
    if (!uid) return [];
    const results = await Promise.all([
      firestoreOps.queryWhereEq("folders", "User_ID", uid).catch(() => []),
      firestoreOps.queryWhereEq("folders", "userID", uid).catch(() => [])
    ]);
    const byId = new Map();
    for (const list of results) {
      for (const item of Array.isArray(list) ? list : []) {
        if (item && item.id && !byId.has(item.id)) {
          byId.set(item.id, normalizeFolderData(item.id, item.data));
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) => Number(a.Sort_Order || 0) - Number(b.Sort_Order || 0));
  }

  const migratedNoteIds = new Set();
  const activeMigrationPromises = new Set();

  function trackMigrationPromise(promise) {
    activeMigrationPromises.add(promise);
    promise.finally(() => activeMigrationPromises.delete(promise));
    return promise;
  }

  async function migrateLegacyNotesInBackground(noteEntries) {
    const pending = noteEntries.filter(
      (entry) =>
        entry &&
        entry.id &&
        !migratedNoteIds.has(entry.id) &&
        needsNoteSchemaMigration(entry.id, entry.raw)
    );
    if (pending.length === 0) return;
    const BATCH_SIZE = 10;
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      const batch = pending.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (entry) => {
          const norm = entry.data;
          if (!norm.Note_ID || !norm.User_ID) return;
          migratedNoteIds.add(entry.id);
          try {
            await firestoreOps.updateDocById("notes", entry.id, {
              Note_ID: norm.Note_ID,
              User_ID: norm.User_ID,
              Title: norm.Title,
              Category: norm.Category,
              Content: norm.Content,
              Color: norm.Color,
              Background: norm.Background,
              Status: norm.Status,
              Pinned: norm.Pinned,
              Sort_Order: norm.Sort_Order,
              Created_At: norm.Created_At,
              Updated_At: norm.Updated_At,
              Trashed_At: norm.Trashed_At,
              Reminder_At: norm.Reminder_At,
              Subscription_ID: norm.Subscription_ID,
              Reminder_Sent: norm.Reminder_Sent,
              Reminder_Error: norm.Reminder_Error,
              Attachments: norm.Attachments
            });
          } catch (_e) {
            migratedNoteIds.delete(entry.id);
          }
        })
      );
    }
  }

  async function upsertMergeDoc(colName, docId, data) {
    if (typeof firestoreOps.mergeDocById === "function") {
      await firestoreOps.mergeDocById(colName, docId, data);
      return;
    }
    const existing = await firestoreOps.getDocById(colName, docId);
    if (existing && existing.data) {
      await firestoreOps.updateDocById(colName, docId, data);
    } else {
      await firestoreOps.setDocById(colName, docId, data);
    }
  }

  async function findUserByIdentifier(identifier) {
    const clean = String(identifier || "").trim().toLowerCase();
    if (!clean) return null;
    if (clean.includes("@")) {
      const byEmail = await firestoreOps.queryWhereEq("users", "email", clean);
      if (byEmail.length > 0) return byEmail[0];
    }
    const cleanUser = sanitizeUsername(clean);
    if (cleanUser) {
      const byUsername = await firestoreOps.queryWhereEq("users", "username", cleanUser);
      if (byUsername.length > 0) return byUsername[0];
    }
    return null;
  }

  async function generateUniqueUsername(desiredRaw, fullName, email, excludeUserId) {
    const base = sanitizeUsername(desiredRaw) || deriveDefaultUsername(fullName, email);
    let candidate = base.length >= 3 ? base : `user_${randomHex(2)}`;
    for (let attempt = 0; attempt < 8; attempt++) {
      const matches = await firestoreOps.queryWhereEq("users", "username", candidate);
      const conflict = matches.find((m) => m.id !== excludeUserId);
      if (!conflict) return candidate;
      candidate = `${base.slice(0, 22)}_${randomHex(2)}`;
    }
    return `user_${randomHex(4)}`;
  }

  async function requireValidSession(userId, sessionToken) {
    const uid = String(userId || "").trim();
    const tok = String(sessionToken || "").trim();
    if (!uid || !tok) {
      return { ok: false, response: { success: false, code: "UNAUTHORIZED", message: "Unauthorized session." } };
    }
    const userDoc = await firestoreOps.getDocById("users", uid);
    if (!userDoc || !userDoc.data) {
      return { ok: false, response: { success: false, code: "UNAUTHORIZED", message: "Unauthorized session." } };
    }
    const activeToken = String(userDoc.data.sessionToken || "").trim();
    if (!activeToken || !constantTimeEquals(activeToken, tok)) {
      return {
        ok: false,
        response: {
          success: false,
          code: "SESSION_REPLACED",
          message: "Unauthorized: Your account was signed in on another device."
        }
      };
    }
    return {
      ok: true,
      userDoc: {
        id: userDoc.id,
        data: normalizeUserData(userDoc.id, userDoc.data)
      }
    };
  }

  async function syncOwnerNameInShares(ownerId, fullName, ownerEmail) {
    const ownedShares = await firestoreOps.queryWhereEq("shares", "ownerId", ownerId);
    for (const s of ownedShares) {
      const patch = {};
      if (fullName !== undefined) patch.ownerName = fullName;
      if (ownerEmail !== undefined) patch.ownerEmail = ownerEmail;
      if (Object.keys(patch).length > 0) {
        await firestoreOps.updateDocById("shares", s.id, patch);
      }
    }
  }

  async function purgeExpiredTrashNotes(userId, options = {}) {
    const userNotes = await queryUserNotes(userId);
    const now = nowFn();
    const retentionMs = TRASH_RETENTION_DAYS * DAY_MS;
    let purgedCount = 0;
    const activeNotes = [];
    const survivingEntries = [];

    for (const docItem of userNotes) {
      const n = docItem.data;
      if (n.Status === "Trashed" && n.Trashed_At) {
        const trashedMs = parseTimestampToMs(n.Trashed_At);
        if (trashedMs !== null && now - trashedMs >= retentionMs) {
          await firestoreOps.deleteDocById("notes", docItem.id);
          const shareId = `${userId}__${docItem.id}`;
          await firestoreOps.deleteDocById("shares", shareId).catch(() => {});
          purgedCount += 1;
          continue;
        }
      }
      activeNotes.push(n);
      survivingEntries.push(docItem);
    }

    if (options.migrateLegacy) {
      trackMigrationPromise(migrateLegacyNotesInBackground(survivingEntries));
    }

    activeNotes.sort((a, b) => Number(a.Sort_Order || 0) - Number(b.Sort_Order || 0));
    return { notes: activeNotes, purgedCount };
  }

  async function ensureShareSyncedNoteSnapshot(ownerId, noteId, noteData) {
    const shareId = `${ownerId}__${noteId}`;
    const existingShare = await firestoreOps.getDocById("shares", shareId);
    if (!existingShare || !existingShare.data) return;
    await firestoreOps.updateDocById("shares", shareId, {
      note: buildShareNoteSnapshot(noteData),
      updatedAt: formatIST(new Date(nowFn()))
    });
  }

  function formatShareResponse(shareId, s, extra = {}) {
    const data = s || {};
    const collabs = Array.isArray(data.collaborators) ? data.collaborators : [];
    return {
      shareId: shareId || data.shareId || "",
      noteId: data.noteId || "",
      ownerId: data.ownerId || "",
      ownerName: data.ownerName || "Owner",
      ownerEmail: data.ownerEmail || "",
      publicEnabled: Boolean(data.publicEnabled && data.publicToken),
      publicPermission: data.publicPermission === "edit" ? "edit" : "view",
      publicToken: data.publicEnabled ? String(data.publicToken || "") : "",
      collaborators: collabs,
      lastEditedBy: String(data.lastEditedBy || ""),
      note: buildShareNoteSnapshot(data.note),
      updatedAt: String(data.updatedAt || ""),
      ...extra
    };
  }

  async function dispatchAction(method, rawParams) {
    try {
      return await dispatchActionInner(method, rawParams);
    } catch (err) {
      return classifyBackendError(err);
    }
  }

  async function dispatchActionInner(method, rawParams) {
    const params = rawParams && typeof rawParams === "object" ? rawParams : {};
    const action = String(params.action || "").trim().toLowerCase();

    if (!action) {
      return { success: false, code: "MISSING_ACTION", message: "Missing action parameter." };
    }

    if (action === "health") {
      return { success: true, backend: "firestore", message: "NoteVault Firestore backend active." };
    }

    // -----------------------------------------------------------------------
    // 1. SIGN UP OTP FLOW
    // -----------------------------------------------------------------------
    if (action === "send_signup_otp") {
      const email = sanitizeEmail(params.email);
      const fullName = String(params.fullName || "").trim().slice(0, 120);
      const password = String(params.password || "");
      const theme = String(params.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";
      const isResend = parseBool(params.isResend);

      if (!isValidEmail(email)) {
        return { success: false, code: "INVALID_EMAIL", message: "Enter a valid email address." };
      }

      const existing = await firestoreOps.queryWhereEq("users", "email", email);
      if (existing.length > 0) {
        return {
          success: false,
          code: "EMAIL_EXISTS",
          message: "Email already registered! Please login."
        };
      }

      const otpDocId = `signup_${encodeDocKey(email)}`;
      const existingOtpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (isResend) {
        if (!existingOtpDoc || !existingOtpDoc.data || !existingOtpDoc.data.pendingPasswordHash) {
          return {
            success: false,
            code: "OTP_EXPIRED",
            message: "Signup session expired. Please re-enter your details."
          };
        }
        if (now < Number(existingOtpDoc.data.resendAvailableAtMs || 0)) {
          const waitSec = Math.ceil((Number(existingOtpDoc.data.resendAvailableAtMs) - now) / 1000);
          return {
            success: false,
            code: "RESEND_COOLDOWN",
            message: `Please wait ${waitSec}s before requesting another OTP.`
          };
        }
      } else {
        if (fullName.length < 2) {
          return { success: false, code: "INVALID_NAME", message: "Full name must be at least 2 characters." };
        }
        if (password.length < 6) {
          return { success: false, code: "INVALID_PASSWORD", message: "Password must be at least 6 characters." };
        }
      }

      const otp = generateNumericOtp();
      const otpHash = await hashOtp(otp, `signup:${email}`);
      const pendingPasswordHash = isResend
        ? existingOtpDoc.data.pendingPasswordHash
        : await hashPassword(password);
      const resolvedName = isResend ? existingOtpDoc.data.fullName || fullName : fullName;
      const expiresAtMs = now + OTP_EXPIRY_MS;
      const resendAvailableAtMs = now + OTP_RESEND_COOLDOWN_MS;

      await firestoreOps.setDocById("otp_verifications", otpDocId, {
        purpose: "signup",
        email,
        fullName: resolvedName,
        pendingPasswordHash,
        theme,
        otpHash,
        attempts: 0,
        expiresAtMs,
        resendAvailableAtMs,
        updatedAtMs: now
      });

      const mailRes = await callGas({
        action: "sendOTP",
        email,
        otp,
        purpose: "signup",
        fullName: resolvedName
      });

      if (!mailRes || mailRes.success !== true) {
        return {
          success: false,
          code: "OTP_SEND_FAILED",
          message: (mailRes && mailRes.message) || "Unable to send OTP email right now."
        };
      }

      return {
        success: true,
        message: "6-digit OTP sent! Valid for 5 minutes.",
        resendAfterSec: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
        expiresAtMs,
        expiresInSec: Math.ceil(OTP_EXPIRY_MS / 1000)
      };
    }

    if (action === "verify_signup_otp") {
      const email = sanitizeEmail(params.email);
      const otp = String(params.otp || "").replace(/\D/g, "");
      const reqTheme = String(params.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";
      const subId = getSubscriptionIdFromPayload(params);

      if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
        return { success: false, code: "OTP_INVALID", message: "Enter a valid email and 6-digit OTP." };
      }

      const existing = await firestoreOps.queryWhereEq("users", "email", email);
      if (existing.length > 0) {
        return {
          success: false,
          code: "EMAIL_EXISTS",
          message: "Email already registered! Please login."
        };
      }

      const otpDocId = `signup_${encodeDocKey(email)}`;
      const otpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (!otpDoc || !otpDoc.data || now > Number(otpDoc.data.expiresAtMs || 0)) {
        return { success: false, code: "OTP_EXPIRED", message: "OTP expired. Please request a new code." };
      }

      const attempts = Number(otpDoc.data.attempts || 0);
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
        return {
          success: false,
          code: "OTP_LOCKED",
          message: "Too many incorrect attempts. Please request a new OTP."
        };
      }

      const matched = await verifyOtpHash(otp, `signup:${email}`, otpDoc.data.otpHash);
      if (!matched) {
        const nextAttempts = attempts + 1;
        if (nextAttempts >= MAX_OTP_ATTEMPTS) {
          await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
          return {
            success: false,
            code: "OTP_LOCKED",
            message: "Too many incorrect attempts. Please request a new OTP."
          };
        }
        await firestoreOps.updateDocById("otp_verifications", otpDocId, {
          attempts: nextAttempts,
          updatedAtMs: now
        });
        return { success: false, code: "OTP_INVALID", message: "Incorrect OTP code. Please try again." };
      }

      const userId = `USR_${randomHex(8).toUpperCase()}`;
      const sessionToken = generateToken("sess");
      const fullName = clampString(String(otpDoc.data.fullName || "User").trim() || "User", 120);
      const username = await generateUniqueUsername("", fullName, email, userId);
      const createdAt = formatIST(new Date(now));
      const theme = otpDoc.data.theme === "light" ? "light" : reqTheme;

      await firestoreOps.setDocById("users", userId, {
        userId,
        fullName,
        email,
        username,
        passwordHash: otpDoc.data.pendingPasswordHash,
        sessionToken,
        theme,
        avatarUrl: "",
        latestDeviceId: subId || "",
        createdAt,
        updatedAt: createdAt,
        failedLoginCount: 0,
        loginLockedUntilMs: 0
      });

      await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});

      return {
        success: true,
        message: "Email verified! Account created successfully.",
        data: {
          userId,
          fullName,
          email,
          username,
          sessionToken,
          theme,
          avatarUrl: "",
          latestDeviceId: subId || ""
        }
      };
    }

    // -----------------------------------------------------------------------
    // 2. LOGIN / LOGOUT / SESSION CHECK
    // -----------------------------------------------------------------------
    if (action === "login") {
      const identifier = String(params.email || params.username || "").trim().toLowerCase();
      const password = String(params.password || "");
      const subId = getSubscriptionIdFromPayload(params);

      if (!identifier || !password) {
        return { success: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password." };
      }

      const userDoc = await findUserByIdentifier(identifier);
      if (!userDoc || !userDoc.data) {
        return { success: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password." };
      }

      const now = nowFn();
      const u = userDoc.data;
      const currentFailedLoginCount = toNonNegativeInt(u.failedLoginCount);
      const currentLoginLockedUntilMs = toNonNegativeInt(u.loginLockedUntilMs);
      if (currentLoginLockedUntilMs > now) {
        return {
          success: false,
          code: "RATE_LIMITED",
          message: "Too many failed attempts. Please wait 15 minutes and try again."
        };
      }

      const resolvedFullName = clampString(String(u.fullName || "User").trim() || "User", 120);
      const resolvedUsername =
        sanitizeUsername(u.username) || (await generateUniqueUsername("", resolvedFullName, u.email, userDoc.id));

      const pwCheck = await verifyPassword(password, u.passwordHash);
      if (pwCheck.googleOnly) {
        return {
          success: false,
          code: "GOOGLE_ONLY_ACCOUNT",
          message: "This account uses Google Sign-In. Click 'Continue with Google' or use Forgot Password to set a password."
        };
      }
      if (!pwCheck.valid) {
        const nextFails = currentFailedLoginCount + 1;
        const patch = {
          failedLoginCount: nextFails,
          loginLockedUntilMs: currentLoginLockedUntilMs
        };
        if (!u.userId) patch.userId = userDoc.id;
        if (!String(u.fullName || "").trim()) patch.fullName = resolvedFullName;
        if (!sanitizeUsername(u.username)) patch.username = resolvedUsername;
        if (nextFails >= MAX_LOGIN_FAILURES) {
          patch.loginLockedUntilMs = now + LOGIN_LOCK_MS;
          patch.failedLoginCount = 0;
        }
        await firestoreOps.updateDocById("users", userDoc.id, patch);
        if (nextFails >= MAX_LOGIN_FAILURES) {
          return {
            success: false,
            code: "RATE_LIMITED",
            message: "Too many failed attempts. Please wait 15 minutes and try again."
          };
        }
        return { success: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password." };
      }

      const sessionToken = generateToken("sess");
      const normUser = normalizeUserData(userDoc.id, u);
      const nextLatestDeviceId = subId || normUser.latestDeviceId;
      const patch = {
        sessionToken,
        failedLoginCount: 0,
        loginLockedUntilMs: 0,
        latestDeviceId: nextLatestDeviceId,
        avatarUrl: normUser.avatarUrl,
        updatedAt: formatIST(new Date(now))
      };
      if (!u.userId) patch.userId = userDoc.id;
      if (!String(u.fullName || "").trim()) patch.fullName = resolvedFullName;
      if (!sanitizeUsername(u.username)) patch.username = resolvedUsername;
      if (pwCheck.needsUpgrade) {
        patch.passwordHash = await hashPassword(password);
      }
      await firestoreOps.updateDocById("users", userDoc.id, patch);

      const { purgedCount } = await purgeExpiredTrashNotes(userDoc.id, { migrateLegacy: true });

      return {
        success: true,
        message: "Signed in successfully.",
        data: {
          userId: userDoc.id,
          fullName: resolvedFullName,
          email: normUser.email,
          username: resolvedUsername,
          sessionToken,
          theme: normUser.theme,
          avatarUrl: normUser.avatarUrl,
          latestDeviceId: nextLatestDeviceId,
          purgedCount
        }
      };
    }

    if (action === "google_login") {
      const email = sanitizeEmail(params.email);
      if (!isValidEmail(email)) {
        return {
          success: false,
          code: "GOOGLE_EMAIL_MISSING",
          message: "Could not retrieve your Gmail address from Google. Please try again."
        };
      }

      const rawDisplayName = clampString(String(params.fullName || params.displayName || "").trim(), 120);
      const fallbackName = String(email.split("@")[0] || "User")
        .replace(/[._-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120) || "User";
      const googleDisplayName = rawDisplayName || fallbackName;
      const googleAvatarUrl = sanitizeSafeHttpsUrl(params.avatarUrl || params.photoURL || "");
      const googleUid = clampString(String(params.googleUid || params.uid || "").trim(), 128);
      const incomingTheme = String(params.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";
      const subId = getSubscriptionIdFromPayload(params);
      const now = nowFn();
      const istNow = formatIST(new Date(now));
      const sessionToken = generateToken("sess");

      const existingMatches = await firestoreOps.queryWhereEq("users", "email", email);
      if (existingMatches.length > 0) {
        const existingDoc = existingMatches[0];
        const rawExisting = existingDoc.data || {};
        const normExisting = normalizeUserData(existingDoc.id, rawExisting);

        // Preserve existing profile name, username, passwordHash, uploaded avatar, theme, and ALL notes/data
        const existingCustomName = cleanLegacyString(rawExisting.fullName || rawExisting.name);
        const resolvedFullName = clampString(
          existingCustomName && existingCustomName.toLowerCase() !== "user"
            ? existingCustomName
            : googleDisplayName,
          120
        );
        const resolvedUsername =
          sanitizeUsername(normExisting.username) ||
          (await generateUniqueUsername("", resolvedFullName, email, existingDoc.id));
        const resolvedAvatarUrl = normExisting.avatarUrl || googleAvatarUrl;
        const resolvedLatestDeviceId = subId || normExisting.latestDeviceId;
        const existingPasswordHash = String(rawExisting.passwordHash || "").trim();
        const resolvedPasswordHash = existingPasswordHash || `google_oauth_only$${randomHex(16)}`;

        const mergePatch = {
          userId: existingDoc.id,
          fullName: resolvedFullName,
          email,
          username: resolvedUsername,
          passwordHash: resolvedPasswordHash,
          avatarUrl: resolvedAvatarUrl,
          theme: normExisting.theme,
          latestDeviceId: resolvedLatestDeviceId,
          sessionToken,
          googleLinked: true,
          failedLoginCount: 0,
          loginLockedUntilMs: 0,
          updatedAt: istNow
        };
        if (googleUid) mergePatch.googleUid = googleUid;
        if (!cleanLegacyString(rawExisting.authProvider)) {
          mergePatch.authProvider = existingPasswordHash && !existingPasswordHash.startsWith("google_oauth_only$")
            ? "password+google"
            : "google";
        }

        await upsertMergeDoc("users", existingDoc.id, mergePatch);
        const { purgedCount } = await purgeExpiredTrashNotes(existingDoc.id, { migrateLegacy: true });

        return {
          success: true,
          message: "Signed in with Google!",
          data: {
            userId: existingDoc.id,
            fullName: resolvedFullName,
            email,
            username: resolvedUsername,
            sessionToken,
            theme: normExisting.theme,
            avatarUrl: resolvedAvatarUrl,
            latestDeviceId: resolvedLatestDeviceId,
            googleLinked: true,
            isNewUser: false,
            purgedCount
          }
        };
      }

      // Brand new Gmail -> create a new user profile in Firestore with { merge: true }
      const userId = `USR_${randomHex(8).toUpperCase()}`;
      const username = await generateUniqueUsername("", googleDisplayName, email, userId);
      const newUserDoc = {
        userId,
        fullName: googleDisplayName,
        email,
        username,
        passwordHash: `google_oauth_only$${randomHex(16)}`,
        avatarUrl: googleAvatarUrl,
        theme: incomingTheme,
        latestDeviceId: subId,
        sessionToken,
        authProvider: "google",
        googleLinked: true,
        failedLoginCount: 0,
        loginLockedUntilMs: 0,
        createdAt: istNow,
        updatedAt: istNow
      };
      if (googleUid) newUserDoc.googleUid = googleUid;

      await upsertMergeDoc("users", userId, newUserDoc);

      return {
        success: true,
        message: "Account created with Google!",
        data: {
          userId,
          fullName: googleDisplayName,
          email,
          username,
          sessionToken,
          theme: incomingTheme,
          avatarUrl: googleAvatarUrl,
          latestDeviceId: subId,
          googleLinked: true,
          isNewUser: true,
          purgedCount: 0
        }
      };
    }

    if (action === "check_session") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const u = check.userDoc.data;
      return {
        success: true,
        data: {
          valid: true,
          userId: check.userDoc.id,
          fullName: String(u.fullName || "User"),
          email: String(u.email || ""),
          username: String(u.username || ""),
          avatarUrl: sanitizeSafeHttpsUrl(u.avatarUrl),
          theme: u.theme === "light" ? "light" : "dark",
          latestDeviceId: String(u.latestDeviceId || "")
        }
      };
    }

    if (action === "logout") {
      const uid = String(params.userId || "").trim();
      const tok = String(params.sessionToken || "").trim();
      if (uid && tok) {
        const userDoc = await firestoreOps.getDocById("users", uid);
        if (userDoc && userDoc.data && constantTimeEquals(userDoc.data.sessionToken, tok)) {
          await firestoreOps.updateDocById("users", uid, { sessionToken: "" });
        }
      }
      return { success: true, message: "Signed out." };
    }

    // -----------------------------------------------------------------------
    // 3. FORGOT PASSWORD OTP FLOW
    // -----------------------------------------------------------------------
    if (action === "send_otp") {
      const email = sanitizeEmail(params.email);
      if (!isValidEmail(email)) {
        return { success: false, code: "INVALID_EMAIL", message: "Please enter a valid email address." };
      }

      const matches = await firestoreOps.queryWhereEq("users", "email", email);
      if (matches.length === 0) {
        return { success: false, code: "USER_NOT_FOUND", message: "Email account not found." };
      }
      const userDoc = matches[0];
      const otpDocId = `forgot_${encodeDocKey(email)}`;
      const existingOtpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (existingOtpDoc && existingOtpDoc.data && now < Number(existingOtpDoc.data.resendAvailableAtMs || 0)) {
        const waitSec = Math.ceil((Number(existingOtpDoc.data.resendAvailableAtMs) - now) / 1000);
        return {
          success: false,
          code: "RESEND_COOLDOWN",
          message: `Please wait ${waitSec}s before requesting another OTP.`
        };
      }

      const otp = generateNumericOtp();
      const otpHash = await hashOtp(otp, `forgot:${email}`);
      const expiresAtMs = now + OTP_EXPIRY_MS;
      const resendAvailableAtMs = now + OTP_RESEND_COOLDOWN_MS;

      await firestoreOps.setDocById("otp_verifications", otpDocId, {
        purpose: "forgot_password",
        email,
        userId: userDoc.id,
        otpHash,
        attempts: 0,
        expiresAtMs,
        resendAvailableAtMs,
        resetToken: "",
        resetExpiresAtMs: 0,
        updatedAtMs: now
      });

      const mailRes = await callGas({
        action: "sendOTP",
        email,
        otp,
        purpose: "forgot_password",
        fullName: String(userDoc.data.fullName || "")
      });

      if (!mailRes || mailRes.success !== true) {
        return {
          success: false,
          code: "OTP_SEND_FAILED",
          message: (mailRes && mailRes.message) || "Unable to send OTP email right now."
        };
      }

      return {
        success: true,
        message: "6-digit OTP sent! Valid for 5 minutes.",
        resendAfterSec: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
        expiresAtMs,
        expiresInSec: Math.ceil(OTP_EXPIRY_MS / 1000)
      };
    }

    if (action === "verify_otp") {
      const email = sanitizeEmail(params.email);
      const otp = String(params.otp || "").replace(/\D/g, "");
      if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
        return { success: false, code: "OTP_INVALID", message: "Enter a valid 6-digit OTP." };
      }

      const otpDocId = `forgot_${encodeDocKey(email)}`;
      const otpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (!otpDoc || !otpDoc.data || now > Number(otpDoc.data.expiresAtMs || 0)) {
        return { success: false, code: "OTP_EXPIRED", message: "OTP expired. Please request a new code." };
      }

      const attempts = Number(otpDoc.data.attempts || 0);
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
        return { success: false, code: "OTP_LOCKED", message: "Too many incorrect attempts. Please request a new OTP." };
      }

      const matched = await verifyOtpHash(otp, `forgot:${email}`, otpDoc.data.otpHash);
      if (!matched) {
        const nextAttempts = attempts + 1;
        if (nextAttempts >= MAX_OTP_ATTEMPTS) {
          await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
          return { success: false, code: "OTP_LOCKED", message: "Too many incorrect attempts. Please request a new OTP." };
        }
        await firestoreOps.updateDocById("otp_verifications", otpDocId, {
          attempts: nextAttempts,
          updatedAtMs: now
        });
        return { success: false, code: "OTP_INVALID", message: "Incorrect OTP code. Please try again." };
      }

      const resetToken = generateToken("rst");
      await firestoreOps.updateDocById("otp_verifications", otpDocId, {
        resetToken,
        resetExpiresAtMs: now + 10 * 60 * 1000,
        otpHash: "",
        updatedAtMs: now
      });

      return {
        success: true,
        resetToken,
        message: "OTP verified."
      };
    }

    if (action === "reset_password_otp") {
      const email = sanitizeEmail(params.email);
      const resetToken = String(params.resetToken || "").trim();
      const newPassword = String(params.newPassword || "");
      const confirmPassword = params.confirmPassword !== undefined ? String(params.confirmPassword) : newPassword;

      if (newPassword.length < 6) {
        return { success: false, code: "INVALID_PASSWORD", message: "Password must be at least 6 characters." };
      }
      if (newPassword !== confirmPassword) {
        return { success: false, code: "PASSWORD_MISMATCH", message: "Passwords do not match." };
      }

      const otpDocId = `forgot_${encodeDocKey(email)}`;
      const otpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (
        !otpDoc ||
        !otpDoc.data ||
        !otpDoc.data.resetToken ||
        !constantTimeEquals(otpDoc.data.resetToken, resetToken) ||
        now > Number(otpDoc.data.resetExpiresAtMs || 0)
      ) {
        return { success: false, code: "INVALID_TOKEN", message: "Reset session expired. Please verify OTP again." };
      }

      const users = await firestoreOps.queryWhereEq("users", "email", email);
      if (users.length === 0) {
        return { success: false, code: "USER_NOT_FOUND", message: "Account not found." };
      }

      const nextHash = await hashPassword(newPassword);
      await firestoreOps.updateDocById("users", users[0].id, {
        passwordHash: nextHash,
        sessionToken: "",
        failedLoginCount: 0,
        loginLockedUntilMs: 0,
        updatedAt: formatIST(new Date(now))
      });

      await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});

      return {
        success: true,
        message: "Password updated successfully! Please login."
      };
    }

    // -----------------------------------------------------------------------
    // 4. PROFILE, THEME, PASSWORD & ACCOUNT DELETION
    // -----------------------------------------------------------------------
    if (action === "update_profile") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const userDoc = check.userDoc;
      const u = userDoc.data;
      const fullName = String(params.fullName || u.fullName || "").trim().slice(0, 120);
      const nextEmail = params.email !== undefined ? sanitizeEmail(params.email) : String(u.email || "");
      const desiredUsername = params.username !== undefined ? sanitizeUsername(params.username) : String(u.username || "");

      if (fullName.length < 2) {
        return { success: false, code: "INVALID_NAME", message: "Full name must be at least 2 characters." };
      }
      if (nextEmail && nextEmail !== String(u.email || "").toLowerCase()) {
        return {
          success: false,
          code: "OTP_REQUIRED",
          message: "Please verify your new email address with a 6-digit OTP."
        };
      }

      let resolvedUsername = sanitizeUsername(u.username);
      if (params.username !== undefined) {
        if (!desiredUsername || desiredUsername.length < 3) {
          return {
            success: false,
            code: "INVALID_USERNAME",
            message: "Username must be at least 3 characters (letters, numbers, . or _)."
          };
        }
        const existingUsernames = await firestoreOps.queryWhereEq("users", "username", desiredUsername);
        if (existingUsernames.some((item) => item.id !== userDoc.id)) {
          return { success: false, code: "USERNAME_EXISTS", message: "That username is already taken." };
        }
        resolvedUsername = desiredUsername;
      } else if (!resolvedUsername) {
        resolvedUsername = await generateUniqueUsername("", fullName, u.email, userDoc.id);
      }

      await firestoreOps.updateDocById("users", userDoc.id, {
        fullName,
        username: resolvedUsername,
        updatedAt: formatIST(new Date(nowFn()))
      });

      await syncOwnerNameInShares(userDoc.id, fullName, undefined);

      return {
        success: true,
        message: "Profile updated.",
        data: {
          userId: userDoc.id,
          fullName,
          email: String(u.email || ""),
          username: resolvedUsername,
          avatarUrl: sanitizeSafeHttpsUrl(u.avatarUrl),
          theme: u.theme === "light" ? "light" : "dark"
        }
      };
    }

    if (action === "send_profile_email_otp") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const userDoc = check.userDoc;
      const newEmail = sanitizeEmail(params.newEmail);
      const fullName = String(params.fullName || userDoc.data.fullName || "").trim().slice(0, 120);
      const isResend = parseBool(params.isResend);

      if (!isValidEmail(newEmail)) {
        return { success: false, code: "INVALID_EMAIL", message: "Enter a valid email address." };
      }

      const existing = await firestoreOps.queryWhereEq("users", "email", newEmail);
      if (existing.some((item) => item.id !== userDoc.id)) {
        return { success: false, code: "EMAIL_EXISTS", message: "This email is already used by another account." };
      }

      const otpDocId = `profile_email_${userDoc.id}`;
      const existingOtpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (isResend && existingOtpDoc && existingOtpDoc.data && now < Number(existingOtpDoc.data.resendAvailableAtMs || 0)) {
        const waitSec = Math.ceil((Number(existingOtpDoc.data.resendAvailableAtMs) - now) / 1000);
        return {
          success: false,
          code: "RESEND_COOLDOWN",
          message: `Please wait ${waitSec}s before requesting another OTP.`
        };
      }

      const otp = generateNumericOtp();
      const otpHash = await hashOtp(otp, `profile_email:${userDoc.id}:${newEmail}`);
      const expiresAtMs = now + OTP_EXPIRY_MS;
      const resendAvailableAtMs = now + OTP_RESEND_COOLDOWN_MS;

      await firestoreOps.setDocById("otp_verifications", otpDocId, {
        purpose: "profile_email",
        userId: userDoc.id,
        email: newEmail,
        fullName,
        otpHash,
        attempts: 0,
        expiresAtMs,
        resendAvailableAtMs,
        updatedAtMs: now
      });

      const mailRes = await callGas({
        action: "sendOTP",
        email: newEmail,
        otp,
        purpose: "profile_email",
        fullName
      });

      if (!mailRes || mailRes.success !== true) {
        return {
          success: false,
          code: "OTP_SEND_FAILED",
          message: (mailRes && mailRes.message) || "Unable to send verification code right now."
        };
      }

      return {
        success: true,
        message: "Verification OTP sent to your new email.",
        resendAfterSec: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
        expiresAtMs,
        expiresInSec: Math.ceil(OTP_EXPIRY_MS / 1000)
      };
    }

    if (action === "verify_profile_email_otp") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const userDoc = check.userDoc;
      const newEmail = sanitizeEmail(params.newEmail);
      const otp = String(params.otp || "").replace(/\D/g, "");
      const fullName = String(params.fullName || userDoc.data.fullName || "").trim().slice(0, 120);

      if (!isValidEmail(newEmail) || !/^\d{6}$/.test(otp)) {
        return { success: false, code: "OTP_INVALID", message: "Enter a valid 6-digit OTP." };
      }

      const existing = await firestoreOps.queryWhereEq("users", "email", newEmail);
      if (existing.some((item) => item.id !== userDoc.id)) {
        return { success: false, code: "EMAIL_EXISTS", message: "This email is already used by another account." };
      }

      const otpDocId = `profile_email_${userDoc.id}`;
      const otpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (!otpDoc || !otpDoc.data || now > Number(otpDoc.data.expiresAtMs || 0)) {
        return { success: false, code: "OTP_EXPIRED", message: "OTP expired. Please request a new code." };
      }

      const attempts = Number(otpDoc.data.attempts || 0);
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
        return { success: false, code: "OTP_LOCKED", message: "Too many incorrect attempts. Request a new OTP." };
      }

      const matched = await verifyOtpHash(otp, `profile_email:${userDoc.id}:${newEmail}`, otpDoc.data.otpHash);
      if (!matched) {
        const nextAttempts = attempts + 1;
        await firestoreOps.updateDocById("otp_verifications", otpDocId, { attempts: nextAttempts, updatedAtMs: now });
        return { success: false, code: "OTP_INVALID", message: "Incorrect OTP code. Please try again." };
      }

      await firestoreOps.updateDocById("users", userDoc.id, {
        email: newEmail,
        fullName: fullName || userDoc.data.fullName,
        updatedAt: formatIST(new Date(now))
      });
      await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
      await syncOwnerNameInShares(userDoc.id, fullName || userDoc.data.fullName, newEmail);

      return {
        success: true,
        message: "Email address updated.",
        data: {
          userId: userDoc.id,
          fullName: fullName || userDoc.data.fullName,
          email: newEmail,
          username: String(userDoc.data.username || ""),
          avatarUrl: sanitizeSafeHttpsUrl(userDoc.data.avatarUrl)
        }
      };
    }

    if (action === "set_theme") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const theme = String(params.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";
      await firestoreOps.updateDocById("users", check.userDoc.id, {
        theme,
        updatedAt: formatIST(new Date(nowFn()))
      });
      return { success: true, data: { theme } };
    }

    if (action === "update_password") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const newPassword = String(params.newPassword || "");
      if (newPassword.length < 6) {
        return { success: false, code: "INVALID_PASSWORD", message: "Password must be at least 6 characters." };
      }
      const nextHash = await hashPassword(newPassword);
      await firestoreOps.updateDocById("users", check.userDoc.id, {
        passwordHash: nextHash,
        sessionToken: "",
        updatedAt: formatIST(new Date(nowFn()))
      });
      return { success: true, message: "Password updated. Please sign in again." };
    }

    if (action === "send_delete_account_otp") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const u = check.userDoc.data;
      const identifier = String(params.email || "").trim().toLowerCase();
      const password = String(params.password || "");
      const matchesAccount =
        identifier &&
        (identifier === String(u.email || "").toLowerCase() ||
          sanitizeUsername(identifier) === String(u.username || "").toLowerCase());

      if (!matchesAccount || !password) {
        return {
          success: false,
          code: "INVALID_CREDENTIALS",
          message: "Incorrect email or password."
        };
      }

      const pwCheck = await verifyPassword(password, u.passwordHash);
      if (!pwCheck.valid) {
        return {
          success: false,
          code: "INVALID_CREDENTIALS",
          message: "Incorrect email or password."
        };
      }

      const targetEmail = String(u.email || "").trim().toLowerCase();
      const otpDocId = `delete_${check.userDoc.id}`;
      const existingOtp = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (existingOtp && existingOtp.data && now < Number(existingOtp.data.resendAvailableAtMs || 0)) {
        const waitSec = Math.ceil((Number(existingOtp.data.resendAvailableAtMs) - now) / 1000);
        return {
          success: false,
          code: "RESEND_COOLDOWN",
          message: `Please wait ${waitSec}s before requesting another OTP.`
        };
      }

      const otp = generateNumericOtp();
      const otpHash = await hashOtp(otp, `delete:${check.userDoc.id}:${targetEmail}`);
      const expiresAtMs = now + OTP_EXPIRY_MS;
      const resendAvailableAtMs = now + OTP_RESEND_COOLDOWN_MS;

      await firestoreOps.setDocById("otp_verifications", otpDocId, {
        purpose: "delete_account",
        userId: check.userDoc.id,
        email: targetEmail,
        otpHash,
        attempts: 0,
        expiresAtMs,
        resendAvailableAtMs,
        updatedAtMs: now
      });

      const mailRes = await callGas({
        action: "sendOTP",
        email: targetEmail,
        otp,
        purpose: "delete_account",
        fullName: String(u.fullName || "")
      });

      if (!mailRes || mailRes.success !== true) {
        return {
          success: false,
          code: "OTP_SEND_FAILED",
          message: (mailRes && mailRes.message) || "Unable to send verification OTP right now."
        };
      }

      return {
        success: true,
        targetEmail,
        resendAfterSec: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
        expiresAtMs,
        expiresInSec: Math.ceil(OTP_EXPIRY_MS / 1000)
      };
    }

    if (action === "delete_account") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const uid = check.userDoc.id;
      const u = check.userDoc.data;
      const identifier = String(params.email || "").trim().toLowerCase();
      const password = String(params.password || "");
      const otp = String(params.otp || "").replace(/\D/g, "");

      const matchesAccount =
        identifier &&
        (identifier === String(u.email || "").toLowerCase() ||
          sanitizeUsername(identifier) === String(u.username || "").toLowerCase());

      if (!matchesAccount || !password) {
        return { success: false, code: "INVALID_CREDENTIALS", message: "Incorrect email or password." };
      }

      const pwCheck = await verifyPassword(password, u.passwordHash);
      if (!pwCheck.valid) {
        return { success: false, code: "INVALID_CREDENTIALS", message: "Incorrect email or password." };
      }

      if (!otp) {
        return { success: false, code: "OTP_REQUIRED", message: "Please enter the 6-digit confirmation OTP." };
      }

      const targetEmail = String(u.email || "").trim().toLowerCase();
      const otpDocId = `delete_${uid}`;
      const otpDoc = await firestoreOps.getDocById("otp_verifications", otpDocId);
      const now = nowFn();

      if (!otpDoc || !otpDoc.data || now > Number(otpDoc.data.expiresAtMs || 0)) {
        return { success: false, code: "OTP_EXPIRED", message: "OTP expired. Please request a new code." };
      }

      const attempts = Number(otpDoc.data.attempts || 0);
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
        return { success: false, code: "OTP_LOCKED", message: "Too many incorrect attempts." };
      }

      const matched = await verifyOtpHash(otp, `delete:${uid}:${targetEmail}`, otpDoc.data.otpHash);
      if (!matched) {
        const nextAttempts = attempts + 1;
        await firestoreOps.updateDocById("otp_verifications", otpDocId, { attempts: nextAttempts, updatedAtMs: now });
        return { success: false, code: "OTP_INVALID", message: "Incorrect OTP code." };
      }

      // Cascade delete notes, owned shares, collaborator entries, OTP records, and user profile
      const ownedNotes = await queryUserNotes(uid);
      for (const n of ownedNotes) {
        await firestoreOps.deleteDocById("notes", n.id);
      }

      const ownedShares = await firestoreOps.queryWhereEq("shares", "ownerId", uid);
      for (const s of ownedShares) {
        await firestoreOps.deleteDocById("shares", s.id);
      }

      if (targetEmail) {
        const collabShares = await firestoreOps.queryWhereArrayContains("shares", "collaboratorEmails", targetEmail);
        for (const cs of collabShares) {
          const data = cs.data || {};
          const nextCollabs = (Array.isArray(data.collaborators) ? data.collaborators : []).filter(
            (c) => String(c.email || "").toLowerCase() !== targetEmail
          );
          const nextEmails = nextCollabs.map((c) => String(c.email || "").toLowerCase()).filter(Boolean);
          if (!data.publicEnabled && nextCollabs.length === 0) {
            await firestoreOps.deleteDocById("shares", cs.id);
          } else {
            await firestoreOps.updateDocById("shares", cs.id, {
              collaborators: nextCollabs,
              collaboratorEmails: nextEmails
            });
          }
        }
      }

      await firestoreOps.deleteDocById("otp_verifications", otpDocId).catch(() => {});
      await firestoreOps.deleteDocById("otp_verifications", `profile_email_${uid}`).catch(() => {});
      await firestoreOps.deleteDocById("users", uid);

      return { success: true, message: "Your account and notes have been permanently deleted." };
    }

    // -----------------------------------------------------------------------
    // 5. MEDIA / AVATAR UPLOAD VIA GAS uploadPhoto ONLY
    // -----------------------------------------------------------------------
    if (action === "upload_image") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const gasRes = await callGas({
        action: "uploadPhoto",
        imageData: params.imageData || "",
        fileName: params.fileName || "avatar.jpg",
        mimeType: params.mimeType || "image/jpeg"
      });

      if (!gasRes || gasRes.success !== true || !(gasRes.data && gasRes.data.fileId)) {
        return {
          success: false,
          code: (gasRes && gasRes.code) || "UPLOAD_FAILED",
          message: (gasRes && gasRes.message) || "Could not upload profile photo."
        };
      }

      const safeUrl = sanitizeSafeHttpsUrl(gasRes.data.url || gasRes.url);
      await firestoreOps.updateDocById("users", check.userDoc.id, {
        avatarUrl: safeUrl,
        updatedAt: formatIST(new Date(nowFn()))
      });

      return {
        success: true,
        data: {
          ...gasRes.data,
          url: safeUrl,
          avatarUrl: safeUrl
        }
      };
    }

    if (action === "remove_avatar") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      await firestoreOps.updateDocById("users", check.userDoc.id, {
        avatarUrl: "",
        updatedAt: formatIST(new Date(nowFn()))
      });
      return { success: true, message: "Profile photo removed." };
    }

    if (action === "upload_media") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const kind = String(params.kind || "image").trim().toLowerCase();
      if (kind === "audio") {
        return {
          success: false,
          code: "UNSUPPORTED_MEDIA",
          message: "Only photo uploads are enabled on the Drive uploader."
        };
      }

      const gasRes = await callGas({
        action: "uploadPhoto",
        imageData: params.imageData || params.mediaData || "",
        fileName: params.fileName || (kind === "drawing" ? "drawing.jpg" : "photo.jpg"),
        mimeType: params.mimeType || "image/jpeg"
      });

      if (!gasRes || gasRes.success !== true || !(gasRes.data && gasRes.data.fileId)) {
        return {
          success: false,
          code: (gasRes && gasRes.code) || "UPLOAD_FAILED",
          message: (gasRes && gasRes.message) || "Could not upload image."
        };
      }

      const safeUrl = sanitizeSafeHttpsUrl(gasRes.data.url || gasRes.url);
      const noteId = String(params.noteId || "").trim();
      let updatedAttachments = null;

      if (noteId && !noteId.startsWith("TEMP_")) {
        const noteDoc = await firestoreOps.getDocById("notes", noteId);
        const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
        if (normNote && normNote.User_ID === check.userDoc.id) {
          const nextSerialized = appendAttachmentToken(normNote.Attachments, {
            kind: kind === "drawing" ? "drawing" : "image",
            fileId: gasRes.data.fileId,
            mimeType: gasRes.data.mimeType || "image/jpeg",
            name: gasRes.data.name || "photo.jpg"
          });
          await firestoreOps.updateDocById("notes", noteId, {
            Note_ID: normNote.Note_ID,
            User_ID: normNote.User_ID,
            Status: normNote.Status,
            Attachments: clampString(nextSerialized, 20000),
            Updated_At: formatIST(new Date(nowFn()))
          });
          updatedAttachments = removeAttachmentToken(nextSerialized, "__none__").attachments;
        }
      }

      return {
        success: true,
        data: {
          ...gasRes.data,
          url: safeUrl,
          kind: kind === "drawing" ? "drawing" : "image",
          attachments: updatedAttachments
        }
      };
    }

    if (action === "delete_media") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const noteId = String(params.noteId || "").trim();
      const fileId = String(params.fileId || "").trim();
      let remaining = [];

      if (noteId) {
        const noteDoc = await firestoreOps.getDocById("notes", noteId);
        const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
        if (normNote && normNote.User_ID === check.userDoc.id) {
          const next = removeAttachmentToken(normNote.Attachments, fileId);
          remaining = next.attachments;
          await firestoreOps.updateDocById("notes", noteId, {
            Note_ID: normNote.Note_ID,
            User_ID: normNote.User_ID,
            Status: normNote.Status,
            Attachments: clampString(next.serialized, 20000),
            Updated_At: formatIST(new Date(nowFn()))
          });
        }
      }

      return {
        success: true,
        data: {
          attachments: remaining
        }
      };
    }

    // -----------------------------------------------------------------------
    // 6. NOTES CRUD + ONESIGNAL SUBSCRIPTION SYNC
    // -----------------------------------------------------------------------
    if (action === "fetch") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const u = check.userDoc.data;
      const { notes, purgedCount } = await purgeExpiredTrashNotes(check.userDoc.id, { migrateLegacy: true });
      const folders = await queryUserFolders(check.userDoc.id);
      return {
        success: true,
        data: notes,
        folders,
        purgedCount,
        fullName: u.fullName,
        email: u.email,
        username: u.username,
        avatarUrl: u.avatarUrl,
        theme: u.theme,
        latestDeviceId: u.latestDeviceId
      };
    }

    if (action === "add") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const uid = check.userDoc.id;
      const existingNotes = await queryUserNotes(uid);
      const minOrder = existingNotes.reduce((min, item) => {
        const v = Number(item.data && item.data.Sort_Order);
        return Number.isFinite(v) ? Math.min(min, v) : min;
      }, 0);

      const noteId = `NOTE_${randomHex(8).toUpperCase()}`;
      const now = nowFn();
      const istNow = formatIST(new Date(now));
      const normRem = normalizeReminderAt(params.reminderAt);
      const incomingSub = getSubscriptionIdFromPayload(params);
      const resolvedSub = incomingSub || String(check.userDoc.data.latestDeviceId || "");

      if (incomingSub && incomingSub !== check.userDoc.data.latestDeviceId) {
        await firestoreOps.updateDocById("users", uid, { latestDeviceId: incomingSub });
      }

      const noteDoc = {
        Note_ID: noteId,
        User_ID: uid,
        Title: clampString(String(params.title || "").trim() || "Untitled Note", 500),
        Category: clampString(String(params.category || "General").trim() || "General", 300),
        Content: clampString(params.content || "", 100000),
        Color: normalizeColor(params.color),
        Background: normalizeBackground(params.background),
        Status: "Active",
        Pinned: parseBool(params.pinned),
        Sort_Order: minOrder - 1,
        Created_At: istNow,
        Updated_At: istNow,
        Trashed_At: "",
        Reminder_At: normRem,
        Subscription_ID: resolvedSub,
        Reminder_Sent: normRem ? "No" : "",
        Reminder_Error: "",
        Attachments: clampString(params.attachments || "", 20000),
        updatedAtMs: now
      };

      await firestoreOps.setDocById("notes", noteId, noteDoc);

      return {
        success: true,
        data: {
          ...serializeNoteResponse(noteId, noteDoc),
          subscriptionSaved: Boolean(resolvedSub)
        }
      };
    }

    if (action === "edit") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const existing = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!existing || existing.User_ID !== check.userDoc.id) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }

      const now = nowFn();
      const istNow = formatIST(new Date(now));
      const hasRemParam = params.reminderAt !== undefined;
      const nextRemAt = hasRemParam ? normalizeReminderAt(params.reminderAt) : existing.Reminder_At;
      const incomingSub = getSubscriptionIdFromPayload(params);
      const nextSubId = incomingSub || existing.Subscription_ID;

      if (incomingSub && incomingSub !== check.userDoc.data.latestDeviceId) {
        await firestoreOps.updateDocById("users", check.userDoc.id, { latestDeviceId: incomingSub });
      }

      const patch = {
        Note_ID: existing.Note_ID,
        User_ID: existing.User_ID,
        Status: existing.Status,
        Title:
          params.title !== undefined
            ? clampString(String(params.title || "").trim() || "Untitled Note", 500)
            : clampString(existing.Title || "Untitled Note", 500),
        Category:
          params.category !== undefined
            ? clampString(String(params.category || "General").trim() || "General", 300)
            : clampString(existing.Category || "General", 300),
        Content:
          params.content !== undefined
            ? clampString(params.content, 100000)
            : clampString(existing.Content || "", 100000),
        Color: params.color !== undefined ? normalizeColor(params.color) : existing.Color,
        Background: params.background !== undefined ? normalizeBackground(params.background) : existing.Background,
        Pinned: params.pinned !== undefined ? parseBool(params.pinned) : existing.Pinned,
        Sort_Order: existing.Sort_Order,
        Created_At: existing.Created_At || istNow,
        Updated_At: istNow,
        Trashed_At: existing.Trashed_At,
        Reminder_At: nextRemAt,
        Subscription_ID: nextSubId,
        Attachments:
          params.attachments !== undefined
            ? clampString(params.attachments || "", 20000)
            : clampString(existing.Attachments || "", 20000),
        updatedAtMs: now
      };

      if (hasRemParam) {
        patch.Reminder_Sent = nextRemAt ? "No" : "";
        patch.Reminder_Error = "";
      }

      const merged = { ...existing, ...patch };
      await firestoreOps.updateDocById("notes", noteId, patch);
      await ensureShareSyncedNoteSnapshot(check.userDoc.id, noteId, merged);

      return {
        success: true,
        data: {
          ...serializeNoteResponse(noteId, merged),
          subscriptionSaved: Boolean(nextSubId)
        }
      };
    }

    if (action === "pin") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const existing = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!existing || existing.User_ID !== check.userDoc.id) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }
      const nextPinned = params.pinned !== undefined ? parseBool(params.pinned) : !existing.Pinned;
      const istNow = formatIST(new Date(nowFn()));
      await firestoreOps.updateDocById("notes", noteId, {
        Note_ID: existing.Note_ID,
        User_ID: existing.User_ID,
        Status: existing.Status,
        Pinned: nextPinned,
        Updated_At: istNow,
        updatedAtMs: nowFn()
      });
      return {
        success: true,
        data: serializeNoteResponse(noteId, { ...existing, Pinned: nextPinned, Updated_At: istNow })
      };
    }

    if (action === "reminder") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const existing = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!existing || existing.User_ID !== check.userDoc.id) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }

      const normRem = normalizeReminderAt(params.reminderAt);
      const incomingSub = getSubscriptionIdFromPayload(params);
      const resolvedSub = incomingSub || existing.Subscription_ID;
      const istNow = formatIST(new Date(nowFn()));

      if (incomingSub && incomingSub !== check.userDoc.data.latestDeviceId) {
        await firestoreOps.updateDocById("users", check.userDoc.id, { latestDeviceId: incomingSub });
      }

      const patch = {
        Note_ID: existing.Note_ID,
        User_ID: existing.User_ID,
        Status: existing.Status,
        Reminder_At: normRem,
        Subscription_ID: resolvedSub,
        Reminder_Sent: normRem ? "No" : "",
        Reminder_Error: "",
        Updated_At: istNow,
        updatedAtMs: nowFn()
      };
      await firestoreOps.updateDocById("notes", noteId, patch);
      return {
        success: true,
        data: {
          ...serializeNoteResponse(noteId, { ...existing, ...patch }),
          subscriptionSaved: Boolean(resolvedSub)
        }
      };
    }

    if (action === "sync_subscription") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const subId = getSubscriptionIdFromPayload(params);
      if (!subId) {
        return { success: false, code: "MISSING_SUBSCRIPTION", message: "Missing OneSignal subscription ID." };
      }

      const uid = check.userDoc.id;
      await firestoreOps.updateDocById("users", uid, { latestDeviceId: subId });
      const userNotes = await queryUserNotes(uid);
      let updatedCount = 0;

      for (const n of userNotes) {
        const d = n.data;
        if (d.Status === "Active" && String(d.Reminder_At || "").trim()) {
          await firestoreOps.updateDocById("notes", n.id, {
            Note_ID: d.Note_ID,
            User_ID: d.User_ID,
            Status: d.Status,
            Subscription_ID: subId,
            Reminder_Error: ""
          });
          updatedCount += 1;
        }
      }

      return {
        success: true,
        data: {
          subscriptionId: subId,
          updatedCount
        }
      };
    }

    if (action === "archive") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const existing = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!existing || existing.User_ID !== check.userDoc.id) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }
      const nextStatus = params.status === "Active" ? "Active" : "Archived";
      const istNow = formatIST(new Date(nowFn()));
      await firestoreOps.updateDocById("notes", noteId, {
        Note_ID: existing.Note_ID,
        User_ID: existing.User_ID,
        Status: nextStatus,
        Pinned: false,
        Updated_At: istNow,
        updatedAtMs: nowFn()
      });
      return {
        success: true,
        data: serializeNoteResponse(noteId, { ...existing, Status: nextStatus, Pinned: false, Updated_At: istNow })
      };
    }

    if (action === "trash") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const existing = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!existing || existing.User_ID !== check.userDoc.id) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }
      const istNow = formatIST(new Date(nowFn()));
      const patch = {
        Note_ID: existing.Note_ID,
        User_ID: existing.User_ID,
        Status: "Trashed",
        Pinned: false,
        Reminder_At: "",
        Reminder_Sent: "",
        Reminder_Error: "",
        Trashed_At: istNow,
        Updated_At: istNow,
        updatedAtMs: nowFn()
      };
      await firestoreOps.updateDocById("notes", noteId, patch);

      // Disable public share link automatically when trashed
      const shareId = `${check.userDoc.id}__${noteId}`;
      const existingShare = await firestoreOps.getDocById("shares", shareId);
      if (existingShare && existingShare.data) {
        const collabs = Array.isArray(existingShare.data.collaborators) ? existingShare.data.collaborators : [];
        if (collabs.length === 0) {
          await firestoreOps.deleteDocById("shares", shareId);
        } else {
          await firestoreOps.updateDocById("shares", shareId, {
            publicEnabled: false,
            publicToken: ""
          });
        }
      }

      return {
        success: true,
        data: serializeNoteResponse(noteId, { ...existing, ...patch })
      };
    }

    if (action === "restore") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const existing = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!existing || existing.User_ID !== check.userDoc.id) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }
      const istNow = formatIST(new Date(nowFn()));
      const patch = {
        Note_ID: existing.Note_ID,
        User_ID: existing.User_ID,
        Status: "Active",
        Trashed_At: "",
        Updated_At: istNow,
        updatedAtMs: nowFn()
      };
      await firestoreOps.updateDocById("notes", noteId, patch);
      return {
        success: true,
        data: serializeNoteResponse(noteId, { ...existing, ...patch })
      };
    }

    if (action === "delete") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const existing = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (existing && existing.User_ID === check.userDoc.id) {
        await firestoreOps.deleteDocById("notes", noteId);
      }
      await firestoreOps.deleteDocById("shares", `${check.userDoc.id}__${noteId}`).catch(() => {});
      return { success: true, message: "Note permanently deleted." };
    }

    if (action === "reorder") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const orderedIds = String(params.orderedIds || "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
      const userNotes = await queryUserNotes(check.userDoc.id);
      const byId = new Map(userNotes.map((item) => [item.id, item]));
      for (let i = 0; i < orderedIds.length; i++) {
        const nid = orderedIds[i];
        const entry = byId.get(nid);
        if (entry) {
          await firestoreOps.updateDocById("notes", nid, {
            Note_ID: entry.data.Note_ID,
            User_ID: entry.data.User_ID,
            Status: entry.data.Status,
            Sort_Order: i + 1
          });
        }
      }
      return { success: true };
    }

    // -----------------------------------------------------------------------
    // 7. SHARING & COLLABORATION (Privacy rule: NEVER share labels/Category)
    // -----------------------------------------------------------------------
    if (action === "list_shares") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const uid = check.userDoc.id;
      const email = sanitizeEmail(check.userDoc.data.email);
      const ownedDocs = await firestoreOps.queryWhereEq("shares", "ownerId", uid);
      const owned = ownedDocs
        .map((item) => formatShareResponse(item.id, item.data))
        .filter((s) => s.publicEnabled || s.collaborators.length > 0);

      let sharedWithMe = [];
      if (email) {
        const collabDocs = await firestoreOps.queryWhereArrayContains("shares", "collaboratorEmails", email);
        for (const item of collabDocs) {
          const d = item.data || {};
          if (d.ownerId === uid) continue;
          const noteDoc = await firestoreOps.getDocById("notes", d.noteId);
          const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
          if (!normNote || normNote.Status === "Trashed") continue;
          const entry = (Array.isArray(d.collaborators) ? d.collaborators : []).find(
            (c) => String(c.email || "").toLowerCase() === email
          );
          if (!entry) continue;
          const ownerDoc = await firestoreOps.getDocById("users", d.ownerId);
          const ownerName = (ownerDoc && ownerDoc.data && ownerDoc.data.fullName) || d.ownerName || "Owner";
          sharedWithMe.push(
            formatShareResponse(item.id, d, {
              ownerName,
              myPermission: entry.permission === "edit" ? "edit" : "view",
              permission: entry.permission === "edit" ? "edit" : "view",
              note: buildShareNoteSnapshot(normNote)
            })
          );
        }
      }

      return {
        success: true,
        data: { owned, sharedWithMe }
      };
    }

    if (action === "get_note_share") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!normNote || normNote.User_ID !== check.userDoc.id) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }
      const shareId = `${check.userDoc.id}__${noteId}`;
      const existing = await firestoreOps.getDocById("shares", shareId);
      if (!existing || !existing.data) {
        return {
          success: true,
          data: formatShareResponse(shareId, {
            noteId,
            ownerId: check.userDoc.id,
            ownerName: check.userDoc.data.fullName,
            ownerEmail: check.userDoc.data.email,
            publicEnabled: false,
            publicPermission: "view",
            publicToken: "",
            collaborators: [],
            note: buildShareNoteSnapshot(normNote)
          })
        };
      }
      return {
        success: true,
        data: formatShareResponse(shareId, existing.data, {
          ownerName: check.userDoc.data.fullName,
          note: buildShareNoteSnapshot(normNote)
        })
      };
    }

    if (action === "update_share") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const uid = check.userDoc.id;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!normNote || normNote.User_ID !== uid) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }

      const shareId = `${uid}__${noteId}`;
      const existing = await firestoreOps.getDocById("shares", shareId);
      const prev = (existing && existing.data) || {};
      const publicEnabled =
        params.publicEnabled !== undefined ? parseBool(params.publicEnabled) : Boolean(prev.publicEnabled);
      const publicPermission =
        params.publicPermission !== undefined
          ? params.publicPermission === "edit"
            ? "edit"
            : "view"
          : prev.publicPermission === "edit"
            ? "edit"
            : "view";
      const rotateToken = parseBool(params.rotateToken);
      let publicToken = "";
      if (publicEnabled) {
        if (rotateToken) {
          publicToken = generateShareToken();
        } else {
          publicToken = String(prev.publicToken || params.publicToken || generateShareToken()).trim();
        }
      }

      const collaborators = Array.isArray(prev.collaborators) ? prev.collaborators : [];
      const collaboratorEmails = collaborators.map((c) => sanitizeEmail(c.email)).filter(Boolean);
      const istNow = formatIST(new Date(nowFn()));
      const noteSnapshot = buildShareNoteSnapshot(noteDoc.data, istNow);

      if (!publicEnabled && collaborators.length === 0) {
        if (existing) {
          await firestoreOps.deleteDocById("shares", shareId);
        }
        return {
          success: true,
          data: formatShareResponse(shareId, {
            noteId,
            ownerId: uid,
            ownerName: check.userDoc.data.fullName,
            ownerEmail: check.userDoc.data.email,
            publicEnabled: false,
            publicPermission,
            publicToken: "",
            collaborators: [],
            note: noteSnapshot,
            updatedAt: istNow
          })
        };
      }

      const nextDoc = {
        shareId,
        noteId,
        ownerId: uid,
        ownerName: String(check.userDoc.data.fullName || params.ownerName || "Owner"),
        ownerEmail: sanitizeEmail(check.userDoc.data.email || params.ownerEmail),
        publicEnabled,
        publicPermission,
        publicToken,
        collaborators,
        collaboratorEmails,
        lastEditedBy: String(prev.lastEditedBy || ""),
        note: noteSnapshot,
        updatedAt: istNow
      };

      await firestoreOps.setDocById("shares", shareId, nextDoc);
      return { success: true, data: formatShareResponse(shareId, nextDoc) };
    }

    if (action === "add_collaborator") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const uid = check.userDoc.id;
      const noteId = String(params.noteId || "").trim();
      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!normNote || normNote.User_ID !== uid) {
        return { success: false, code: "NOT_FOUND", message: "Note not found." };
      }

      const rawTarget = String(params.email || "").trim().toLowerCase();
      if (!rawTarget) {
        return { success: false, code: "INVALID_TARGET", message: "Enter an email or username to collaborate." };
      }

      let targetEmail = isValidEmail(rawTarget) ? rawTarget : "";
      let targetName = "";
      let targetUsername = "";
      const matchedUser = await findUserByIdentifier(rawTarget);
      if (matchedUser && matchedUser.data) {
        targetEmail = sanitizeEmail(matchedUser.data.email);
        targetName = String(matchedUser.data.fullName || "");
        targetUsername = String(matchedUser.data.username || "");
      } else if (!targetEmail) {
        return {
          success: false,
          code: "USER_NOT_FOUND",
          message: "No NoteVault account found for that username. Try their email address."
        };
      }

      if (targetEmail === sanitizeEmail(check.userDoc.data.email)) {
        return { success: false, code: "SELF_SHARE", message: "You already own this note." };
      }

      const permission = params.permission === "edit" ? "edit" : "view";
      const shareId = `${uid}__${noteId}`;
      const existing = await firestoreOps.getDocById("shares", shareId);
      const prev = (existing && existing.data) || {};
      const collabs = Array.isArray(prev.collaborators) ? prev.collaborators.slice() : [];
      const istNow = formatIST(new Date(nowFn()));

      const entry = {
        email: targetEmail,
        name: targetName,
        username: targetUsername,
        permission,
        addedAt: istNow,
        addedBy: String(check.userDoc.data.fullName || "Owner")
      };

      const idx = collabs.findIndex((c) => sanitizeEmail(c.email) === targetEmail);
      if (idx >= 0) collabs[idx] = entry;
      else collabs.push(entry);

      const collaboratorEmails = collabs.map((c) => sanitizeEmail(c.email)).filter(Boolean);
      const noteSnapshot = buildShareNoteSnapshot(noteDoc.data, istNow);
      const nextDoc = {
        shareId,
        noteId,
        ownerId: uid,
        ownerName: String(check.userDoc.data.fullName || params.ownerName || "Owner"),
        ownerEmail: sanitizeEmail(check.userDoc.data.email || params.ownerEmail),
        publicEnabled: Boolean(prev.publicEnabled && prev.publicToken),
        publicPermission: prev.publicPermission === "edit" ? "edit" : "view",
        publicToken: prev.publicEnabled ? String(prev.publicToken || "") : "",
        collaborators: collabs,
        collaboratorEmails,
        lastEditedBy: String(prev.lastEditedBy || ""),
        note: noteSnapshot,
        updatedAt: istNow
      };

      await firestoreOps.setDocById("shares", shareId, nextDoc);
      return { success: true, data: formatShareResponse(shareId, nextDoc) };
    }

    if (action === "remove_collaborator") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const uid = check.userDoc.id;
      const noteId = String(params.noteId || "").trim();
      const targetEmail = sanitizeEmail(params.email);
      const shareId = `${uid}__${noteId}`;
      const existing = await firestoreOps.getDocById("shares", shareId);
      if (!existing || !existing.data) {
        return {
          success: true,
          data: formatShareResponse(shareId, {
            noteId,
            ownerId: uid,
            publicEnabled: false,
            publicToken: "",
            collaborators: []
          })
        };
      }

      const prev = existing.data;
      const collabs = (Array.isArray(prev.collaborators) ? prev.collaborators : []).filter(
        (c) => sanitizeEmail(c.email) !== targetEmail
      );
      const collaboratorEmails = collabs.map((c) => sanitizeEmail(c.email)).filter(Boolean);

      if (!prev.publicEnabled && collabs.length === 0) {
        await firestoreOps.deleteDocById("shares", shareId);
        return {
          success: true,
          data: formatShareResponse(shareId, {
            ...prev,
            publicEnabled: false,
            publicToken: "",
            collaborators: []
          })
        };
      }

      await firestoreOps.updateDocById("shares", shareId, {
        collaborators: collabs,
        collaboratorEmails
      });

      return {
        success: true,
        data: formatShareResponse(shareId, { ...prev, collaborators: collabs })
      };
    }

    if (action === "get_public_share") {
      const token = String(params.token || "").trim();
      if (!token) {
        return { success: false, code: "LINK_INVALID", message: "Invalid link." };
      }

      const matches = await firestoreOps.queryWhereEq("shares", "publicToken", token);
      if (matches.length === 0) {
        return { success: false, code: "LINK_INVALID", message: "This link is invalid or turned off." };
      }
      const shareDoc = matches[0];
      const s = shareDoc.data || {};
      if (!s.publicEnabled) {
        return { success: false, code: "LINK_INVALID", message: "This link is invalid or turned off." };
      }

      const noteDoc = await firestoreOps.getDocById("notes", s.noteId);
      const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!normNote || normNote.Status === "Trashed") {
        return { success: false, code: "LINK_INVALID", message: "This shared note is no longer available." };
      }

      const ownerDoc = await firestoreOps.getDocById("users", s.ownerId);
      const ownerName = (ownerDoc && ownerDoc.data && ownerDoc.data.fullName) || s.ownerName || "Owner";

      return {
        success: true,
        data: {
          shareId: shareDoc.id,
          noteId: s.noteId,
          ownerId: s.ownerId,
          ownerName,
          permission: s.publicPermission === "edit" ? "edit" : "view",
          lastEditedBy: String(s.lastEditedBy || ""),
          note: buildShareNoteSnapshot(normNote)
        }
      };
    }

    if (action === "edit_public_share") {
      const token = String(params.token || "").trim();
      const matches = await firestoreOps.queryWhereEq("shares", "publicToken", token);
      if (matches.length === 0) {
        return { success: false, code: "LINK_INVALID", message: "Invalid shared link." };
      }
      const shareDoc = matches[0];
      const s = shareDoc.data || {};
      if (!s.publicEnabled) {
        return { success: false, code: "LINK_INVALID", message: "This shared link is turned off." };
      }
      if (s.publicPermission !== "edit") {
        return { success: false, code: "READ_ONLY", message: "This shared link is view-only." };
      }

      const noteDoc = await firestoreOps.getDocById("notes", s.noteId);
      const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!normNote || normNote.Status === "Trashed") {
        return { success: false, code: "NOT_FOUND", message: "Shared note is no longer available." };
      }

      const istNow = formatIST(new Date(nowFn()));
      const nextTitle = clampString(String(params.title || normNote.Title || "").trim() || "Untitled Note", 500);
      const nextContent = clampString(params.content !== undefined ? params.content : normNote.Content, 100000);
      const editorName = String(params.editorName || "Shared link editor").trim().slice(0, 80);

      // Update owner's note Title & Content ONLY — preserve owner's Category/labels
      await firestoreOps.updateDocById("notes", s.noteId, {
        Note_ID: normNote.Note_ID,
        User_ID: normNote.User_ID,
        Status: normNote.Status,
        Title: nextTitle,
        Content: nextContent,
        Updated_At: istNow,
        updatedAtMs: nowFn()
      });

      const snapshot = buildShareNoteSnapshot({
        Title: nextTitle,
        Content: nextContent,
        Color: normNote.Color,
        Updated_At: istNow
      });

      await firestoreOps.updateDocById("shares", shareDoc.id, {
        note: snapshot,
        lastEditedBy: editorName,
        updatedAt: istNow
      });

      return {
        success: true,
        data: {
          shareId: shareDoc.id,
          noteId: s.noteId,
          lastEditedBy: editorName,
          note: snapshot
        }
      };
    }

    if (action === "edit_collaborator_note") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const ownerId = String(params.ownerId || "").trim();
      const noteId = String(params.noteId || "").trim();
      const shareId = `${ownerId}__${noteId}`;
      const shareDoc = await firestoreOps.getDocById("shares", shareId);
      if (!shareDoc || !shareDoc.data) {
        return { success: false, code: "NOT_FOUND", message: "Shared note not found." };
      }

      const callerEmail = sanitizeEmail(check.userDoc.data.email);
      const collabs = Array.isArray(shareDoc.data.collaborators) ? shareDoc.data.collaborators : [];
      const entry = collabs.find((c) => sanitizeEmail(c.email) === callerEmail);
      if (!entry || entry.permission !== "edit") {
        return { success: false, code: "FORBIDDEN", message: "You only have view permission for this note." };
      }

      const noteDoc = await firestoreOps.getDocById("notes", noteId);
      const normNote = noteDoc && noteDoc.data ? normalizeNoteData(noteDoc.id, noteDoc.data) : null;
      if (!normNote || normNote.Status === "Trashed") {
        return { success: false, code: "NOT_FOUND", message: "Note no longer exists." };
      }

      const istNow = formatIST(new Date(nowFn()));
      const nextTitle = clampString(String(params.title || normNote.Title || "").trim() || "Untitled Note", 500);
      const nextContent = clampString(params.content !== undefined ? params.content : normNote.Content, 100000);
      const editorName = String(check.userDoc.data.fullName || "Collaborator").slice(0, 120);

      await firestoreOps.updateDocById("notes", noteId, {
        Note_ID: normNote.Note_ID,
        User_ID: normNote.User_ID,
        Status: normNote.Status,
        Title: nextTitle,
        Content: nextContent,
        Updated_At: istNow,
        updatedAtMs: nowFn()
      });

      const snapshot = buildShareNoteSnapshot({
        Title: nextTitle,
        Content: nextContent,
        Color: normNote.Color,
        Updated_At: istNow
      });

      await firestoreOps.updateDocById("shares", shareId, {
        note: snapshot,
        lastEditedBy: editorName,
        updatedAt: istNow
      });

      return {
        success: true,
        data: {
          shareId,
          noteId,
          lastEditedBy: editorName,
          note: snapshot
        }
      };
    }

    return {
      success: false,
      code: "UNSUPPORTED_ACTION",
      message: `Unsupported action: ${action}`
    };
  }

  return {
    dispatchAction,
    handleApiGet: (params) => dispatchAction("GET", params),
    handleApiPost: (params) => dispatchAction("POST", params),
    flushMigrations: async () => {
      while (activeMigrationPromises.size > 0) {
        await Promise.all(Array.from(activeMigrationPromises));
      }
    }
  };
}
