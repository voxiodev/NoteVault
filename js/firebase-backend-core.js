/**
 * NoteVault Firestore Backend Core (Modular, Testable)
 * -------------------------------------------------------------------------
 * Stores ALL user accounts, sessions, notes, reminders/OneSignal
 * subscription IDs, and shares in Firebase Firestore.
 * Authentication, email verification, password reset, email change links,
 * and re-authentication for account deletion use Firebase Authentication.
 */

export const TRASH_RETENTION_DAYS = 7;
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

  // 2. Check legacy iterated SHA-256 chains in parallel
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
  if (stored.startsWith("firebase_auth$")) {
    return { valid: false, needsUpgrade: false, firebaseManaged: true };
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

export function mapFirebaseAuthErrorMessage(err) {
  const rawCode = String((err && err.code) || "").trim();
  const code = rawCode.toLowerCase();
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
    return "This website domain is not authorized in Firebase Authentication. Add it under Authentication -> Settings -> Authorized domains (auth/unauthorized-domain).";
  }
  if (code === "auth/operation-not-allowed") {
    return "This sign-in method is not enabled in Firebase Authentication yet. Enable it under Sign-in method in Firebase Console (auth/operation-not-allowed).";
  }
  if (code === "auth/admin-restricted-operation") {
    return "This authentication operation is disabled in Firebase Console. Check Authentication -> Sign-in method (auth/admin-restricted-operation).";
  }
  if (code === "auth/configuration-not-found") {
    return "Firebase Authentication is not configured for project notevault-250e4 yet. Open Firebase Console -> Authentication and click Get Started (auth/configuration-not-found).";
  }
  if (code === "auth/invalid-api-key" || code === "auth/api-key-not-valid" || code.startsWith("auth/api-key-not-valid")) {
    return "Firebase API key is invalid or restricted. Check your web app credentials in js/firebase-config.js and API key referrer restrictions (auth/invalid-api-key).";
  }
  if (code === "auth/app-not-authorized") {
    return "This app is not authorized to use Firebase Authentication for project notevault-250e4 (auth/app-not-authorized).";
  }
  if (code === "auth/network-request-failed") {
    return "Network error while contacting Firebase Authentication. Please check your internet connection and try again (auth/network-request-failed).";
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "An account already exists with this email using a different sign-in method (auth/account-exists-with-different-credential).";
  }
  if (code === "auth/email-already-in-use") {
    return "Email already registered! Please log in or reset your password.";
  }
  if (code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }
  if (code === "auth/missing-email") {
    return "Please enter your email address.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 6 characters long.";
  }
  if (code === "auth/user-not-found") {
    return "No account found with this email address (auth/user-not-found).";
  }
  if (code === "auth/wrong-password" || code === "auth/invalid-credential" || code === "auth/invalid-login-credentials") {
    return `Invalid email or password (${rawCode || "auth/invalid-credential"}).`;
  }
  if (code === "auth/user-disabled") {
    return "This account has been disabled. Please contact support (auth/user-disabled).";
  }
  if (code === "auth/requires-recent-login") {
    return "For security, please sign in again and retry this action.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many attempts. Please wait a moment and try again (auth/too-many-requests).";
  }
  if (code === "auth/missing-password") {
    return "Please enter your current password.";
  }
  if (code === "auth/user-mismatch") {
    return "Please sign in with the same account you are trying to verify.";
  }
  if (code === "auth/web-storage-unsupported") {
    return "Browser storage is blocked or unsupported. Enable cookies/localStorage and try again (auth/web-storage-unsupported).";
  }
  if (code === "auth/quota-exceeded") {
    return "Firebase Authentication quota exceeded. Please try again later (auth/quota-exceeded).";
  }
  if (code === "auth/timeout") {
    return "Firebase Authentication request timed out. Please try again (auth/timeout).";
  }
  if (code === "auth/internal-error") {
    return "Firebase Authentication encountered an internal error. Check Firebase Console status and authorized domains (auth/internal-error).";
  }
  const msg = err && err.message ? String(err.message).trim() : "";
  if (rawCode) {
    return msg && msg.length <= 180
      ? `Authentication failed (${rawCode}): ${msg}`
      : `Authentication failed (${rawCode}). Please try again.`;
  }
  if (msg && msg.length <= 180) return msg;
  return "Authentication failed. Please try again.";
}

export function mapGoogleAuthErrorMessage(err) {
  return mapFirebaseAuthErrorMessage(err);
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
    payload.lastDeviceId,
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
      String(src.Title !== undefined ? src.Title : src.title || "").trim(),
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

function extractAvatarDriveFileId(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  if (!/^https:\/\/(drive\.google\.com|docs\.google\.com|lh3\.googleusercontent\.com)\//i.test(raw)) {
    return "";
  }
  const lh3 = raw.match(/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,120})/i);
  if (lh3 && lh3[1]) return lh3[1];
  const drive = raw.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]{10,120})/i);
  if (drive && drive[1]) return drive[1];
  const queryId = raw.match(/[?&]id=([A-Za-z0-9_-]{10,120})/i);
  if (queryId && queryId[1]) return queryId[1];
  return "";
}

function sanitizeSafeAvatarDataUrl(input) {
  const raw = String(input || "").trim();
  if (!raw || raw.length > 180000) return "";
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(raw)) {
    return raw.replace(/\s+/g, "");
  }
  return "";
}

function sanitizeAvatarFieldValue(input) {
  return sanitizeSafeHttpsUrl(input) || sanitizeSafeAvatarDataUrl(input);
}

function normalizeThemePreference(raw, fallback = "system") {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "light" || v === "dark" || v === "system") return v;
  return fallback;
}

export function normalizeUserData(docId, data) {
  const u = data && typeof data === "object" ? data : {};
  const userId = cleanLegacyString(u.userId || u.userID || docId);
  const fullName = clampString(cleanLegacyString(u.fullName || u.name) || "User", 120);
  const email = sanitizeEmail(u.email);
  const username = sanitizeUsername(u.username);
  const avatarRemoved = parseBool(u.avatarRemoved);
  const rawAvatarCandidate = cleanLegacyString(
    u.avatarUrl || u.avatarURL || u.avatar_url || u.photoURL || u.photoUrl
  );
  const safeHttpsAvatar = avatarRemoved ? "" : sanitizeSafeHttpsUrl(rawAvatarCandidate);
  const avatarData = avatarRemoved ? "" : sanitizeSafeAvatarDataUrl(u.avatarData);
  const avatarUrl = avatarRemoved ? "" : (safeHttpsAvatar || avatarData);
  const avatarDriveFileId = avatarRemoved || !safeHttpsAvatar
    ? ""
    : cleanLegacyString(u.avatarDriveFileId || u.avatarFileId || extractAvatarDriveFileId(safeHttpsAvatar));
  const lastDeviceId = cleanLegacyString(u.lastDeviceId || u.latestDeviceId || u.latestDeviceID);
  const theme = normalizeThemePreference(u.theme, "system");
  return {
    ...u,
    userId,
    fullName,
    email,
    username,
    avatarUrl,
    avatarData,
    avatarDriveFileId,
    avatarRemoved,
    lastDeviceId,
    latestDeviceId: lastDeviceId,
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

export function createFirestoreBackend({ firestoreOps, nowFn = () => Date.now() }) {
  if (!firestoreOps) throw new Error("firestoreOps adapter is required.");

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
    // 1. FIREBASE AUTH EMAIL / PASSWORD REGISTRATION & LOGIN SYNC
    // -----------------------------------------------------------------------
    if (action === "firebase_register") {
      const email = sanitizeEmail(params.email);
      const rawName = clampString(String(params.fullName || params.displayName || "").trim(), 120);
      const fallbackName = String(email.split("@")[0] || "User")
        .replace(/[._-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120) || "User";
      const fullName = rawName.length >= 2 ? rawName : fallbackName;
      const firebaseUid = clampString(String(params.firebaseUid || params.uid || "").trim(), 128);
      const emailVerified = parseBool(params.emailVerified);
      const theme = normalizeThemePreference(params.theme, "system");
      const subId = getSubscriptionIdFromPayload(params);
      const now = nowFn();
      const istNow = formatIST(new Date(now));

      if (!isValidEmail(email)) {
        return { success: false, code: "INVALID_EMAIL", message: "Enter a valid email address." };
      }

      const existing = await firestoreOps.queryWhereEq("users", "email", email);
      if (existing.length > 0) {
        const existingDoc = existing[0];
        const rawExisting = existingDoc.data || {};
        const normExisting = normalizeUserData(existingDoc.id, rawExisting);
        const sessionToken = generateToken("sess");
        const resolvedName = clampString(
          cleanLegacyString(rawExisting.fullName || rawExisting.name) || fullName,
          120
        );
        const resolvedUsername =
          sanitizeUsername(normExisting.username) ||
          (await generateUniqueUsername("", resolvedName, email, existingDoc.id));
        const resolvedPasswordHash = String(rawExisting.passwordHash || "").trim() || `firebase_auth$${randomHex(16)}`;
        const resolvedLastDeviceId = subId || normExisting.lastDeviceId;
        const mergePatch = {
          userId: existingDoc.id,
          fullName: resolvedName,
          email,
          username: resolvedUsername,
          passwordHash: resolvedPasswordHash,
          avatarUrl: sanitizeSafeHttpsUrl(normExisting.avatarUrl),
          avatarData: normExisting.avatarRemoved ? "" : (normExisting.avatarData || ""),
          avatarRemoved: Boolean(normExisting.avatarRemoved),
          avatarDriveFileId: normExisting.avatarDriveFileId || "",
          theme: normExisting.theme,
          lastDeviceId: resolvedLastDeviceId,
          latestDeviceId: resolvedLastDeviceId,
          sessionToken,
          emailVerified,
          failedLoginCount: 0,
          loginLockedUntilMs: 0,
          updatedAt: istNow
        };
        if (firebaseUid) mergePatch.firebaseUid = firebaseUid;
        if (!cleanLegacyString(rawExisting.authProvider)) mergePatch.authProvider = "password";

        await upsertMergeDoc("users", existingDoc.id, mergePatch);
        const { purgedCount } = await purgeExpiredTrashNotes(existingDoc.id, { migrateLegacy: true });

        return {
          success: true,
          message: "Account linked! Please verify your email from the link sent to your inbox.",
          data: {
            userId: existingDoc.id,
            fullName: resolvedName,
            email,
            username: resolvedUsername,
            sessionToken,
            theme: normExisting.theme,
            avatarUrl: normExisting.avatarUrl,
            avatarRemoved: Boolean(normExisting.avatarRemoved),
            avatarDriveFileId: normExisting.avatarDriveFileId || "",
            lastDeviceId: resolvedLastDeviceId,
            latestDeviceId: resolvedLastDeviceId,
            emailVerified,
            isNewUser: false,
            purgedCount
          }
        };
      }

      const userId = `USR_${randomHex(8).toUpperCase()}`;
      const sessionToken = generateToken("sess");
      const username = await generateUniqueUsername("", fullName, email, userId);

      const newUserDoc = {
        userId,
        fullName,
        email,
        username,
        passwordHash: `firebase_auth$${randomHex(16)}`,
        sessionToken,
        theme,
        avatarUrl: "",
        lastDeviceId: subId || "",
        latestDeviceId: subId || "",
        authProvider: "password",
        emailVerified,
        createdAt: istNow,
        updatedAt: istNow,
        failedLoginCount: 0,
        loginLockedUntilMs: 0
      };
      if (firebaseUid) newUserDoc.firebaseUid = firebaseUid;

      await upsertMergeDoc("users", userId, newUserDoc);

      return {
        success: true,
        message: "Account created! Check your inbox/spam folder and click the verification link.",
        data: {
          userId,
          fullName,
          email,
          username,
          sessionToken,
          theme,
          avatarUrl: "",
          lastDeviceId: subId || "",
          latestDeviceId: subId || "",
          emailVerified,
          isNewUser: true,
          purgedCount: 0
        }
      };
    }

    if (action === "firebase_login") {
      const email = sanitizeEmail(params.email);
      if (!isValidEmail(email)) {
        return { success: false, code: "INVALID_EMAIL", message: "Enter a valid email address." };
      }

      const rawDisplayName = clampString(String(params.fullName || params.displayName || "").trim(), 120);
      const fallbackName = String(email.split("@")[0] || "User")
        .replace(/[._-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120) || "User";
      const firebaseUid = clampString(String(params.firebaseUid || params.uid || "").trim(), 128);
      const emailVerified = parseBool(params.emailVerified);
      const incomingTheme = normalizeThemePreference(params.theme, "system");
      const subId = getSubscriptionIdFromPayload(params);
      const now = nowFn();
      const istNow = formatIST(new Date(now));
      const sessionToken = generateToken("sess");

      const existingMatches = await firestoreOps.queryWhereEq("users", "email", email);
      if (existingMatches.length > 0) {
        const existingDoc = existingMatches[0];
        const rawExisting = existingDoc.data || {};
        const normExisting = normalizeUserData(existingDoc.id, rawExisting);
        const existingCustomName = cleanLegacyString(rawExisting.fullName || rawExisting.name);
        const resolvedFullName = clampString(
          existingCustomName && existingCustomName.toLowerCase() !== "user"
            ? existingCustomName
            : rawDisplayName || fallbackName,
          120
        );
        const resolvedUsername =
          sanitizeUsername(normExisting.username) ||
          (await generateUniqueUsername("", resolvedFullName, email, existingDoc.id));
        const resolvedLastDeviceId = subId || normExisting.lastDeviceId;
        const existingPasswordHash = String(rawExisting.passwordHash || "").trim();
        const resolvedPasswordHash = existingPasswordHash || `firebase_auth$${randomHex(16)}`;

        const mergePatch = {
          userId: existingDoc.id,
          fullName: resolvedFullName,
          email,
          username: resolvedUsername,
          passwordHash: resolvedPasswordHash,
          avatarUrl: sanitizeSafeHttpsUrl(normExisting.avatarUrl),
          avatarData: normExisting.avatarRemoved ? "" : (normExisting.avatarData || ""),
          avatarRemoved: Boolean(normExisting.avatarRemoved),
          avatarDriveFileId: normExisting.avatarDriveFileId || "",
          theme: normExisting.theme,
          lastDeviceId: resolvedLastDeviceId,
          latestDeviceId: resolvedLastDeviceId,
          sessionToken,
          emailVerified,
          failedLoginCount: 0,
          loginLockedUntilMs: 0,
          updatedAt: istNow
        };
        if (firebaseUid) mergePatch.firebaseUid = firebaseUid;
        if (!cleanLegacyString(rawExisting.authProvider)) mergePatch.authProvider = "password";

        await upsertMergeDoc("users", existingDoc.id, mergePatch);
        const { purgedCount } = await purgeExpiredTrashNotes(existingDoc.id, { migrateLegacy: true });

        return {
          success: true,
          message: "Signed in successfully.",
          data: {
            userId: existingDoc.id,
            fullName: resolvedFullName,
            email,
            username: resolvedUsername,
            sessionToken,
            theme: normExisting.theme,
            avatarUrl: normExisting.avatarUrl,
            avatarRemoved: Boolean(normExisting.avatarRemoved),
            avatarDriveFileId: normExisting.avatarDriveFileId || "",
            lastDeviceId: resolvedLastDeviceId,
            latestDeviceId: resolvedLastDeviceId,
            emailVerified,
            isNewUser: false,
            purgedCount
          }
        };
      }

      const userId = `USR_${randomHex(8).toUpperCase()}`;
      const fullName = rawDisplayName || fallbackName;
      const username = await generateUniqueUsername("", fullName, email, userId);
      const newUserDoc = {
        userId,
        fullName,
        email,
        username,
        passwordHash: `firebase_auth$${randomHex(16)}`,
        avatarUrl: "",
        theme: incomingTheme,
        lastDeviceId: subId,
        latestDeviceId: subId,
        sessionToken,
        authProvider: "password",
        emailVerified,
        failedLoginCount: 0,
        loginLockedUntilMs: 0,
        createdAt: istNow,
        updatedAt: istNow
      };
      if (firebaseUid) newUserDoc.firebaseUid = firebaseUid;

      await upsertMergeDoc("users", userId, newUserDoc);

      return {
        success: true,
        message: "Signed in successfully.",
        data: {
          userId,
          fullName,
          email,
          username,
          sessionToken,
          theme: incomingTheme,
          avatarUrl: "",
          lastDeviceId: subId,
          latestDeviceId: subId,
          emailVerified,
          isNewUser: true,
          purgedCount: 0
        }
      };
    }

    // -----------------------------------------------------------------------
    // 2. LEGACY FIRESTORE LOGIN / LOGOUT / SESSION CHECK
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
      if (pwCheck.firebaseManaged) {
        return {
          success: false,
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password."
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
      const nextLastDeviceId = subId || normUser.lastDeviceId;
      const patch = {
        sessionToken,
        failedLoginCount: 0,
        loginLockedUntilMs: 0,
        lastDeviceId: nextLastDeviceId,
        latestDeviceId: nextLastDeviceId,
        avatarUrl: sanitizeSafeHttpsUrl(normUser.avatarUrl),
        avatarData: normUser.avatarRemoved ? "" : (normUser.avatarData || ""),
        avatarRemoved: Boolean(normUser.avatarRemoved),
        avatarDriveFileId: normUser.avatarDriveFileId || "",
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
          avatarRemoved: Boolean(normUser.avatarRemoved),
          avatarDriveFileId: normUser.avatarDriveFileId || "",
          lastDeviceId: nextLastDeviceId,
          latestDeviceId: nextLastDeviceId,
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
      const incomingTheme = normalizeThemePreference(params.theme, "system");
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
        const resolvedAvatarUrl = normExisting.avatarRemoved
          ? ""
          : (normExisting.avatarUrl || googleAvatarUrl);
        const resolvedAvatarDriveFileId = normExisting.avatarRemoved
          ? ""
          : (normExisting.avatarDriveFileId || extractAvatarDriveFileId(resolvedAvatarUrl));
        const resolvedLastDeviceId = subId || normExisting.lastDeviceId;
        const existingPasswordHash = String(rawExisting.passwordHash || "").trim();
        const resolvedPasswordHash = existingPasswordHash || `google_oauth_only$${randomHex(16)}`;

        const mergePatch = {
          userId: existingDoc.id,
          fullName: resolvedFullName,
          email,
          username: resolvedUsername,
          passwordHash: resolvedPasswordHash,
          avatarUrl: sanitizeSafeHttpsUrl(resolvedAvatarUrl),
          avatarData: normExisting.avatarRemoved ? "" : (normExisting.avatarData || ""),
          avatarRemoved: Boolean(normExisting.avatarRemoved),
          avatarDriveFileId: resolvedAvatarDriveFileId,
          theme: normExisting.theme,
          lastDeviceId: resolvedLastDeviceId,
          latestDeviceId: resolvedLastDeviceId,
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
            avatarRemoved: Boolean(normExisting.avatarRemoved),
            avatarDriveFileId: resolvedAvatarDriveFileId,
            lastDeviceId: resolvedLastDeviceId,
            latestDeviceId: resolvedLastDeviceId,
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
        lastDeviceId: subId,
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
          lastDeviceId: subId,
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
      const resolvedDeviceId = String(u.lastDeviceId || u.latestDeviceId || "");
      return {
        success: true,
        data: {
          valid: true,
          userId: check.userDoc.id,
          fullName: String(u.fullName || "User"),
          email: String(u.email || ""),
          username: String(u.username || ""),
          avatarUrl: sanitizeAvatarFieldValue(u.avatarUrl),
          avatarRemoved: Boolean(u.avatarRemoved),
          avatarDriveFileId: u.avatarDriveFileId || "",
          theme: normalizeThemePreference(u.theme, "system"),
          lastDeviceId: resolvedDeviceId,
          latestDeviceId: resolvedDeviceId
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
    // 3. PROFILE, EMAIL SYNC, THEME, PASSWORD & ACCOUNT DELETION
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
          code: "EMAIL_LINK_REQUIRED",
          message: "Please confirm your new email address via the verification link sent to your new inbox."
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
          avatarUrl: sanitizeAvatarFieldValue(u.avatarUrl),
          avatarRemoved: Boolean(u.avatarRemoved),
          avatarDriveFileId: u.avatarDriveFileId || "",
          theme: normalizeThemePreference(u.theme, "system")
        }
      };
    }

    if (action === "sync_verified_email") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const userDoc = check.userDoc;
      const newEmail = sanitizeEmail(params.newEmail || params.email);
      const emailVerified = params.emailVerified !== undefined ? parseBool(params.emailVerified) : true;
      if (!isValidEmail(newEmail)) {
        return { success: false, code: "INVALID_EMAIL", message: "Enter a valid email address." };
      }

      const existing = await firestoreOps.queryWhereEq("users", "email", newEmail);
      if (existing.some((item) => item.id !== userDoc.id)) {
        return { success: false, code: "EMAIL_EXISTS", message: "This email is already used by another account." };
      }

      const currentEmail = sanitizeEmail(userDoc.data.email);
      const resolvedName = String(userDoc.data.fullName || "User").trim() || "User";
      if (currentEmail !== newEmail || parseBool(userDoc.data.emailVerified) !== emailVerified) {
        await firestoreOps.updateDocById("users", userDoc.id, {
          email: newEmail,
          emailVerified,
          updatedAt: formatIST(new Date(nowFn()))
        });
        if (currentEmail !== newEmail) {
          await syncOwnerNameInShares(userDoc.id, resolvedName, newEmail);
        }
      }

      return {
        success: true,
        message: "Email address synced.",
        data: {
          userId: userDoc.id,
          fullName: resolvedName,
          email: newEmail,
          username: String(userDoc.data.username || ""),
          avatarUrl: sanitizeAvatarFieldValue(userDoc.data.avatarUrl),
          avatarRemoved: Boolean(userDoc.data.avatarRemoved),
          avatarDriveFileId: userDoc.data.avatarDriveFileId || "",
          theme: normalizeThemePreference(userDoc.data.theme, "system"),
          emailVerified
        }
      };
    }

    if (action === "set_theme") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      const theme = normalizeThemePreference(params.theme, "system");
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

    async function cascadeDeleteUserData(uid, targetEmail) {
      const ownedNotes = await queryUserNotes(uid);
      for (const n of ownedNotes) {
        await firestoreOps.deleteDocById("notes", n.id);
      }

      const ownedShares = await firestoreOps.queryWhereEq("shares", "ownerId", uid);
      for (const s of ownedShares) {
        await firestoreOps.deleteDocById("shares", s.id);
      }

      const cleanEmail = sanitizeEmail(targetEmail);
      if (cleanEmail) {
        const collabShares = await firestoreOps.queryWhereArrayContains("shares", "collaboratorEmails", cleanEmail);
        for (const cs of collabShares) {
          const data = cs.data || {};
          const nextCollabs = (Array.isArray(data.collaborators) ? data.collaborators : []).filter(
            (c) => String(c.email || "").toLowerCase() !== cleanEmail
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

      await firestoreOps.deleteDocById("users", uid);
    }

    if (action === "delete_account_verified") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;
      if (!parseBool(params.reauthenticated)) {
        return {
          success: false,
          code: "REAUTH_REQUIRED",
          message: "Please re-verify your identity before deleting your account."
        };
      }

      const uid = check.userDoc.id;
      const targetEmail = String(check.userDoc.data.email || "").trim().toLowerCase();
      await cascadeDeleteUserData(uid, targetEmail);
      return { success: true, message: "Your account and notes have been permanently deleted." };
    }

    if (action === "delete_account") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const uid = check.userDoc.id;
      const u = check.userDoc.data;
      const identifier = String(params.email || "").trim().toLowerCase();
      const password = String(params.password || "");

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

      const targetEmail = String(u.email || "").trim().toLowerCase();
      await cascadeDeleteUserData(uid, targetEmail);
      return { success: true, message: "Your account and notes have been permanently deleted." };
    }

    // -----------------------------------------------------------------------
    // 4. MEDIA / AVATAR UPLOAD (Server upload endpoint removed)
    // -----------------------------------------------------------------------
    if (action === "upload_image") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      return {
        success: false,
        code: "UPLOAD_UNAVAILABLE",
        message: "Photo upload is currently unavailable. Existing photos still load normally."
      };
    }

    if (action === "set_avatar") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const rawData = sanitizeSafeAvatarDataUrl(params.avatarData);
      const rawUrl = sanitizeSafeHttpsUrl(params.avatarUrl);

      if (rawData) {
        await firestoreOps.updateDocById("users", check.userDoc.id, {
          avatarUrl: "",
          avatarURL: "",
          avatar_url: "",
          photoURL: "",
          photoUrl: "",
          avatarData: rawData,
          avatarDriveFileId: "",
          avatarFileId: "",
          avatarRemoved: false,
          updatedAt: formatIST(new Date(nowFn()))
        });
        return {
          success: true,
          message: "Profile photo updated.",
          data: {
            avatarUrl: rawData,
            avatarDriveFileId: "",
            avatarRemoved: false
          }
        };
      }

      if (!rawUrl || rawUrl.length > 512) {
        return {
          success: false,
          code: "INVALID_AVATAR_URL",
          message: "Please provide a valid profile photo URL or image."
        };
      }
      const avatarDriveFileId = cleanLegacyString(
        params.avatarDriveFileId || params.fileId || extractAvatarDriveFileId(rawUrl)
      );
      const rawUserDoc = await firestoreOps.getDocById("users", check.userDoc.id);
      const existingData = rawUserDoc && rawUserDoc.data ? rawUserDoc.data : {};
      const previousAvatarDriveFileId =
        cleanLegacyString(existingData.avatarDriveFileId || existingData.avatarFileId) ||
        extractAvatarDriveFileId(existingData.avatarUrl) ||
        extractAvatarDriveFileId(existingData.avatarURL) ||
        extractAvatarDriveFileId(existingData.avatar_url) ||
        "";

      await firestoreOps.updateDocById("users", check.userDoc.id, {
        avatarUrl: rawUrl,
        avatarURL: rawUrl,
        avatar_url: rawUrl,
        avatarData: "",
        avatarDriveFileId,
        avatarFileId: avatarDriveFileId,
        previousAvatarDriveFileId:
          previousAvatarDriveFileId && previousAvatarDriveFileId !== avatarDriveFileId
            ? previousAvatarDriveFileId
            : "",
        avatarRemoved: false,
        updatedAt: formatIST(new Date(nowFn()))
      });

      return {
        success: true,
        message: "Profile photo updated.",
        data: {
          avatarUrl: rawUrl,
          avatarDriveFileId,
          previousAvatarDriveFileId:
            previousAvatarDriveFileId && previousAvatarDriveFileId !== avatarDriveFileId
              ? previousAvatarDriveFileId
              : "",
          avatarRemoved: false
        }
      };
    }

    if (action === "remove_avatar") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      const rawUserDoc = await firestoreOps.getDocById("users", check.userDoc.id);
      const rawData = rawUserDoc && rawUserDoc.data ? rawUserDoc.data : {};
      const removedDriveFileId =
        cleanLegacyString(rawData.avatarDriveFileId || rawData.avatarFileId) ||
        extractAvatarDriveFileId(rawData.avatarUrl) ||
        extractAvatarDriveFileId(rawData.avatarURL) ||
        extractAvatarDriveFileId(rawData.avatar_url) ||
        extractAvatarDriveFileId(rawData.photoURL) ||
        extractAvatarDriveFileId(rawData.photoUrl) ||
        cleanLegacyString(params.avatarDriveFileId) ||
        extractAvatarDriveFileId(params.fileId);

      await firestoreOps.updateDocById("users", check.userDoc.id, {
        avatarUrl: "",
        avatarURL: "",
        avatar_url: "",
        photoURL: "",
        photoUrl: "",
        avatarData: "",
        avatarDriveFileId: "",
        avatarFileId: "",
        previousAvatarDriveFileId: "",
        avatarRemoved: true,
        updatedAt: formatIST(new Date(nowFn()))
      });
      return {
        success: true,
        message: "Profile photo removed.",
        data: {
          avatarUrl: "",
          avatarRemoved: true,
          avatarDriveFileId: "",
          removedDriveFileId
        }
      };
    }

    if (action === "upload_media") {
      const check = await requireValidSession(params.userId, params.sessionToken);
      if (!check.ok) return check.response;

      return {
        success: false,
        code: "UPLOAD_UNAVAILABLE",
        message: "Photo upload is currently unavailable. Existing photos still load normally."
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
        avatarRemoved: Boolean(u.avatarRemoved),
        avatarDriveFileId: u.avatarDriveFileId || "",
        theme: u.theme,
        lastDeviceId: u.lastDeviceId || u.latestDeviceId || "",
        latestDeviceId: u.lastDeviceId || u.latestDeviceId || ""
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
      const storedUserDevice = String(check.userDoc.data.lastDeviceId || check.userDoc.data.latestDeviceId || "");
      const resolvedSub = incomingSub || storedUserDevice;

      if (incomingSub && incomingSub !== storedUserDevice) {
        await firestoreOps.updateDocById("users", uid, { lastDeviceId: incomingSub, latestDeviceId: incomingSub });
      }

      const cleanTitle = clampString(String(params.title || "").trim(), 500);
      const cleanContent = clampString(params.content || "", 100000);
      const cleanAttachments = clampString(params.attachments || "", 20000);
      if (!cleanTitle && !cleanContent.trim() && !cleanAttachments.trim()) {
        return { success: false, code: "EMPTY_NOTE", message: "Note must have a title, content, or attachment." };
      }

      const noteDoc = {
        Note_ID: noteId,
        User_ID: uid,
        Title: cleanTitle,
        Category: clampString(String(params.category || "General").trim() || "General", 300),
        Content: cleanContent,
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
        Attachments: cleanAttachments,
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
      const storedUserDevice = String(check.userDoc.data.lastDeviceId || check.userDoc.data.latestDeviceId || "");
      const nextSubId = incomingSub || storedUserDevice || existing.Subscription_ID;

      if (incomingSub && incomingSub !== storedUserDevice) {
        await firestoreOps.updateDocById("users", check.userDoc.id, { lastDeviceId: incomingSub, latestDeviceId: incomingSub });
      }

      const patch = {
        Note_ID: existing.Note_ID,
        User_ID: existing.User_ID,
        Status: existing.Status,
        Title:
          params.title !== undefined
            ? clampString(String(params.title || "").trim(), 500)
            : clampString(existing.Title || "", 500),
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
      const storedUserDevice = String(check.userDoc.data.lastDeviceId || check.userDoc.data.latestDeviceId || "");
      const resolvedSub = incomingSub || storedUserDevice || existing.Subscription_ID;
      const istNow = formatIST(new Date(nowFn()));

      if (incomingSub && incomingSub !== storedUserDevice) {
        await firestoreOps.updateDocById("users", check.userDoc.id, { lastDeviceId: incomingSub, latestDeviceId: incomingSub });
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
      await firestoreOps.updateDocById("users", uid, { lastDeviceId: subId, latestDeviceId: subId });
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
          lastDeviceId: subId,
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
      const nextTitle = clampString(
        params.title !== undefined ? String(params.title || "").trim() : String(normNote.Title || "").trim(),
        500
      );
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
      const nextTitle = clampString(
        params.title !== undefined ? String(params.title || "").trim() : String(normNote.Title || "").trim(),
        500
      );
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
