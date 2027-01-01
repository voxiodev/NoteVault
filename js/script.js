// =========================================================================
// NoteVault Client — Firebase Authentication + Cloud Firestore
// =========================================================================
import SheetKeepAuth from "./auth-session.js?v=165";
import SheetKeepPWA from "./pwa.js?v=160";
import SheetKeepUtils from "./workspace-utils.js?v=162";
import SheetKeepThemes from "./note-backgrounds.js?v=160";

if (typeof window !== "undefined") {
  window.SheetKeepAuth = SheetKeepAuth;
  window.SheetKeepPWA = SheetKeepPWA;
  window.SheetKeepUtils = SheetKeepUtils;
  window.SheetKeepThemes = SheetKeepThemes;
}

// Dark & Light bento color themes mapped 1:1 to backend ALLOWED_COLORS
const NOTE_COLORS = [
  {
    key: "white",
    label: "Slate",
    swatch: "#64748B",
    accent: "#64748B",
    bg: "#151B2B",
    surface: "linear-gradient(180deg, rgba(100,116,139,0.12) 0%, #151B2B 45%)",
    border: "rgba(148,163,184,0.22)",
    badgeBg: "rgba(148,163,184,0.12)",
    badgeText: "#CBD5E1",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(241,245,249,0.85) 0%, #FFFFFF 45%)",
    lightBorder: "#CBD5E1",
    lightBadgeBg: "#F1F5F9",
    lightBadgeText: "#334155"
  },
  {
    key: "yellow",
    label: "Amber Gold",
    swatch: "#F59E0B",
    accent: "#F59E0B",
    bg: "#181A22",
    surface: "linear-gradient(180deg, rgba(245,158,11,0.16) 0%, #181A22 46%)",
    border: "rgba(245,158,11,0.34)",
    badgeBg: "rgba(245,158,11,0.15)",
    badgeText: "#FCD34D",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(254,243,199,0.75) 0%, #FFFFFF 52%)",
    lightBorder: "#FCD34D",
    lightBadgeBg: "#FEF3C7",
    lightBadgeText: "#92400E"
  },
  {
    key: "mint",
    label: "Emerald Mint",
    swatch: "#10B981",
    accent: "#10B981",
    bg: "#131E24",
    surface: "linear-gradient(180deg, rgba(16,185,129,0.16) 0%, #131E24 46%)",
    border: "rgba(16,185,129,0.34)",
    badgeBg: "rgba(16,185,129,0.15)",
    badgeText: "#6EE7B7",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(209,250,229,0.72) 0%, #FFFFFF 52%)",
    lightBorder: "#6EE7B7",
    lightBadgeBg: "#D1FAE5",
    lightBadgeText: "#065F46"
  },
  {
    key: "sky",
    label: "Cyan Sky",
    swatch: "#06B6D4",
    accent: "#38BDF8",
    bg: "#131C2B",
    surface: "linear-gradient(180deg, rgba(56,189,248,0.15) 0%, #131C2B 46%)",
    border: "rgba(56,189,248,0.32)",
    badgeBg: "rgba(56,189,248,0.15)",
    badgeText: "#7DD3FC",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(224,242,254,0.78) 0%, #FFFFFF 52%)",
    lightBorder: "#7DD3FC",
    lightBadgeBg: "#E0F2FE",
    lightBadgeText: "#075985"
  },
  {
    key: "lavender",
    label: "Violet Indigo",
    swatch: "#8B5CF6",
    accent: "#8B5CF6",
    bg: "#17182B",
    surface: "linear-gradient(180deg, rgba(139,92,246,0.17) 0%, #17182B 46%)",
    border: "rgba(139,92,246,0.34)",
    badgeBg: "rgba(139,92,246,0.16)",
    badgeText: "#C4B5FD",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(237,233,254,0.8) 0%, #FFFFFF 52%)",
    lightBorder: "#C4B5FD",
    lightBadgeBg: "#EDE9FE",
    lightBadgeText: "#5B21B6"
  },
  {
    key: "peach",
    label: "Coral Peach",
    swatch: "#F97316",
    accent: "#FB7185",
    bg: "#1D1824",
    surface: "linear-gradient(180deg, rgba(251,113,133,0.16) 0%, #1D1824 46%)",
    border: "rgba(251,113,133,0.32)",
    badgeBg: "rgba(251,113,133,0.15)",
    badgeText: "#FDA4AF",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(255,228,230,0.78) 0%, #FFFFFF 52%)",
    lightBorder: "#FDA4AF",
    lightBadgeBg: "#FFE4E6",
    lightBadgeText: "#9F1239"
  },
  {
    key: "coral",
    label: "Coral",
    swatch: "#F43F5E",
    accent: "#F43F5E",
    bg: "#211622",
    surface: "linear-gradient(180deg, rgba(244,63,94,0.16) 0%, #211622 46%)",
    border: "rgba(251,113,133,0.34)",
    badgeBg: "rgba(244,63,94,0.15)",
    badgeText: "#FDA4AF",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(255,228,230,0.82) 0%, #FFFFFF 52%)",
    lightBorder: "#FB7185",
    lightBadgeBg: "#FFE4E6",
    lightBadgeText: "#9F1239"
  },
  {
    key: "indigo",
    label: "Dusk Indigo",
    swatch: "#6366F1",
    accent: "#818CF8",
    bg: "#161B2E",
    surface: "linear-gradient(180deg, rgba(99,102,241,0.18) 0%, #161B2E 46%)",
    border: "rgba(129,140,248,0.34)",
    badgeBg: "rgba(99,102,241,0.16)",
    badgeText: "#C7D2FE",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(224,231,255,0.82) 0%, #FFFFFF 52%)",
    lightBorder: "#A5B4FC",
    lightBadgeBg: "#E0E7FF",
    lightBadgeText: "#3730A3"
  }
];

const CATEGORY_DOT_PALETTE = [
  "#6366F1",
  "#10B981",
  "#F59E0B",
  "#38BDF8",
  "#A855F7",
  "#FB7185"
];

// Safe localStorage wrapper with in-memory fallback (iframe safe)
const memStore = new Map();
const safeStorage = {
  get(k) {
    try { const v = window.localStorage.getItem(k); if (v !== null) return v; } catch (e) {}
    return memStore.has(k) ? memStore.get(k) : null;
  },
  set(k, v) {
    memStore.set(k, v);
    try { window.localStorage.setItem(k, v); } catch (e) {}
  },
  remove(k) {
    memStore.delete(k);
    try { window.localStorage.removeItem(k); } catch (e) {}
  }
};

// Strict IST (Asia/Kolkata) Formatter: dd-MM-yyyy hh:mm:ss a
function formatIST(date) {
  const ist = new Date((date || new Date()).getTime() + 5.5 * 3600 * 1000);
  const p = (n) => (n < 10 ? "0" + n : String(n));
  const h24 = ist.getUTCHours();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return p(ist.getUTCDate()) + "-" + p(ist.getUTCMonth() + 1) + "-" + ist.getUTCFullYear() +
    " " + p(h12) + ":" + p(ist.getUTCMinutes()) + ":" + p(ist.getUTCSeconds()) + " " + ampm;
}

function startISTClock() {
  const deskEl = document.getElementById("ist-clock-desktop");
  const mobEl = document.getElementById("ist-clock-mobile");
  if (!deskEl && !mobEl) return;
  const tick = () => {
    const full = formatIST(new Date());
    if (deskEl) deskEl.textContent = full;
    if (mobEl) mobEl.textContent = full.split(" ").slice(1).join(" ");
  };
  tick();
  setInterval(tick, 1000);
}

// =========================================================================
// TOP-RIGHT FLOATING NOTIFICATION SYSTEM (DARK THEME)
// =========================================================================
const notifTimers = new Map();
function dismissNotification(id) {
  const t = notifTimers.get(id);
  if (t) { clearTimeout(t); notifTimers.delete(id); }
  const el = document.getElementById(id);
  if (el && el.parentNode) el.parentNode.removeChild(el);
}

const FORBIDDEN_UI_TERMS_RE =
  /google\s*apps\s*script|apps\s*script|google\s*sheets?|spreadsheet|google\s*drive|\bdrive\b|base64|subscription[_\s]*id|code\.gs|redeploy/i;

function sanitizeStealthText(text, fallback) {
  const raw = String(text === undefined || text === null ? "" : text).trim();
  const safeFallback = String(fallback || "Something went wrong. Please try again.");
  if (!raw) return "";
  if (FORBIDDEN_UI_TERMS_RE.test(raw)) {
    console.error("[Internal detail hidden from UI]:", raw);
    return safeFallback;
  }
  return raw;
}

function formatUploadErrorForUi(err) {
  const code = String((err && err.code) || "").trim().toUpperCase();
  const status = Number((err && err.status) || 0);
  const rawMsg = String((err && err.message) || "").trim();

  if (code === "UPLOAD_NOT_CONFIGURED") {
    return "Cloud photo storage is not configured on this server (missing hosting environment variables).";
  }
  if (code === "STORAGE_QUOTA_EXCEEDED") {
    return "Photo storage auth needs OAuth2 credentials on this server (Service Account has no quota for personal folders).";
  }
  if (code === "INVALID_SERVICE_ACCOUNT") {
    return "Photo storage login token is invalid or expired on this server. Check your hosting credentials.";
  }
  if (code === "INVALID_PRIVATE_KEY") {
    return "Photo storage key format is invalid in your hosting environment variables.";
  }
  if (code === "DRIVE_API_DISABLED") {
    return "Photo storage API is disabled for this project in Google Cloud Console.";
  }
  if (code === "FOLDER_ACCESS_DENIED") {
    return "Photo storage folder could not be accessed (HTTP " + (status || 403) + "). Check folder ID and permissions.";
  }
  if (code === "FORBIDDEN_ORIGIN") {
    return "Upload was blocked due to a domain mismatch. Reload the app and try again.";
  }
  if (code === "UNAUTHORIZED") {
    return "Your session expired. Please sign out and sign in again to upload.";
  }
  if (code === "AUTH_UNAVAILABLE") {
    return "Could not verify your session right now. Please try again in a moment.";
  }
  if (code === "FILE_TOO_LARGE" || status === 413) {
    return "Image is too large to upload. Please pick a smaller photo.";
  }
  if (code === "INVALID_FILE_TYPE") {
    return "Only valid JPEG, PNG, WebP, or GIF images are allowed.";
  }
  if (code === "UPLOAD_INTERNAL_ERROR") {
    return "Upload server error on this hosting deployment. Check server logs and environment variables.";
  }
  if (status === 404) {
    return "Upload endpoint was not found on this deployment (HTTP 404).";
  }
  if (status === 504) {
    return "Upload timed out on the server (HTTP 504). Please try again.";
  }
  if (/failed to fetch|networkerror|load failed/i.test(rawMsg)) {
    return "Network error while uploading. Check your internet connection and try again.";
  }
  if (rawMsg && !FORBIDDEN_UI_TERMS_RE.test(rawMsg)) {
    return rawMsg;
  }
  return status
    ? "Photo upload failed (HTTP " + status + "). Check hosting environment variables and try again."
    : "Something went wrong. Please try again.";
}

function getSafeImageSrc(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https:\/\/[^\s]+$/i.test(s) && s.length <= 1024) return s;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) return s;
  return "";
}

function getSafeAudioSrc(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https:\/\/[^\s]+$/i.test(s) && s.length <= 1024) return s;
  if (/^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+$/i.test(s)) return s;
  return "";
}

function getAttachmentFileId(att) {
  if (!att || typeof att !== "object") return "";
  const raw = att.fileId || att.driveFileId || att.url || att.webViewLink || "";
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.extractDriveFileId === "function") {
    return window.SheetKeepUtils.extractDriveFileId(raw);
  }
  const s = String(raw || "").trim();
  if (/^[A-Za-z0-9_-]{5,128}$/.test(s)) return s;
  const qm = s.match(/[?&]id=([A-Za-z0-9_-]{5,128})/);
  if (qm && qm[1]) return qm[1];
  const pm = s.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]{5,128})/);
  if (pm && pm[1]) return pm[1];
  return "";
}

function getAttachmentMediaKind(att) {
  if (!att || typeof att !== "object") return "image";
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeMediaKind === "function") {
    return window.SheetKeepUtils.normalizeMediaKind(att.kind || att.mimeType || "image");
  }
  const mime = String(att.mimeType || "").toLowerCase();
  const kind = String(att.kind || "").toLowerCase();
  if (kind === "audio" || mime.startsWith("audio/")) return "audio";
  if (kind === "drawing") return "drawing";
  return "image";
}

function getAttachmentPermanentSrc(att) {
  if (!att || typeof att !== "object") return "";
  const kind = getAttachmentMediaKind(att);
  const fileId = getAttachmentFileId(att);
  if (fileId) {
    if (window.SheetKeepUtils && typeof window.SheetKeepUtils.buildPermanentMediaUrl === "function") {
      return window.SheetKeepUtils.buildPermanentMediaUrl(fileId, kind);
    }
    return kind === "audio"
      ? "https://drive.google.com/uc?export=download&id=" + encodeURIComponent(fileId)
      : "https://lh3.googleusercontent.com/d/" + encodeURIComponent(fileId);
  }
  if (kind === "audio") {
    return getSafeAudioSrc(att.url || att.audioDataUrl || "");
  }
  return getSafeImageSrc(att.url || att.thumbnailDataUrl || "");
}

function serializeAttachmentsForServer(list) {
  if (!Array.isArray(list) || list.length === 0) return "";
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.serializeNoteAttachments === "function") {
    return window.SheetKeepUtils.serializeNoteAttachments(list);
  }
  return "";
}

function getMergedCardAttachments(note, cardMeta) {
  if (note && Array.isArray(note.Attachments)) {
    return note.Attachments
      .map((a) => (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeAttachment === "function"
        ? window.SheetKeepUtils.normalizeAttachment(a) || a
        : a))
      .filter(Boolean);
  }
  return cardMeta && Array.isArray(cardMeta.attachments) ? cardMeta.attachments : [];
}

function notify(type, title, message, durationMs, options) {
  const container = document.getElementById("notification-center");
  const id = "notif_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  const ms = durationMs || (type === "error" ? 4500 : 3500);
  const opts = options && typeof options === "object" ? options : {};
  const cleanTitle = sanitizeStealthText(title, type === "error" ? "Action Failed" : "Notice");
  const cleanMessage = sanitizeStealthText(
    message,
    type === "error" ? "Something went wrong. Please try again." : "Updated."
  );

  while (container.children.length >= 4) {
    dismissNotification(container.firstElementChild.id);
  }

  const palette = type === "success"
    ? { iconBg: "bg-emerald-500/15 border border-emerald-500/30", iconColor: "text-emerald-400", bar: "bg-emerald-400", border: "border-white/[0.12]", path: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>' }
    : type === "error"
      ? { iconBg: "bg-red-500/15 border border-red-500/30", iconColor: "text-red-400", bar: "bg-red-400", border: "border-white/[0.12]", path: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>' }
      : type === "warning"
        ? { iconBg: "bg-amber-500/15 border border-amber-400/35", iconColor: "text-amber-300", bar: "bg-amber-400", border: "border-amber-400/35", path: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>' }
        : { iconBg: "bg-indigo-500/15 border border-indigo-500/30", iconColor: "text-indigo-400", bar: "bg-indigo-400", border: "border-white/[0.12]", path: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>' };

  const card = document.createElement("div");
  card.id = id;
  card.setAttribute("role", type === "error" ? "alert" : "status");
  card.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
  card.className = "notif-enter pointer-events-auto w-full relative overflow-hidden rounded-2xl bg-[#161D2E] border " + palette.border + " shadow-2xl shadow-black/60 p-3.5 flex items-start gap-3";
  if (opts.noteId) {
    card.dataset.reminderNoteId = String(opts.noteId);
  }

  const iconWrap = document.createElement("div");
  iconWrap.className = "h-8 w-8 rounded-xl flex items-center justify-center shrink-0 " + palette.iconBg;
  iconWrap.innerHTML = '<svg class="h-4 w-4 ' + palette.iconColor + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + palette.path + '</svg>';

  const textWrap = document.createElement("div");
  textWrap.className = "min-w-0 flex-1 pt-0.5";
  const titleEl = document.createElement("p");
  titleEl.className = "font-display text-xs font-bold text-white leading-tight";
  titleEl.textContent = cleanTitle;
  const msgEl = document.createElement("p");
  msgEl.className = "mt-0.5 text-xs text-slate-300 leading-snug break-words";
  msgEl.textContent = cleanMessage;
  textWrap.appendChild(titleEl);
  textWrap.appendChild(msgEl);

  if (Array.isArray(opts.actions) && opts.actions.length > 0) {
    const actionsRow = document.createElement("div");
    actionsRow.className = "mt-2.5 flex flex-wrap items-center gap-1.5";
    if (opts.actionsLabel) {
      const lbl = document.createElement("span");
      lbl.className = "text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-0.5";
      lbl.textContent = opts.actionsLabel;
      actionsRow.appendChild(lbl);
    }
    opts.actions.forEach((act) => {
      if (!act || !act.label) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = act.variant === "snooze"
        ? "notif-snooze-btn rounded-lg px-2.5 py-1 text-[11px] font-semibold leading-none transition-colors active:scale-95 min-h-[26px]"
        : "rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.12] leading-none transition-colors active:scale-95 min-h-[26px]";
      if (act.ariaLabel) btn.setAttribute("aria-label", act.ariaLabel);
      btn.textContent = act.label;
      btn.addEventListener("click", () => {
        if (typeof act.onClick === "function") act.onClick();
        if (act.dismiss !== false) dismissNotification(id);
      });
      actionsRow.appendChild(btn);
    });
    textWrap.appendChild(actionsRow);
  }

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.className = "rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors shrink-0 -mr-1 -mt-1 min-h-[28px] min-w-[28px] flex items-center justify-center";
  closeBtn.innerHTML = '<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  closeBtn.addEventListener("click", () => dismissNotification(id));

  const bar = document.createElement("span");
  bar.setAttribute("aria-hidden", "true");
  bar.className = "absolute bottom-0 left-0 right-0 h-[2px] " + palette.bar + " opacity-80 " + (ms >= 4000 ? "notif-timer-long" : "notif-timer-short");

  card.appendChild(iconWrap);
  card.appendChild(textWrap);
  card.appendChild(closeBtn);
  card.appendChild(bar);
  container.appendChild(card);

  notifTimers.set(id, setTimeout(() => dismissNotification(id), ms));
}

// =========================================================================
// STATE & API HELPERS (Persistent localStorage + HttpOnly cookie session)
// =========================================================================
let session = null;
let serverApiToken = "";
let localSessionEndpointAvailable = null;
let isAuthLoading = true;
let notes = [];
let sharedWithMe = [];
let ownedSharesMap = new Map();
let activeTab = "notes"; // 'notes' | 'shared' | 'archive' | 'trash' | 'profile'
let selectedNoteIds = new Set();
let selectionLongPressTimer = null;
let selectionLongPressStart = null;
let selectionSuppressClickUntil = 0;
let selectionModalTarget = false;
let selectedTags = [];
let tagMatchMode = "any"; // 'any' | 'all'
let selectedColor = "white";
let selectedPinned = false;
let selectedReminderAt = "";
let composerReminderOpen = false;
let editColor = "white";
let editBackground = "none";
let customGradientPanelOpen = false;
let lastCustomGradientKey = "grad:#6366f1:#ec4899:135";
let bgServerSyncTimer = null;
let editFontSize = 15;
let editHistory = [];
let editHistoryIndex = -1;
let editHistoryApplying = false;
let editHistoryInputTimer = null;
let editAttachments = [];
let editChecklistMode = false;
let editChecklistItems = [];
let editInitialSnapshot = "";
let editActiveSheet = "";
let editPinned = false;
let editReminderAt = "";
let editReminderRepeat = "none";
let editReminderOpen = false;
let editReminderSource = "none";
let editReminderView = "sheet";
let editReminderDraftDate = "";
let editReminderDraftTime = "";
let editReminderDraftRepeat = "none";
let editReminderOpenMenu = "";
let editReminderCustomDateVisible = false;
let editReminderCustomTimeVisible = false;
let editReminderCustomRepeatVisible = false;
let reminderCheckTimer = null;
let lastReminderUrgencySig = "";
const REMINDER_CHECK_INTERVAL_MS = 15000;
let sortableInstance = null;
let sortableEnabled = false;
let sortableGridRef = null;
let sortableWholeCardMode = false;
let isNoteDragging = false;
let selectionAutoAddedNoteId = "";
let notesMasonryRaf = 0;
let notesMasonryResizeObserver = null;
let notesMasonryObservedGrid = null;
let notesMasonryListenersBound = false;
let reorderTimer = null;
let isEditingProfile = false;
let isComposerExpanded = false;
let currentTheme = "system";
let systemThemeMediaQuery = null;
let shareModalNote = null;
let shareModalData = null;
let shareCopyResetTimer = null;
let publicShareToken = "";
let publicShareData = null;
let isHandlingRemoteLogout = false;
let sessionCheckTimer = null;
let lastSessionCheckAt = 0;
let sessionCheckInFlight = false;
let sessionCheckSupportsAction = true;
const SESSION_CHECK_INTERVAL_MS = 15000;
const SESSION_CHECK_MIN_GAP_MS = 5000;
const AUTO_SYNC_INTERVAL_MS = 60000;
let autoSyncTimer = null;
let backgroundSyncInFlight = false;
let lastBackgroundSyncAt = 0;
const PUBLIC_AUTH_ACTIONS = new Set([
  "login",
  "firebase_login",
  "firebase_register",
  "google_login",
  "signup",
  "logout",
  "get_public_share",
  "edit_public_share",
  "health"
]);
let mutationEpoch = 0;
let avatarMutationEpoch = 0;

function getAvatarDriveFileIdCandidate(avatarUrl, explicitId) {
  const rawExplicit = String(explicitId || "").trim();
  if (/^[A-Za-z0-9_-]{10,120}$/.test(rawExplicit)) {
    return rawExplicit;
  }
  const rawUrl = String(avatarUrl || "").trim();
  if (!rawUrl || !/^https:\/\/(drive\.google\.com|docs\.google\.com|lh3\.googleusercontent\.com)\//i.test(rawUrl)) {
    return "";
  }
  const lh3 = rawUrl.match(/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,120})/i);
  if (lh3 && lh3[1]) return lh3[1];
  const drive = rawUrl.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]{10,120})/i);
  if (drive && drive[1]) return drive[1];
  const queryId = rawUrl.match(/[?&]id=([A-Za-z0-9_-]{10,120})/i);
  if (queryId && queryId[1]) return queryId[1];
  return "";
}
const pendingAdds = new Map(); // tempId -> Promise<string realNoteId>
const resolvedTempIds = new Map(); // tempId -> realNoteId

function getAppBaseUrl() {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.resolveAppBaseUrl === "function") {
    return window.SheetKeepUtils.resolveAppBaseUrl(window.location);
  }
  if (!window.location || !window.location.origin || window.location.origin === "null") {
    return "./";
  }
  let pathname = String(window.location.pathname || "/");
  pathname = pathname.replace(/\/share\/[A-Za-z0-9_-]{12,128}\/?$/, "/");
  pathname = pathname.replace(/\/[^/]+\.html$/i, "/");
  if (!pathname.startsWith("/")) pathname = "/" + pathname;
  if (!pathname.endsWith("/")) pathname += "/";
  return window.location.origin + pathname;
}

function resolveRelativeAppUrl(relativePath) {
  const clean = String(relativePath || "").replace(/^\/+/, "");
  try {
    return new URL("./" + clean, getAppBaseUrl()).toString();
  } catch (e) {
    return "./" + clean;
  }
}

async function fetchJsonWithTimeout(url, options, timeoutMs) {
  const ms = Number(timeoutMs) > 0 ? Number(timeoutMs) : 15000;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timerId = controller ? setTimeout(() => controller.abort(), ms) : null;
  try {
    const fetchOpts = Object.assign({}, options || {});
    if (controller) fetchOpts.signal = controller.signal;
    const res = await fetch(url, fetchOpts);
    const text = await res.text();
    const trimmed = String(text || "").trim();
    const isHtml = trimmed.startsWith("<");
    let json = null;
    if (isHtml) {
      json = { success: false, message: "Unable to connect right now. Please try again." };
      return { ok: false, status: res.status, isHtml: true, json };
    }
    try {
      json = trimmed ? JSON.parse(trimmed) : {};
    } catch (parseErr) {
      json = { success: false, message: "Unexpected response from server." };
    }
    return { ok: res.ok, status: res.status, isHtml: false, json };
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

function isUnauthorizedSessionResponse(res) {
  if (window.SheetKeepAuth && typeof window.SheetKeepAuth.isUnauthorizedSessionResponse === "function") {
    return window.SheetKeepAuth.isUnauthorizedSessionResponse(res);
  }
  if (!res || res.success !== false) return false;
  const code = String(res.code || "").trim().toUpperCase();
  if (code === "SESSION_REPLACED" || code === "UNAUTHORIZED") return true;
  return /unauthorized|invalid session|another device/i.test(String(res.message || ""));
}

function shouldHandleAuthFailureForRequest(params, data) {
  if (!session || isHandlingRemoteLogout || !params) return false;
  const action = String(params.action || "").trim().toLowerCase();
  if (PUBLIC_AUTH_ACTIONS.has(action) || action === "delete_account" || action === "delete_account_verified") return false;
  const reqUserId = String(params.userId || "").trim();
  const reqToken = String(params.sessionToken || "").trim();
  if (!reqUserId || !reqToken) return false;
  if (reqUserId !== session.userId || reqToken !== session.sessionToken) return false;
  return isUnauthorizedSessionResponse(data);
}

function stopSessionWatcher() {
  if (sessionCheckTimer) {
    clearInterval(sessionCheckTimer);
    sessionCheckTimer = null;
  }
}

function handleRemoteSessionInvalidated(res) {
  if (!session || isHandlingRemoteLogout) return;
  isHandlingRemoteLogout = true;
  const customMsg =
    res && typeof res.message === "string" && /another device/i.test(res.message)
      ? "Your account was signed in on another device."
      : "Your account was signed in on another device. Please sign in again.";
  logoutUser({ explicit: true, silentToast: true, skipRemoteLogout: true });
  notify("info", "Signed Out", customMsg);
}

async function verifyActiveSessionNow(force) {
  if (!session || isHandlingRemoteLogout) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  if (sessionCheckInFlight) return;
  const now = Date.now();
  if (!force && now - lastSessionCheckAt < SESSION_CHECK_MIN_GAP_MS) return;

  const snapshotUserId = session.userId;
  const snapshotToken = session.sessionToken;
  const startAvatarEpoch = avatarMutationEpoch;
  sessionCheckInFlight = true;
  lastSessionCheckAt = now;
  try {
    let res;
    if (sessionCheckSupportsAction) {
      res = await apiGet({
        action: "check_session",
        userId: snapshotUserId,
        sessionToken: snapshotToken
      });
      const errMsg = res && typeof res.message === "string" ? res.message.toLowerCase() : "";
      if (
        res &&
        res.success === false &&
        (res.code === "UNSUPPORTED_ACTION" || errMsg.includes("unsupported get action: check_session"))
      ) {
        sessionCheckSupportsAction = false;
        res = await apiGet({
          action: "fetch",
          userId: snapshotUserId,
          sessionToken: snapshotToken
        });
      }
    } else {
      res = await apiGet({
        action: "fetch",
        userId: snapshotUserId,
        sessionToken: snapshotToken
      });
    }
    if (
      res &&
      res.success &&
      session &&
      session.userId === snapshotUserId &&
      session.sessionToken === snapshotToken
    ) {
      const serverProfile =
        res.data && !Array.isArray(res.data) && typeof res.data === "object"
          ? Object.assign({}, res.data)
          : {
              fullName: res.fullName,
              email: res.email,
              username: res.username,
              avatarUrl: res.avatarUrl,
              avatarRemoved: res.avatarRemoved,
              avatarDriveFileId: res.avatarDriveFileId,
              theme: res.theme
            };
      if (avatarMutationEpoch !== startAvatarEpoch) {
        delete serverProfile.avatarUrl;
        delete serverProfile.avatarRemoved;
        delete serverProfile.avatarDriveFileId;
      }
      if (typeof applyServerIdentityToSession === "function") {
        applyServerIdentityToSession(serverProfile, {
          persistCookie: true,
          syncUI: true,
          preserveInputs: activeProfileSubpage === "profile-details-modal"
        });
      }
      if (
        window.NoteVaultBackend &&
        typeof window.NoteVaultBackend.syncVerifiedEmailIfChanged === "function"
      ) {
        window.NoteVaultBackend.syncVerifiedEmailIfChanged(session)
          .then((syncRes) => {
            if (syncRes && syncRes.success && !syncRes.unchanged && syncRes.data && session) {
              applyServerIdentityToSession(syncRes.data, {
                persistCookie: true,
                syncUI: true,
                preserveInputs: activeProfileSubpage === "profile-details-modal"
              });
            }
          })
          .catch(() => {});
      }
    }
    if (
      session &&
      session.userId === snapshotUserId &&
      session.sessionToken === snapshotToken &&
      isUnauthorizedSessionResponse(res)
    ) {
      handleRemoteSessionInvalidated(res);
    }
  } catch (_) {
    // Ignore transient network errors so offline devices remain usable
  } finally {
    sessionCheckInFlight = false;
  }
}

function startSessionWatcher() {
  stopSessionWatcher();
  lastSessionCheckAt = Date.now();
  sessionCheckTimer = setInterval(() => {
    if (!session || isHandlingRemoteLogout) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    verifyActiveSessionNow(false);
  }, SESSION_CHECK_INTERVAL_MS);
}

function stopAutoSync() {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
}

async function runBackgroundDataSync() {
  if (!session || isHandlingRemoteLogout) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  if (backgroundSyncInFlight || pendingAdds.size > 0 || reorderTimer) return;
  backgroundSyncInFlight = true;
  lastBackgroundSyncAt = Date.now();
  lastSessionCheckAt = lastBackgroundSyncAt;
  try {
    await syncFromSheets(true, false);
  } finally {
    backgroundSyncInFlight = false;
  }
}

function startAutoSync() {
  stopAutoSync();
  lastBackgroundSyncAt = Date.now();
  autoSyncTimer = setInterval(() => {
    runBackgroundDataSync();
  }, AUTO_SYNC_INTERVAL_MS);
}

async function ensureFirestoreBackend() {
  if (typeof window !== "undefined" && window.NoteVaultBackend) {
    if (window.NoteVaultBackend.ready) {
      await window.NoteVaultBackend.ready;
    }
    return window.NoteVaultBackend;
  }
  const mod = await import("./firebase-store.js?v=169");
  const backend = (mod && (mod.NoteVaultBackend || mod.default)) || (typeof window !== "undefined" ? window.NoteVaultBackend : null);
  if (backend && backend.ready) {
    await backend.ready;
  }
  if (!backend) {
    throw new Error("Firestore backend failed to initialize.");
  }
  return backend;
}

function getReadableBackendErrorMessage(err, fallback) {
  const raw = err && err.message ? String(err.message).trim() : "";
  const code = err && err.code ? String(err.code).trim() : "";
  if (/missing or insufficient permissions|permission-denied|permission_denied/i.test(raw) || /permission-denied/i.test(code)) {
    return "Firestore permission denied. Open Firebase Console -> Firestore Database -> Rules for project notevault-250e4 and publish firestore.rules.";
  }
  if (/failed to fetch dynamically imported module|loading chunk/i.test(raw)) {
    return "Could not load Firebase scripts. Check your internet connection or ad-blocker and refresh the page.";
  }
  if (code && raw) {
    return `${fallback} (${code}: ${raw.slice(0, 140)})`;
  }
  if (code) {
    return `${fallback} (${code})`;
  }
  if (raw && raw.length <= 200) {
    return raw;
  }
  return fallback;
}

async function apiGet(params) {
  const backend = await ensureFirestoreBackend();
  const data = (await backend.handleApiGet(params || {})) || { success: false };
  if (shouldHandleAuthFailureForRequest(params, data)) {
    handleRemoteSessionInvalidated(data);
  }
  return data;
}

async function apiPost(params) {
  const payload = params && typeof params === "object" ? params : {};
  const backend = await ensureFirestoreBackend();
  const data = (await backend.handleApiPost(payload)) || { success: false };
  if (shouldHandleAuthFailureForRequest(payload, data)) {
    handleRemoteSessionInvalidated(data);
  }
  return data;
}

function setSyncStatus() {
  // Silent background syncing — no status widget shown in UI
}

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const RAINBOW_CARD_COLORS = {
  red: {
    key: "red",
    label: "Red",
    swatch: "#EF4444",
    accent: "#EF4444",
    bg: "#211419",
    surface: "linear-gradient(180deg, rgba(239,68,68,0.20) 0%, #211419 48%)",
    border: "rgba(248,113,113,0.40)",
    badgeBg: "rgba(239,68,68,0.16)",
    badgeText: "#FCA5A5",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(254,226,226,0.90) 0%, #FFFFFF 54%)",
    lightBorder: "#FCA5A5",
    lightBadgeBg: "#FEE2E2",
    lightBadgeText: "#991B1B"
  },
  orange: {
    key: "orange",
    label: "Orange",
    swatch: "#F97316",
    accent: "#F97316",
    bg: "#211813",
    surface: "linear-gradient(180deg, rgba(249,115,22,0.20) 0%, #211813 48%)",
    border: "rgba(251,146,60,0.40)",
    badgeBg: "rgba(249,115,22,0.16)",
    badgeText: "#FDBA74",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(255,237,213,0.92) 0%, #FFFFFF 54%)",
    lightBorder: "#FDBA74",
    lightBadgeBg: "#FFEDD5",
    lightBadgeText: "#9A3412"
  },
  green: {
    key: "green",
    label: "Green",
    swatch: "#22C55E",
    accent: "#22C55E",
    bg: "#122019",
    surface: "linear-gradient(180deg, rgba(34,197,94,0.19) 0%, #122019 48%)",
    border: "rgba(74,222,128,0.38)",
    badgeBg: "rgba(34,197,94,0.16)",
    badgeText: "#86EFAC",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(220,252,231,0.90) 0%, #FFFFFF 54%)",
    lightBorder: "#86EFAC",
    lightBadgeBg: "#DCFCE7",
    lightBadgeText: "#166534"
  },
  blue: {
    key: "blue",
    label: "Blue",
    swatch: "#3B82F6",
    accent: "#3B82F6",
    bg: "#131D2D",
    surface: "linear-gradient(180deg, rgba(59,130,246,0.20) 0%, #131D2D 48%)",
    border: "rgba(96,165,250,0.38)",
    badgeBg: "rgba(59,130,246,0.16)",
    badgeText: "#93C5FD",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(219,234,254,0.92) 0%, #FFFFFF 54%)",
    lightBorder: "#93C5FD",
    lightBadgeBg: "#DBEAFE",
    lightBadgeText: "#1E40AF"
  },
  violet: {
    key: "violet",
    label: "Violet",
    swatch: "#8B5CF6",
    accent: "#8B5CF6",
    bg: "#1C172D",
    surface: "linear-gradient(180deg, rgba(139,92,246,0.22) 0%, #1C172D 48%)",
    border: "rgba(167,139,250,0.40)",
    badgeBg: "rgba(139,92,246,0.18)",
    badgeText: "#DDD6FE",
    lightBg: "#FFFFFF",
    lightSurface: "linear-gradient(180deg, rgba(237,233,254,0.92) 0%, #FFFFFF 54%)",
    lightBorder: "#C4B5FD",
    lightBadgeBg: "#EDE9FE",
    lightBadgeText: "#5B21B6"
  }
};

function getColorObj(key) {
  const cleanKey = String(key || "white").toLowerCase();
  return RAINBOW_CARD_COLORS[cleanKey] || NOTE_COLORS.find((c) => c.key === cleanKey) || NOTE_COLORS[0];
}

function getCategoryDotColor(catName, index) {
  const lower = String(catName || "").toLowerCase();
  if (lower.includes("work") || lower.includes("core")) return "#6366F1";
  if (lower.includes("personal") || lower.includes("home")) return "#10B981";
  if (lower.includes("idea") || lower.includes("startup")) return "#F59E0B";
  if (lower.includes("design") || lower.includes("book")) return "#FB7185";
  if (lower.includes("eng") || lower.includes("dev") || lower.includes("sprint")) return "#38BDF8";
  return CATEGORY_DOT_PALETTE[index % CATEGORY_DOT_PALETTE.length];
}

function normalizeThemeMode(mode) {
  const v = String(mode || "").trim().toLowerCase();
  if (v === "light" || v === "dark" || v === "system") return v;
  return "system";
}

function getSystemResolvedTheme() {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "dark";
}

function resolveEffectiveTheme(mode) {
  const normalized = normalizeThemeMode(mode);
  return normalized === "system" ? getSystemResolvedTheme() : normalized;
}

function ensureSystemThemeListener() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function" || systemThemeMediaQuery) return;
  systemThemeMediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => {
    if (currentTheme === "system" && (session || getPublicShareTokenFromLocation())) {
      applyTheme("system");
    }
  };
  if (typeof systemThemeMediaQuery.addEventListener === "function") {
    systemThemeMediaQuery.addEventListener("change", onChange);
  } else if (typeof systemThemeMediaQuery.addListener === "function") {
    systemThemeMediaQuery.addListener(onChange);
  }
}

function isLightMode() {
  return resolveEffectiveTheme(currentTheme) === "light";
}

function getColorTheme(col) {
  const light = isLightMode();
  return {
    accent: col.accent,
    bg: light ? col.lightBg : col.bg,
    surface: light ? col.lightSurface : col.surface,
    border: light ? col.lightBorder : col.border,
    badgeBg: light ? col.lightBadgeBg : col.badgeBg,
    badgeText: light ? col.lightBadgeText : col.badgeText
  };
}

function renderColorPicker(containerId, activeKey, onPick) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wrap.textContent = "";
  const activeRing = isLightMode()
    ? "ring-2 ring-slate-900 ring-offset-2 ring-offset-white scale-105"
    : "ring-2 ring-white ring-offset-2 ring-offset-[#151B2B] scale-105";
  NOTE_COLORS.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = c.label;
    btn.setAttribute("aria-label", "Color " + c.label);
    btn.style.backgroundColor = c.swatch;
    btn.className =
      "h-5 w-5 sm:h-6 sm:w-6 rounded-full transition-transform hover:scale-110 " +
      (c.key === activeKey ? activeRing : "opacity-80 hover:opacity-100");
    btn.addEventListener("click", () => onPick(c.key));
    wrap.appendChild(btn);
  });
}

function applyComposerSurface() {
  const form = document.getElementById("composer-form");
  const bar = document.getElementById("composer-accent-bar");
  const surf = getColorTheme(getColorObj(selectedColor));
  if (form) {
    form.style.borderColor =
      selectedColor === "white"
        ? (isLightMode() ? "#E2E8F0" : "rgba(255,255,255,0.09)")
        : surf.border;
  }
  if (bar) {
    bar.style.background =
      selectedColor === "white"
        ? "linear-gradient(90deg, #5E5CE6 0%, #7C5CFF 55%, #38BDF8 100%)"
        : surf.accent;
  }
}

function loadNoteMetaOverrides(userId) {
  if (!userId) return {};
  const raw = safeStorage.get("sheetkeep_meta_" + userId);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}

function getNoteMeta(noteId) {
  if (!session || !noteId) return { background: "none", attachments: [] };
  const map = loadNoteMetaOverrides(session.userId);
  const entry = map[noteId];
  if (!entry || typeof entry !== "object") return { background: "none", attachments: [] };
  const out = {
    background: String(entry.background || "none"),
    attachments: Array.isArray(entry.attachments) ? entry.attachments : [],
    reminderRepeat: String(entry.reminderRepeat || "none")
  };
  if (entry.fontSize !== undefined && entry.fontSize !== null) {
    out.fontSize = entry.fontSize;
  }
  return out;
}

function setNoteMeta(noteId, partial) {
  if (!session || !noteId) return;
  const map = loadNoteMetaOverrides(session.userId);
  const current = map[noteId] && typeof map[noteId] === "object" ? map[noteId] : {};
  map[noteId] = Object.assign({ background: "none", attachments: [] }, current, partial || {});
  try {
    safeStorage.set("sheetkeep_meta_" + session.userId, JSON.stringify(map));
  } catch (e) {}
}

function clearNoteMeta(noteId) {
  if (!session || !noteId) return;
  const map = loadNoteMetaOverrides(session.userId);
  if (Object.prototype.hasOwnProperty.call(map, noteId)) {
    delete map[noteId];
    safeStorage.set("sheetkeep_meta_" + session.userId, JSON.stringify(map));
  }
}

function getNormalizedBackgroundKey(raw) {
  const themes = window.SheetKeepThemes;
  if (themes && typeof themes.normalizeBackgroundKey === "function") {
    return themes.normalizeBackgroundKey(raw);
  }
  const s = String(raw || "none").trim();
  return !s || s.toUpperCase() === "N/A" ? "none" : s;
}

function getNoteBackgroundKey(note, meta) {
  const noteHasBg = note && note.Background !== undefined && note.Background !== null;
  if (noteHasBg) {
    const serverNorm = getNormalizedBackgroundKey(note.Background);
    if (serverNorm !== "none" || String(note.Background).toLowerCase() === "none" || String(note.Background).toUpperCase() === "N/A") {
      return serverNorm;
    }
  }
  if (meta && meta.background !== undefined) {
    return getNormalizedBackgroundKey(meta.background);
  }
  return "none";
}

function syncBackgroundToServerRequest(noteId, bgKey) {
  if (!session || !session.userId || !session.sessionToken || !noteId || navigator.onLine === false) return;
  const normBg = getNormalizedBackgroundKey(bgKey);
  resolveServerNoteId(noteId).then((resolvedId) => {
    if (!resolvedId || resolvedId.startsWith("TEMP_")) return;
    apiPost({
      action: "edit",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: resolvedId,
      background: normBg
    }).then((res) => {
      if (res && res.success && res.data && res.data.Background !== undefined) {
        const confirmed = getNormalizedBackgroundKey(res.data.Background);
        setNoteMeta(resolvedId, { background: confirmed });
        notes = notes.map((n) =>
          n.Note_ID === resolvedId ? Object.assign({}, n, { Background: confirmed }) : n
        );
        saveCache();
      }
    }).catch(() => {});
  }).catch(() => {});
}

function syncNoteBackgroundToCacheAndServer(bgKey, options) {
  const opts = options && typeof options === "object" ? options : {};
  const normBg = getNormalizedBackgroundKey(bgKey);
  const noteId = (document.getElementById("edit-id") && document.getElementById("edit-id").value) || "";
  if (!noteId) return normBg;

  const istNow = formatIST(new Date());
  mutationEpoch++;
  setNoteMeta(noteId, { background: normBg });

  const exists = notes.some((n) => n && n.Note_ID === noteId);
  if (exists) {
    notes = notes.map((n) =>
      n && n.Note_ID === noteId
        ? Object.assign({}, n, {
            Background: normBg,
            Updated_At: istNow,
            _localEdited: n.Note_ID.startsWith("TEMP_") ? true : n._localEdited
          })
        : n
    );
    saveCache();
    renderWorkspace();
  }

  editInitialSnapshot = getEditNoteSnapshotKey();

  if (!editModalIsCollab && exists) {
    if (bgServerSyncTimer) {
      window.clearTimeout(bgServerSyncTimer);
      bgServerSyncTimer = null;
    }
    if (opts.debounceServer) {
      bgServerSyncTimer = window.setTimeout(() => {
        bgServerSyncTimer = null;
        syncBackgroundToServerRequest(noteId, normBg);
      }, 320);
    } else {
      syncBackgroundToServerRequest(noteId, normBg);
    }
  }
  return normBg;
}

function applyEditSurface() {
  const modal = document.getElementById("edit-modal");
  const bgArt = document.getElementById("edit-bg-art");
  if (!modal) return;

  const themes = window.SheetKeepThemes;
  const bgTheme = themes ? themes.getBackgroundTheme(editBackground) : { key: "none", url: "" };
  const colTheme = themes ? themes.getSheetColor(editColor) : null;
  const light = isLightMode();

  if (bgTheme && bgTheme.key !== "none" && bgTheme.url) {
    const isLightSurface = bgTheme.isLightSurface !== false;
    modal.style.setProperty("--keep-page-bg", bgTheme.pageBg);
    modal.style.setProperty("--keep-text", bgTheme.textColor || (isLightSurface ? "#1B2026" : "#F8FAFC"));
    modal.style.setProperty(
      "--keep-muted",
      bgTheme.mutedColor || (isLightSurface ? "rgba(27, 32, 38, 0.54)" : "rgba(248, 250, 252, 0.72)")
    );
    modal.style.setProperty(
      "--keep-pill-bg",
      bgTheme.pillBg || (isLightSurface ? "rgba(255, 255, 255, 0.44)" : "rgba(15, 23, 42, 0.36)")
    );
    modal.style.setProperty("--keep-bar-bg", bgTheme.barBg);
    modal.style.setProperty("--keep-sheet-bg", bgTheme.sheetBg);
    modal.style.setProperty(
      "--keep-hover",
      bgTheme.hoverBg || (isLightSurface ? "rgba(27, 32, 38, 0.08)" : "rgba(255, 255, 255, 0.14)")
    );
    modal.style.setProperty(
      "--keep-border",
      bgTheme.borderColor || (isLightSurface ? "rgba(27, 32, 38, 0.12)" : "rgba(255, 255, 255, 0.18)")
    );
    modal.style.setProperty("--keep-accent-ring", isLightSurface ? "#2d4c84" : "#818cf8");
    modal.dataset.themeSurface = isLightSurface ? "scenic" : "dark";
    if (bgArt) {
      bgArt.style.backgroundImage = 'url("' + bgTheme.url + '")';
      bgArt.style.opacity = "1";
    }
  } else {
    if (bgArt) {
      bgArt.style.backgroundImage = "none";
      bgArt.style.opacity = "0";
    }
    modal.dataset.themeSurface = light ? "light" : "dark";
    if (colTheme) {
      modal.style.setProperty("--keep-page-bg", light ? colTheme.pageBgLight : colTheme.pageBgDark);
      modal.style.setProperty("--keep-text", light ? colTheme.textLight : colTheme.textDark);
      modal.style.setProperty(
        "--keep-muted",
        light ? "rgba(27, 32, 38, 0.48)" : "rgba(241, 245, 249, 0.52)"
      );
      modal.style.setProperty("--keep-pill-bg", light ? colTheme.pillBgLight : colTheme.pillBgDark);
      modal.style.setProperty("--keep-bar-bg", light ? colTheme.barBgLight : colTheme.barBgDark);
      modal.style.setProperty("--keep-sheet-bg", light ? colTheme.sheetBgLight : colTheme.sheetBgDark);
      modal.style.setProperty(
        "--keep-hover",
        light ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.10)"
      );
      modal.style.setProperty(
        "--keep-border",
        light ? "rgba(15, 23, 42, 0.12)" : "rgba(255, 255, 255, 0.12)"
      );
      modal.style.setProperty("--keep-accent-ring", light ? "#2d4c84" : "#6366f1");
    }
  }
}

function isNotePinned(note) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.isNotePinned === "function") {
    return window.SheetKeepUtils.isNotePinned(note);
  }
  return Boolean(note && (note.Pinned === true || note.Pinned === 1 || String(note.Pinned || "").toLowerCase() === "true"));
}

function loadPinOverrides(userId) {
  if (!userId) return {};
  const raw = safeStorage.get("sheetkeep_pins_" + userId);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (e) {
    return {};
  }
}

function savePinOverrides(userId, map) {
  if (!userId) return;
  const clean = map && typeof map === "object" ? map : {};
  if (Object.keys(clean).length === 0) {
    safeStorage.remove("sheetkeep_pins_" + userId);
  } else {
    safeStorage.set("sheetkeep_pins_" + userId, JSON.stringify(clean));
  }
}

function setPinOverride(noteId, pinned) {
  if (!session || !noteId) return;
  const map = loadPinOverrides(session.userId);
  map[noteId] = Boolean(pinned);
  savePinOverrides(session.userId, map);
}

function clearPinOverride(noteId) {
  if (!session || !noteId) return;
  const map = loadPinOverrides(session.userId);
  if (Object.prototype.hasOwnProperty.call(map, noteId)) {
    delete map[noteId];
    savePinOverrides(session.userId, map);
  }
}

function mergeWithPinOverrides(list) {
  const arr = Array.isArray(list) ? list.filter((n) => n && typeof n === "object" && n.Note_ID) : [];
  if (!session) return arr;
  const map = loadPinOverrides(session.userId);
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.mergePinOverrides === "function") {
    return window.SheetKeepUtils.mergePinOverrides(arr, map);
  }
  return arr.map((note) => {
    if (note.Status === "Trashed") return Object.assign({}, note, { Pinned: false });
    if (Object.prototype.hasOwnProperty.call(map, note.Note_ID)) {
      return Object.assign({}, note, { Pinned: Boolean(map[note.Note_ID]) });
    }
    return Object.assign({}, note, { Pinned: isNotePinned(note) });
  });
}

function syncPinToggleButton(btnId, labelId, pinned) {
  const btn = document.getElementById(btnId);
  const lbl = document.getElementById(labelId);
  if (!btn) return;
  const active = Boolean(pinned);
  btn.setAttribute("aria-pressed", String(active));
  btn.setAttribute("aria-label", active ? "Unpin note from top" : "Pin note to top");
  btn.title = active ? "Pinned to top (click to unpin)" : "Pin note to top";
  btn.classList.toggle("pin-btn-active", active);
  btn.classList.toggle("border-amber-400/50", active);
  btn.classList.toggle("bg-amber-500/15", active);
  btn.classList.toggle("text-amber-300", active);
  btn.classList.toggle("border-white/[0.1]", !active);
  btn.classList.toggle("text-slate-300", !active);
  const svg = btn.querySelector("svg");
  if (svg) svg.setAttribute("fill", active ? "currentColor" : "none");
  if (lbl) lbl.textContent = active ? "Pinned" : "Pin";
}

function getNoteReminderAt(note) {
  if (!note || typeof note !== "object") return "";
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeReminderAt === "function") {
    return window.SheetKeepUtils.normalizeReminderAt(note.Reminder_At);
  }
  const s = String(note.Reminder_At || "").trim();
  if (!s || s.toUpperCase() === "N/A") return "";
  const naive = /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (naive) {
    const ms = Date.UTC(+naive[1], +naive[2] - 1, +naive[3], +naive[4], +naive[5], naive[6] ? +naive[6] : 0) - 5.5 * 3600000;
    return new Date(ms).toISOString();
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

function getCleanReminderError(note) {
  if (!note || typeof note !== "object") return "";
  const s = String(note.Reminder_Error || "").trim();
  if (!s || s.toUpperCase() === "N/A") return "";
  return s;
}

function warnIfReminderMissingSubscription(reminderAt, savedSubId) {
  if (!reminderAt || savedSubId) return;
  console.warn("[Reminders] Reminder saved without an active notification subscription ID.");
  notify(
    "warning",
    "Enable Alerts",
    "Reminder saved. Enable notifications to receive push alerts on your last logged-in device.",
    6000
  );
}

async function scheduleOneSignalReminderPush(opts) {
  const input = opts && typeof opts === "object" ? opts : {};
  const reminderAt = String(input.sendAfter || input.reminderAt || "").trim();
  if (!reminderAt) return { skipped: true };

  const targetSubId = String(
    input.subscriptionId ||
      (session && (session.lastDeviceId || session.latestDeviceId)) ||
      getOneSignalSubscriptionId() ||
      ""
  ).trim();

  if (!targetSubId) {
    warnIfReminderMissingSubscription(reminderAt, "");
    return { skipped: true, reason: "missing_subscription" };
  }

  const sendAfterMs = Date.parse(reminderAt);
  if (!Number.isFinite(sendAfterMs)) {
    return { skipped: true, reason: "invalid_date" };
  }
  if (sendAfterMs < Date.now() - 60000) {
    return { skipped: true, reason: "past_date" };
  }

  const cleanTitle = String(input.title || "NoteVault Reminder").trim().slice(0, 120) || "NoteVault Reminder";
  const rawBody = String(input.message || "").trim();
  const cleanMessage = (rawBody || "You have a scheduled note reminder.").slice(0, 500);
  const sendAfterIso = new Date(sendAfterMs).toISOString();

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { skipped: true, reason: "offline" };
  }

  try {
    const res = await fetch(resolveRelativeAppUrl("./api/schedule-notification"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "SheetKeep"
      },
      body: JSON.stringify({
        subscriptionId: targetSubId,
        lastDeviceId: targetSubId,
        title: cleanTitle,
        message: cleanMessage,
        sendAfter: sendAfterIso
      })
    });

    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : {};
    } catch (_e) {
      json = { success: false, message: text ? text.slice(0, 160) : `HTTP ${res.status}` };
    }

    if (res.ok && json && json.success) {
      const notifId = json.notificationId || (json.data && json.data.id) || "";
      console.info("[Reminders] Push notification scheduled:", json);
      notify(
        "success",
        "Push Reminder Scheduled",
        notifId ? `Scheduled ID: ${notifId}` : "Scheduled for your last logged-in device.",
        5000
      );
      return { success: true, data: json };
    }

    const errMsg =
      (json && json.message) ||
      (json && Array.isArray(json.errors) && json.errors.join("; ")) ||
      `Push scheduling failed (HTTP ${res.status}).`;
    console.warn("[Reminders] Push scheduling failed:", res.status, json);
    notify("warning", "Push Not Scheduled", String(errMsg).slice(0, 220), 6500);
    return { success: false, status: res.status, message: errMsg, data: json };
  } catch (err) {
    const msg = err && err.message ? String(err.message) : "Network error while scheduling push notification.";
    console.warn("[Reminders] Push schedule network error:", msg);
    notify("warning", "Push Not Scheduled", msg.slice(0, 220), 6000);
    return { success: false, message: msg };
  }
}

function loadReminderOverrides(userId) {
  if (!userId) return {};
  const raw = safeStorage.get("sheetkeep_reminders_" + userId);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveReminderOverrides(userId, map) {
  if (!userId) return;
  const clean = map && typeof map === "object" ? map : {};
  if (Object.keys(clean).length === 0) {
    safeStorage.remove("sheetkeep_reminders_" + userId);
  } else {
    safeStorage.set("sheetkeep_reminders_" + userId, JSON.stringify(clean));
  }
}

function setReminderOverride(noteId, reminderAt) {
  if (!session || !noteId) return;
  const map = loadReminderOverrides(session.userId);
  map[noteId] = reminderAt || "";
  saveReminderOverrides(session.userId, map);
}

function clearReminderOverride(noteId) {
  if (!session || !noteId) return;
  const map = loadReminderOverrides(session.userId);
  if (Object.prototype.hasOwnProperty.call(map, noteId)) {
    delete map[noteId];
    saveReminderOverrides(session.userId, map);
  }
}

function mergeWithReminderOverrides(list) {
  const arr = Array.isArray(list) ? list.filter((n) => n && typeof n === "object" && n.Note_ID) : [];
  if (!session) return arr;
  const map = loadReminderOverrides(session.userId);
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.mergeReminderOverrides === "function") {
    return window.SheetKeepUtils.mergeReminderOverrides(arr, map);
  }
  return arr.map((note) => {
    if (note.Status === "Trashed") return Object.assign({}, note, { Reminder_At: "" });
    if (Object.prototype.hasOwnProperty.call(map, note.Note_ID)) {
      return Object.assign({}, note, { Reminder_At: getNoteReminderAt({ Reminder_At: map[note.Note_ID] }) });
    }
    return Object.assign({}, note, { Reminder_At: getNoteReminderAt(note) });
  });
}

function loadFiredReminders(userId) {
  if (!userId) return {};
  const raw = safeStorage.get("sheetkeep_fired_reminders_" + userId);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveFiredReminders(userId, map) {
  if (!userId) return;
  const entries = Object.entries(map || {});
  const trimmed = entries.length > 150 ? Object.fromEntries(entries.slice(-150)) : (map || {});
  safeStorage.set("sheetkeep_fired_reminders_" + userId, JSON.stringify(trimmed));
}

function formatReminderLabelText(isoString) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.formatReminderLabel === "function") {
    return window.SheetKeepUtils.formatReminderLabel(isoString);
  }
  const norm = getNoteReminderAt({ Reminder_At: isoString });
  if (!norm) return "";
  const d = new Date(norm);
  const label = d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return d.getTime() <= Date.now() ? "Due · " + label : label;
}

function isNoteReminderDue(isoString) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.isReminderDue === "function") {
    return window.SheetKeepUtils.isReminderDue(isoString);
  }
  const norm = getNoteReminderAt({ Reminder_At: isoString });
  return Boolean(norm && new Date(norm).getTime() <= Date.now());
}

function isNoteReminderUrgent(isoString, nowMs) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.isReminderUrgentForSort === "function") {
    return window.SheetKeepUtils.isReminderUrgentForSort(isoString, nowMs);
  }
  const norm = getNoteReminderAt({ Reminder_At: isoString });
  if (!norm) return false;
  const remMs = new Date(norm).getTime();
  if (!Number.isFinite(remMs)) return false;
  const now = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : Date.now();
  return remMs - now <= 2 * 24 * 60 * 60 * 1000;
}

function toDateTimeLocalStr(isoString) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.toDateTimeLocalValue === "function") {
    return window.SheetKeepUtils.toDateTimeLocalValue(isoString);
  }
  const norm = getNoteReminderAt({ Reminder_At: isoString });
  if (!norm) return "";
  const d = new Date(norm);
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
}

function computeReminderPresetISO(preset) {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const nowMs = Date.now();
  const nowIST = new Date(nowMs + istOffsetMs);
  if (preset === "1h") {
    const target = new Date(nowMs + 60 * 60 * 1000);
    target.setUTCSeconds(0, 0);
    return target.toISOString();
  } else if (preset === "tonight") {
    let targetMs = Date.UTC(nowIST.getUTCFullYear(), nowIST.getUTCMonth(), nowIST.getUTCDate(), 20, 0, 0) - istOffsetMs;
    if (targetMs <= nowMs) {
      targetMs += 24 * 60 * 60 * 1000;
    }
    return new Date(targetMs).toISOString();
  } else if (preset === "tomorrow") {
    const targetMs = Date.UTC(nowIST.getUTCFullYear(), nowIST.getUTCMonth(), nowIST.getUTCDate() + 1, 9, 0, 0) - istOffsetMs;
    return new Date(targetMs).toISOString();
  }
  return "";
}

function requestReminderNotificationPermission() {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  } catch (e) {}
}

function getKeepReminderPresetsSnapshot() {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.computeKeepReminderPresets === "function") {
    return window.SheetKeepUtils.computeKeepReminderPresets(Date.now());
  }
  return {
    laterToday: { id: "later_today", label: "Later today", timeText: "6:00 PM", iso: computeReminderPresetISO("tonight") },
    tomorrowMorning: { id: "tomorrow_morning", label: "Tomorrow morning", timeText: "8:00 AM", iso: computeReminderPresetISO("tomorrow") },
    nextWeek: { id: "next_week", label: "Next week", timeText: "8:00 AM", iso: new Date(Date.now() + 7 * 86400000).toISOString() }
  };
}

function formatRepeatRuleText(repeatRule) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.formatRepeatRuleLabel === "function") {
    return window.SheetKeepUtils.formatRepeatRuleLabel(repeatRule);
  }
  const clean = String(repeatRule || "").trim().toLowerCase();
  if (!clean || clean === "none") return "Does not repeat";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function populateReminderSheetPresets() {
  const presets = getKeepReminderPresetsSnapshot();
  const laterBtn = document.getElementById("edit-rem-preset-later");
  const laterTime = document.getElementById("edit-rem-later-time");
  const tomorrowBtn = document.getElementById("edit-rem-preset-tomorrow");
  const tomorrowTime = document.getElementById("edit-rem-tomorrow-time");
  const nextWeekBtn = document.getElementById("edit-rem-preset-nextweek");
  const nextWeekLabel = document.getElementById("edit-rem-nextweek-label");
  const nextWeekTime = document.getElementById("edit-rem-nextweek-time");
  const clearBtn = document.getElementById("edit-reminder-clear-btn");

  if (laterBtn) laterBtn.dataset.presetIso = presets.laterToday.iso;
  if (laterTime) laterTime.textContent = presets.laterToday.timeText;
  if (tomorrowBtn) tomorrowBtn.dataset.presetIso = presets.tomorrowMorning.iso;
  if (tomorrowTime) tomorrowTime.textContent = presets.tomorrowMorning.timeText;
  if (nextWeekBtn) nextWeekBtn.dataset.presetIso = presets.nextWeek.iso;
  if (nextWeekLabel) nextWeekLabel.textContent = presets.nextWeek.label;
  if (nextWeekTime) nextWeekTime.textContent = presets.nextWeek.timeText;

  const hasReminder = Boolean(getNoteReminderAt({ Reminder_At: editReminderAt }));
  if (clearBtn) clearBtn.classList.toggle("hidden", !hasReminder);
}

function syncReminderControls(prefix, reminderAt, panelOpen) {
  const btn = document.getElementById(prefix + "-reminder-btn");
  const lbl = document.getElementById(prefix + "-reminder-label");
  const panel = document.getElementById(prefix + "-reminder-panel");
  const input = document.getElementById(prefix + "-reminder-input");
  const clearBtn = document.getElementById(prefix + "-reminder-clear-btn");
  const norm = getNoteReminderAt({ Reminder_At: reminderAt });
  const hasReminder = Boolean(norm);
  if (btn) {
    btn.setAttribute("aria-pressed", String(hasReminder));
    btn.setAttribute("aria-expanded", String(Boolean(panelOpen)));
    btn.title = hasReminder ? "Reminder: " + formatReminderLabelText(norm) : "Set reminder";
    btn.classList.toggle("reminder-btn-active", hasReminder);
    btn.classList.toggle("border-white/[0.1]", !hasReminder);
    btn.classList.toggle("text-slate-300", !hasReminder);
  }
  if (lbl) {
    lbl.textContent = hasReminder ? formatReminderLabelText(norm).replace(/^Due · /, "") : "Remind";
  }
  if (panel && prefix === "composer") {
    panel.classList.toggle("hidden", !panelOpen);
  }
  if (input) input.value = hasReminder ? toDateTimeLocalStr(norm) : "";
  if (clearBtn) clearBtn.classList.toggle("hidden", !hasReminder);
  if (prefix === "edit") {
    populateReminderSheetPresets();
  }
}

let reminderAudioCtx = null;

function getReminderAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!reminderAudioCtx) {
      reminderAudioCtx = new AudioCtx();
    }
    return reminderAudioCtx;
  } catch (e) {
    return null;
  }
}

function unlockReminderAudio() {
  const ctx = getReminderAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().catch(() => {});
    }
  } catch (e) {}
}

document.addEventListener("pointerdown", unlockReminderAudio, { once: true, passive: true });
document.addEventListener("keydown", unlockReminderAudio, { once: true, passive: true });

function playReminderChime() {
  const ctx = getReminderAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.18, now);
    masterGain.connect(ctx.destination);

    // Warm ascending bell triad: E5 -> G#5 -> B5
    const notesSeq = [
      { freq: 659.25, offset: 0, duration: 0.75 },
      { freq: 830.61, offset: 0.14, duration: 0.8 },
      { freq: 987.77, offset: 0.28, duration: 0.95 }
    ];

    notesSeq.forEach(({ freq, offset, duration }) => {
      const start = now + offset;
      const oscMain = ctx.createOscillator();
      const oscOver = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const overGain = ctx.createGain();

      oscMain.type = "sine";
      oscMain.frequency.setValueAtTime(freq, start);
      oscOver.type = "triangle";
      oscOver.frequency.setValueAtTime(freq * 2, start);

      overGain.gain.setValueAtTime(0.12, start);
      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.exponentialRampToValueAtTime(0.85, start + 0.018);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      oscMain.connect(noteGain);
      oscOver.connect(overGain);
      overGain.connect(noteGain);
      noteGain.connect(masterGain);

      oscMain.start(start);
      oscOver.start(start);
      oscMain.stop(start + duration + 0.04);
      oscOver.stop(start + duration + 0.04);
    });
    return true;
  } catch (e) {
    return false;
  }
}

async function snoozeNoteReminder(noteId, minutes) {
  if (!session || !noteId) return;
  const mins = Number(minutes);
  const nextIso =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.computeSnoozedReminderAt === "function"
      ? window.SheetKeepUtils.computeSnoozedReminderAt(mins, Date.now())
      : Number.isFinite(mins) && mins > 0
        ? new Date(Date.now() + Math.round(mins * 60000)).toISOString()
        : "";
  if (!nextIso) return;

  const istNow = formatIST(new Date());
  mutationEpoch++;
  setReminderOverride(noteId, nextIso);
  notes = notes.map((n) =>
    n.Note_ID === noteId
      ? Object.assign({}, n, {
          Reminder_At: nextIso,
          Updated_At: istNow,
          _localReminderDirty: n.Note_ID.startsWith("TEMP_") ? true : n._localReminderDirty
        })
      : n
  );
  saveCache();
  renderWorkspace();
  const label = mins === 60 ? "1 hour" : mins + " mins";
  notify(
    "success",
    "Reminder Snoozed",
    "Snoozed for " + label + " — rescheduled for " + formatReminderLabelText(nextIso).replace(/^Due · /, "") + ".",
    3500
  );

  if (navigator.onLine === false) return;
  const targetId = await resolveServerNoteId(noteId);
  if (!targetId || targetId.startsWith("TEMP_")) return;
  try {
    const subId = await waitForOneSignalSubscriptionId(2500);
    const res = await apiPost({
      action: "reminder",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      reminderAt: nextIso,
      subscriptionId: subId
    });
    if (res && res.success && res.data && Object.prototype.hasOwnProperty.call(res.data, "Reminder_At")) {
      clearReminderOverride(targetId);
      notes = notes.map((n) =>
        n.Note_ID === targetId
          ? Object.assign({}, n, {
              Reminder_At: getNoteReminderAt(res.data),
              Subscription_ID: res.data.Subscription_ID !== undefined ? res.data.Subscription_ID : n.Subscription_ID,
              Reminder_Sent: res.data.Reminder_Sent !== undefined ? res.data.Reminder_Sent : "No",
              Reminder_Error: res.data.Reminder_Error !== undefined ? res.data.Reminder_Error : ""
            })
          : n
      );
      saveCache();
      renderWorkspace();
      const targetSubId = res.data.Subscription_ID || (session && (session.lastDeviceId || session.latestDeviceId)) || subId;
      const snoozedNote = notes.find((n) => n.Note_ID === targetId) || {};
      scheduleOneSignalReminderPush({
        subscriptionId: targetSubId,
        title: snoozedNote.Title || "NoteVault Reminder",
        message: snoozedNote.Content || "You have a scheduled note reminder.",
        sendAfter: nextIso
      });
    } else {
      console.error("[Reminders] Failed to save snoozed reminder:", res && res.message);
      notify("error", "Update Failed", "Could not update reminder. Please try again.");
    }
  } catch (err) {
    console.error("[Reminders] Snooze request error:", err);
    notify("error", "Update Failed", "Something went wrong. Please try again.");
  }
}

function checkDueReminders() {
  if (!session || !Array.isArray(notes) || notes.length === 0) return;
  const fired = loadFiredReminders(session.userId);
  let changed = false;
  const nowMs = Date.now();
  notes.forEach((note) => {
    if (!note || note.Status !== "Active") return;
    const remAt = getNoteReminderAt(note);
    if (!remAt) return;
    const remMs = new Date(remAt).getTime();
    if (remMs > nowMs) return;
    const key = note.Note_ID + "@" + remAt;
    if (fired[key]) return;
    fired[key] = nowMs;
    changed = true;
    const titleText = note.Title || "Untitled Note";
    const bodyText = note.Content
      ? String(note.Content).slice(0, 120)
      : "Reminder scheduled for " + formatReminderLabelText(remAt).replace(/^Due · /, "");
    notify("warning", "Reminder: " + titleText, bodyText, 15000, {
      noteId: note.Note_ID,
      actionsLabel: "Snooze",
      actions: [
        {
          label: "15 mins",
          variant: "snooze",
          ariaLabel: "Snooze reminder for 15 minutes",
          onClick: () => snoozeNoteReminder(note.Note_ID, 15)
        },
        {
          label: "1 hour",
          variant: "snooze",
          ariaLabel: "Snooze reminder for 1 hour",
          onClick: () => snoozeNoteReminder(note.Note_ID, 60)
        }
      ]
    });
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        const n = new Notification("NoteVault Reminder — " + titleText, {
          body: bodyText,
          icon: "./icons/icon-192.png",
          tag: key
        });
        n.onclick = () => {
          try { window.focus(); } catch (e) {}
          openEditModal(note, { mode: "view" });
          n.close();
        };
      }
    } catch (e) {}
  });
  const urgencySig = notes
    .filter((n) => n && n.Status === "Active")
    .map((n) => String(n.Note_ID || "") + ":" + (isNoteReminderUrgent(getNoteReminderAt(n), nowMs) ? "1" : "0"))
    .sort()
    .join(",");
  const urgencyChanged = Boolean(lastReminderUrgencySig) && urgencySig !== lastReminderUrgencySig;
  lastReminderUrgencySig = urgencySig;
  if (changed) {
    saveFiredReminders(session.userId, fired);
    playReminderChime();
    renderWorkspace();
  } else if (urgencyChanged) {
    renderWorkspace();
  }
}

function startReminderWatcher() {
  stopReminderWatcher();
  checkDueReminders();
  reminderCheckTimer = window.setInterval(checkDueReminders, REMINDER_CHECK_INTERVAL_MS);
}

function stopReminderWatcher() {
  if (reminderCheckTimer) {
    clearInterval(reminderCheckTimer);
    reminderCheckTimer = null;
  }
}

async function dismissNoteReminder(noteId) {
  if (!session || !noteId) return;
  const istNow = formatIST(new Date());
  mutationEpoch++;
  setReminderOverride(noteId, "");
  setNoteMeta(noteId, { reminderRepeat: "none" });
  notes = notes.map((n) =>
    n.Note_ID === noteId ? Object.assign({}, n, { Reminder_At: "", Updated_At: istNow }) : n
  );
  saveCache();
  renderWorkspace();
  notify("info", "Reminder Cleared", "Reminder removed — note returned to its original position.");
  if (navigator.onLine === false) return;
  const targetId = await resolveServerNoteId(noteId);
  if (!targetId || targetId.startsWith("TEMP_")) return;
  try {
    const res = await apiPost({
      action: "reminder",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      reminderAt: "",
      subscriptionId: getOneSignalSubscriptionId()
    });
    if (res && res.success && res.data && Object.prototype.hasOwnProperty.call(res.data, "Reminder_At")) {
      clearReminderOverride(targetId);
      notes = notes.map((n) =>
        n.Note_ID === targetId
          ? Object.assign({}, n, { Reminder_At: "", Reminder_Sent: "No", Reminder_Error: "" })
          : n
      );
      saveCache();
      renderWorkspace();
    } else {
      console.error("[Reminders] Failed to clear reminder:", res && res.message);
      notify("error", "Update Failed", "Could not clear reminder. Please try again.");
    }
  } catch (err) {
    console.error("[Reminders] Clear request error:", err);
    notify("error", "Update Failed", "Something went wrong. Please try again.");
  }
}

function saveCache() {
  if (session) safeStorage.set("sheetkeep_cache_" + session.userId, JSON.stringify(notes));
}

function loadCache() {
  if (!session) return [];
  const raw = safeStorage.get("sheetkeep_cache_" + session.userId);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? mergeWithReminderOverrides(mergeWithPinOverrides(arr)) : [];
  } catch (e) {
    return [];
  }
}

function getSearchQuery() {
  const desk = document.getElementById("search-input");
  const mob = document.getElementById("mobile-search-input");
  const val = (desk && desk.value) || (mob && mob.value) || "";
  return val.trim().toLowerCase();
}

function syncSearchInputs(value) {
  const desk = document.getElementById("search-input");
  const mob = document.getElementById("mobile-search-input");
  if (desk && desk.value !== value) desk.value = value;
  if (mob && mob.value !== value) mob.value = value;
  const hasVal = Boolean(value);
  const clearDesk = document.getElementById("clear-search-btn");
  const hintDesk = document.getElementById("search-shortcut-hint");
  const clearMob = document.getElementById("mobile-clear-search-btn");
  if (clearDesk) clearDesk.classList.toggle("hidden", !hasVal);
  if (hintDesk) hintDesk.classList.toggle("hidden", hasVal);
  if (clearMob) clearMob.classList.toggle("hidden", !hasVal);
}

// =========================================================================
// AUTH SCREEN SWITCHING
// =========================================================================
let isSmartLoggedOut = (function () {
  try {
    return new URLSearchParams(window.location.search).get("logged_out") === "true";
  } catch (e) {
    return false;
  }
})();

let isLoginViewParam = (function () {
  try {
    return new URLSearchParams(window.location.search).get("view") === "login";
  } catch (e) {
    return false;
  }
})();

function showNoteVaultToast(type, message) {
  const root = document.getElementById("nv-toast-root");
  const normalized = type === "error"
    ? "error"
    : (type === "warning" || type === "info" ? "warning" : "success");
  if (!root) {
    notify(normalized, normalized === "error" ? "Error" : (normalized === "warning" ? "Notice" : "Success"), message, 3000);
    return;
  }
  const isError = normalized === "error";
  const isWarning = normalized === "warning";
  const toast = document.createElement("div");
  toast.className = "nv-toast " + (isError ? "nv-toast-error" : (isWarning ? "nv-toast-warning" : "nv-toast-success"));
  toast.setAttribute("role", isError ? "alert" : "status");

  const iconSvg = isError
    ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
    : isWarning
      ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/></svg>'
      : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  const iconWrap = document.createElement("span");
  iconWrap.className = "nv-toast-icon";
  iconWrap.innerHTML = iconSvg;

  const bodyWrap = document.createElement("div");
  bodyWrap.className = "nv-toast-body";
  const msgEl = document.createElement("p");
  msgEl.className = "nv-toast-msg";
  msgEl.textContent = String(message || (isError ? "Something went wrong." : "Done."));
  bodyWrap.appendChild(msgEl);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "nv-toast-close";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  const bar = document.createElement("span");
  bar.className = "nv-toast-bar";

  toast.appendChild(iconWrap);
  toast.appendChild(bodyWrap);
  toast.appendChild(closeBtn);
  toast.appendChild(bar);
  root.appendChild(toast);

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    toast.classList.remove("is-open");
    toast.classList.add("is-closing");
    window.setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 260);
  };

  const durationMs = isError ? 7000 : 3000;
  closeBtn.addEventListener("click", dismiss);
  window.requestAnimationFrame(() => toast.classList.add("is-open"));
  window.setTimeout(dismiss, durationMs);
}

function resetSignupVerifyPanel() {
  const nameEl = document.getElementById("signup-name");
  const emailEl = document.getElementById("signup-email");
  const passEl = document.getElementById("signup-password");
  const submitBtn = document.getElementById("signup-submit-btn");
  const socialBlock = document.getElementById("signup-social-block");
  const verifyPanel = document.getElementById("signup-verify-link-panel");
  if (nameEl) nameEl.disabled = false;
  if (emailEl) emailEl.disabled = false;
  if (passEl) passEl.disabled = false;
  if (submitBtn) submitBtn.classList.remove("hidden");
  if (socialBlock) socialBlock.classList.remove("hidden");
  if (verifyPanel) verifyPanel.classList.add("hidden");
}

function resetForgotResetPanel() {
  const sentPanel = document.getElementById("forgot-reset-sent-panel");
  const sentEmail = document.getElementById("forgot-reset-sent-email");
  if (sentPanel) sentPanel.classList.add("hidden");
  if (sentEmail) sentEmail.textContent = "";
}

let activeAuthTab = "login";
let workspaceTabHistory = [];

function switchAuthTab(tab, options) {
  const normalized = tab === "signup" || tab === "forgot" ? tab : "login";
  activeAuthTab = normalized;
  const titleEl = document.getElementById("auth-card-title");
  const subEl = document.getElementById("auth-card-subtitle");
  const storyHeadingEl = document.getElementById("auth-story-heading");
  const storySubEl = document.getElementById("auth-story-subtext");
  const notebookArt = document.getElementById("auth-art-notebook");
  const securityArt = document.getElementById("auth-art-security");
  const logoutPill = document.getElementById("auth-logout-pill");
  const tablist = document.getElementById("auth-tablist");
  const tabLogin = document.getElementById("tab-login");
  const tabSignup = document.getElementById("tab-signup");

  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const forgotForm = document.getElementById("forgot-form");

  if (loginForm) loginForm.classList.toggle("hidden", normalized !== "login");
  if (signupForm) signupForm.classList.toggle("hidden", normalized !== "signup");
  if (forgotForm) forgotForm.classList.toggle("hidden", normalized !== "forgot");
  if (tablist) tablist.classList.toggle("hidden", normalized === "forgot");
  if (tabLogin) tabLogin.setAttribute("aria-selected", String(normalized === "login"));
  if (tabSignup) tabSignup.setAttribute("aria-selected", String(normalized === "signup"));

  const isSecurity = normalized === "forgot";
  if (notebookArt) notebookArt.classList.toggle("hidden", isSecurity);
  if (securityArt) securityArt.classList.toggle("hidden", !isSecurity);
  if (logoutPill) logoutPill.classList.toggle("hidden", !(normalized === "login" && isSmartLoggedOut));

  if (normalized === "login") {
    if (titleEl) titleEl.textContent = "Welcome to NoteVault";
    if (subEl) subEl.innerHTML = '<span class="auth-desktop-inline">Sign in to your account</span><span class="auth-mobile-inline">Sign in to access your notes</span>';
    if (storyHeadingEl) {
      storyHeadingEl.innerHTML = isSmartLoggedOut
        ? "You have been safely<br />logged out."
        : "Capture your thoughts,<br />anywhere.";
    }
    if (storySubEl) storySubEl.innerHTML = "Organize your notes, ideas, and tasks<br />in one secure place.";
  } else if (normalized === "signup") {
    if (titleEl) titleEl.textContent = "Create an Account";
    if (subEl) subEl.textContent = "Sign up to start saving your notes";
    if (storyHeadingEl) storyHeadingEl.innerHTML = "Start your note-taking<br />journey.";
    if (storySubEl) storySubEl.innerHTML = "Create a free account to keep your<br />ideas organized and safe.";
  } else {
    if (titleEl) titleEl.textContent = "Forgot Password?";
    if (subEl) subEl.textContent = "Enter your registered email address to receive a password reset link.";
    if (storyHeadingEl) storyHeadingEl.textContent = "Reset your password";
    if (storySubEl) storySubEl.innerHTML = "We will help you get back to your notes<br />safely.";
  }
  if (!(options && options.fromBack) && typeof syncAppBackHistoryGuard === "function") {
    syncAppBackHistoryGuard();
  }
}

// =========================================================================
// WORKSPACE NAVIGATION & RENDERING
// =========================================================================
function loadProfilePrefs(userId) {
  if (!userId) return {};
  const raw = safeStorage.get("sheetkeep_profile_" + userId);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveProfilePrefs(userId, prefs) {
  if (!userId) return;
  safeStorage.set("sheetkeep_profile_" + userId, JSON.stringify(prefs || {}));
}

function applyServerIdentityToSession(serverData, options) {
  if (!session || !session.userId) return false;
  const opts = options || {};
  const prevPrefs = loadProfilePrefs(session.userId);
  const srv = serverData && typeof serverData === "object" ? serverData : null;
  const safeServer = srv
    ? Object.assign({}, srv, {
        avatarUrl: typeof srv.avatarUrl === "string" ? getSafeImageSrc(srv.avatarUrl) : undefined,
        avatarRemoved: typeof srv.avatarRemoved === "boolean" ? srv.avatarRemoved : undefined
      })
    : null;
  const safeSession = Object.assign({}, session, {
    avatarUrl: typeof session.avatarUrl === "string" ? getSafeImageSrc(session.avatarUrl) : undefined,
    avatarRemoved: session.avatarRemoved === true
  });

  const resolved =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.resolveAuthoritativeProfileFields === "function"
      ? window.SheetKeepUtils.resolveAuthoritativeProfileFields(safeSession, safeServer, prevPrefs)
      : (() => {
          const fullName =
            ((safeServer && typeof safeServer.fullName === "string" && safeServer.fullName.trim()) ||
              (safeSession.fullName && String(safeSession.fullName).trim()) ||
              (prevPrefs.fullName && String(prevPrefs.fullName).trim()) ||
              "User").trim();
          const email =
            ((safeServer && typeof safeServer.email === "string" && safeServer.email.trim().toLowerCase()) ||
              (safeSession.email && String(safeSession.email).trim().toLowerCase()) ||
              "").trim();
          const username =
            ((safeServer && typeof safeServer.username === "string" && safeServer.username.trim().replace(/^@+/, "").toLowerCase()) ||
              (safeSession.username && String(safeSession.username).trim().replace(/^@+/, "").toLowerCase()) ||
              "").trim();
          const hasSrvRemoved = Boolean(safeServer && safeServer.avatarRemoved === true);
          const hasSrvAvatar = Boolean(safeServer && typeof safeServer.avatarUrl === "string");
          const hasSessRemoved = safeSession.avatarRemoved === true;
          const hasSessAvatar = typeof safeSession.avatarUrl === "string";
          const avatarUrl = hasSrvRemoved
            ? ""
            : hasSrvAvatar
              ? safeServer.avatarUrl
              : hasSessRemoved
                ? ""
                : hasSessAvatar
                  ? safeSession.avatarUrl
                  : prevPrefs.avatarRemoved === true
                    ? ""
                    : getSafeImageSrc(prevPrefs.avatarUrl || prevPrefs.avatarDataUrl || "");
          const avatarRemoved = hasSrvRemoved
            ? true
            : hasSrvAvatar && avatarUrl
              ? false
              : hasSessRemoved
                ? true
                : hasSessAvatar && avatarUrl
                  ? false
                  : prevPrefs.avatarRemoved === true && !avatarUrl;
          const nextPrefs = Object.assign({}, prevPrefs, { fullName: fullName });
          if (hasSrvAvatar || hasSrvRemoved || hasSessAvatar || hasSessRemoved) {
            if (avatarUrl) {
              nextPrefs.avatarUrl = avatarUrl;
              delete nextPrefs.avatarRemoved;
            } else {
              delete nextPrefs.avatarUrl;
              delete nextPrefs.avatarDriveFileId;
              if (avatarRemoved) nextPrefs.avatarRemoved = true;
            }
            delete nextPrefs.avatarDataUrl;
          }
          const changed =
            fullName !== String(session.fullName || "") ||
            email !== String(session.email || "") ||
            username !== String(session.username || "") ||
            avatarUrl !== String(session.avatarUrl || "") ||
            Boolean(avatarRemoved) !== Boolean(session.avatarRemoved);
          return {
            fullName,
            email,
            username,
            avatarUrl,
            avatarRemoved: Boolean(avatarRemoved),
            changed,
            prefsChanged:
              nextPrefs.fullName !== prevPrefs.fullName ||
              (nextPrefs.avatarUrl || "") !== (prevPrefs.avatarUrl || "") ||
              Boolean(nextPrefs.avatarRemoved) !== Boolean(prevPrefs.avatarRemoved),
            nextPrefs
          };
        })();

  if (resolved.prefsChanged) {
    saveProfilePrefs(session.userId, resolved.nextPrefs);
  }
  const hasSrvDriveFileId = Boolean(safeServer && typeof safeServer.avatarDriveFileId === "string");
  const nextDriveFileId = resolved.avatarRemoved || !resolved.avatarUrl
    ? ""
    : hasSrvDriveFileId
      ? safeServer.avatarDriveFileId.trim()
      : (session.avatarDriveFileId || getAvatarDriveFileIdCandidate(resolved.avatarUrl));
  const driveIdChanged = String(nextDriveFileId || "") !== String(session.avatarDriveFileId || "");

  if (resolved.changed || driveIdChanged) {
    session.fullName = resolved.fullName;
    if (resolved.email) session.email = resolved.email;
    if (typeof resolved.username === "string") session.username = resolved.username;
    session.avatarUrl = resolved.avatarUrl;
    session.avatarRemoved = Boolean(resolved.avatarRemoved);
    session.avatarDriveFileId = nextDriveFileId;
    if (!opts.skipPersist) {
      const updatedSession = Object.assign({}, session, { theme: currentTheme });
      persistLocalSession(updatedSession);
      if (opts.persistCookie) {
        persistSessionCookie(updatedSession);
      }
    }
  }
  if (opts.syncUI) {
    syncProfileIdentityUI({ preserveInputs: Boolean(opts.preserveInputs) });
  }
  return resolved.changed || driveIdChanged;
}

function syncProfileIdentityUI(options) {
  if (!session) return;
  const opts = options || {};
  const prefs = loadProfilePrefs(session.userId);
  const resolved =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.resolveAuthoritativeProfileFields === "function"
      ? window.SheetKeepUtils.resolveAuthoritativeProfileFields(
          Object.assign({}, session, {
            avatarUrl: typeof session.avatarUrl === "string" ? getSafeImageSrc(session.avatarUrl) : undefined,
            avatarRemoved: session.avatarRemoved === true
          }),
          null,
          prefs
        )
      : {
          fullName: (session.fullName || prefs.fullName || "User").trim(),
          avatarUrl:
            session.avatarRemoved === true || prefs.avatarRemoved === true
              ? ""
              : typeof session.avatarUrl === "string"
                ? getSafeImageSrc(session.avatarUrl)
                : getSafeImageSrc(prefs.avatarUrl || prefs.avatarDataUrl || "")
        };
  const displayName = resolved.fullName || "User";
  const phoneVal = prefs.phone || "";
  session.fullName = displayName;

  const initials = getInitials(displayName);
  const rawResolvedAvatar = getSafeImageSrc(resolved.avatarUrl || "");
  const avatarDriveId = getAvatarDriveFileIdCandidate(
    rawResolvedAvatar,
    session.avatarDriveFileId || prefs.avatarDriveFileId || ""
  );
  const driveApi = typeof window !== "undefined" ? window.SheetKeepDrive : null;
  const isAvatarDriveDeleted = Boolean(
    avatarDriveId &&
      driveApi &&
      typeof driveApi.isFileDeleted === "function" &&
      driveApi.isFileDeleted(avatarDriveId)
  );
  const cachedDriveBlobUrl =
    avatarDriveId &&
    !isAvatarDriveDeleted &&
    driveApi &&
    typeof driveApi.getCachedObjectUrl === "function"
      ? driveApi.getCachedObjectUrl(avatarDriveId) || ""
      : "";
  const resolvedAvatar = isAvatarDriveDeleted ? "" : (cachedDriveBlobUrl || rawResolvedAvatar);
  const renderEpoch = String(avatarMutationEpoch);
  const renderAvatarKey = avatarDriveId || rawResolvedAvatar || "";

  const applyAvatarImgWithFallback = (imgEl, onFallback) => {
    if (!imgEl) return;
    imgEl.dataset.avatarEpoch = renderEpoch;
    imgEl.dataset.avatarKey = renderAvatarKey;
    imgEl.dataset.driveBlobTried = cachedDriveBlobUrl ? "1" : "0";
    imgEl.referrerPolicy = "no-referrer";
    imgEl.onerror = () => {
      if (imgEl.dataset.avatarEpoch !== String(avatarMutationEpoch)) return;
      if (imgEl.dataset.avatarKey !== renderAvatarKey) return;
      const canFetchBlob =
        imgEl.dataset.driveBlobTried !== "1" &&
        Boolean(avatarDriveId) &&
        Boolean(driveApi && typeof driveApi.fetchDriveFileObjectUrl === "function") &&
        !(typeof driveApi.isFileDeleted === "function" && driveApi.isFileDeleted(avatarDriveId));
      if (canFetchBlob) {
        imgEl.dataset.driveBlobTried = "1";
        driveApi
          .fetchDriveFileObjectUrl(avatarDriveId)
          .then((blobUrl) => {
            if (!blobUrl) {
              if (imgEl.dataset.avatarEpoch === String(avatarMutationEpoch) && imgEl.dataset.avatarKey === renderAvatarKey) {
                onFallback();
              }
              return;
            }
            if (imgEl.dataset.avatarEpoch !== String(avatarMutationEpoch) || imgEl.dataset.avatarKey !== renderAvatarKey) {
              return;
            }
            if (typeof driveApi.isFileDeleted === "function" && driveApi.isFileDeleted(avatarDriveId)) {
              onFallback();
              return;
            }
            imgEl.src = blobUrl;
          })
          .catch(() => {
            if (imgEl.dataset.avatarEpoch === String(avatarMutationEpoch) && imgEl.dataset.avatarKey === renderAvatarKey) {
              onFallback();
            }
          });
        return;
      }
      onFallback();
    };
    if (imgEl.getAttribute("src") !== resolvedAvatar) {
      imgEl.src = resolvedAvatar;
    }
    imgEl.alt = (displayName || "User") + " profile photo";
  };

  const sidebarAvatarBox = document.getElementById("sidebar-avatar");
  const sidebarAvatarInitialsEl = document.getElementById("sidebar-avatar-initials");
  const sidebarAvatarImgEl = document.getElementById("sidebar-avatar-img");
  if (sidebarAvatarInitialsEl) {
    sidebarAvatarInitialsEl.textContent = initials;
  } else if (sidebarAvatarBox) {
    sidebarAvatarBox.textContent = initials;
  }
  const setSidebarAvatarFallback = () => {
    if (sidebarAvatarImgEl) {
      sidebarAvatarImgEl.dataset.avatarEpoch = String(avatarMutationEpoch);
      sidebarAvatarImgEl.dataset.avatarKey = "";
      sidebarAvatarImgEl.removeAttribute("src");
      sidebarAvatarImgEl.classList.add("hidden");
    }
    if (sidebarAvatarInitialsEl) sidebarAvatarInitialsEl.classList.remove("hidden");
    if (sidebarAvatarBox) {
      sidebarAvatarBox.classList.remove("has-photo");
      sidebarAvatarBox.removeAttribute("role");
      sidebarAvatarBox.removeAttribute("tabindex");
      sidebarAvatarBox.removeAttribute("aria-label");
      sidebarAvatarBox.removeAttribute("title");
      sidebarAvatarBox.setAttribute("aria-hidden", "true");
    }
  };
  if (sidebarAvatarImgEl) {
    if (resolvedAvatar) {
      applyAvatarImgWithFallback(sidebarAvatarImgEl, setSidebarAvatarFallback);
      sidebarAvatarImgEl.classList.remove("hidden");
      if (sidebarAvatarInitialsEl) sidebarAvatarInitialsEl.classList.add("hidden");
      if (sidebarAvatarBox) {
        sidebarAvatarBox.classList.add("has-photo");
        sidebarAvatarBox.setAttribute("role", "button");
        sidebarAvatarBox.setAttribute("tabindex", "0");
        sidebarAvatarBox.setAttribute("aria-label", "Zoom profile photo");
        sidebarAvatarBox.setAttribute("title", "Click to zoom profile photo");
        sidebarAvatarBox.removeAttribute("aria-hidden");
      }
    } else {
      setSidebarAvatarFallback();
    }
  }
  document.getElementById("sidebar-fullname").textContent = displayName;
  document.getElementById("sidebar-email").textContent = session.email || "";

  const avatarInitialsEl = document.getElementById("profile-avatar-initials");
  const avatarImgEl = document.getElementById("profile-avatar-img");
  if (avatarInitialsEl) {
    avatarInitialsEl.textContent = initials;
  } else {
    const avatarBox = document.getElementById("profile-avatar");
    if (avatarBox) avatarBox.textContent = initials;
  }
  if (avatarImgEl) {
    const clearProfileImgAttrs = () => {
      avatarImgEl.dataset.avatarEpoch = String(avatarMutationEpoch);
      avatarImgEl.dataset.avatarKey = "";
      avatarImgEl.removeAttribute("src");
      avatarImgEl.classList.add("hidden");
      avatarImgEl.removeAttribute("role");
      avatarImgEl.removeAttribute("tabindex");
      avatarImgEl.removeAttribute("aria-label");
      avatarImgEl.removeAttribute("title");
      if (avatarInitialsEl) avatarInitialsEl.classList.remove("hidden");
    };
    if (resolvedAvatar) {
      applyAvatarImgWithFallback(avatarImgEl, clearProfileImgAttrs);
      avatarImgEl.setAttribute("role", "button");
      avatarImgEl.setAttribute("tabindex", "0");
      avatarImgEl.setAttribute("aria-label", "Zoom profile photo");
      avatarImgEl.setAttribute("title", "Click to zoom profile photo");
      avatarImgEl.classList.remove("hidden");
      if (avatarInitialsEl) avatarInitialsEl.classList.add("hidden");
    } else {
      clearProfileImgAttrs();
    }
  }

  document.getElementById("profile-fullname").textContent = displayName;
  document.getElementById("profile-email").textContent = session.email || "";
  const profileUserIdEl = document.getElementById("profile-userid");
  if (profileUserIdEl) profileUserIdEl.textContent = session.userId || "";

  if (!opts.preserveInputs) {
    const nameField = document.getElementById("profile-field-name");
    const emailField = document.getElementById("profile-field-email");
    const phoneField = document.getElementById("profile-field-phone");
    if (nameField) nameField.value = displayName;
    if (emailField) emailField.value = session.email || "";
    if (phoneField) {
      const fmtPhone =
        window.SheetKeepUtils && typeof window.SheetKeepUtils.formatIndianMobileInput === "function"
          ? window.SheetKeepUtils.formatIndianMobileInput(phoneVal)
          : "+91 " + String(phoneVal || "").replace(/^\+?91\s*/, "").replace(/\D+/g, "").slice(0, 10);
      phoneField.value = fmtPhone;
      phoneField.removeAttribute("aria-invalid");
    }
  }
}

const PROFILE_SUBPAGE_TITLES = {
  "profile-details-modal": "Change Personal Details",
  "change-pass-modal": "Change Password",
  "change-username-modal": "Change Username",
  "delete-account-modal": "Delete Account",
  "delete-account-confirm-modal": "Confirm Delete Account",
  "profile-archive-panel": "Archive"
};
let activeProfileSubpage = "";

function showProfileSubpage(panelId, customTitle) {
  const overview = document.getElementById("profile-overview-panel");
  const subpage = document.getElementById("profile-subpage-panel");
  const subpageBody = document.getElementById("profile-subpage-body");
  const titleEl = document.getElementById("profile-subpage-title");
  Object.keys(PROFILE_SUBPAGE_TITLES).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle("hidden", id !== panelId);
  });
  activeProfileSubpage = panelId || "";
  if (subpageBody) {
    const isWide = panelId === "profile-archive-panel";
    subpageBody.classList.toggle("max-w-4xl", isWide);
    subpageBody.classList.toggle("max-w-xl", !isWide);
  }
  if (overview) overview.classList.toggle("hidden", Boolean(panelId));
  if (subpage) {
    const wasHidden = subpage.classList.contains("hidden");
    subpage.classList.toggle("hidden", !panelId);
    if (panelId && wasHidden) {
      subpage.classList.remove("profile-subpage-enter");
      void subpage.offsetWidth;
      subpage.classList.add("profile-subpage-enter");
    } else if (!panelId) {
      subpage.classList.remove("profile-subpage-enter");
    }
  }
  if (titleEl && panelId) {
    titleEl.textContent = customTitle || PROFILE_SUBPAGE_TITLES[panelId] || "Account & Security";
  }
  if (panelId === "profile-archive-panel" && typeof renderProfileArchive === "function") {
    renderProfileArchive();
  }
  if (panelId) {
    const mainEl = document.querySelector("#app-screen main");
    if (mainEl && typeof mainEl.scrollTo === "function") {
      try {
        mainEl.scrollTo({ top: 0, behavior: "instant" });
      } catch (_) {
        mainEl.scrollTop = 0;
      }
    }
    if (typeof syncAppBackHistoryGuard === "function") {
      syncAppBackHistoryGuard();
    }
  }
}

function closeAllProfileSubpages(options) {
  const opts = options || {};
  if (typeof deleteAccountInFlight !== "undefined" && deleteAccountInFlight && !opts.force) {
    return false;
  }
  if (activeProfileSubpage === "profile-details-modal" && typeof syncProfileIdentityUI === "function") {
    syncProfileIdentityUI();
  }
  isEditingProfile = false;
  const editBtn = document.getElementById("profile-edit-btn");
  if (editBtn) editBtn.setAttribute("aria-pressed", "false");
  if (!opts.skipClearDelete) {
    if (typeof setDeleteAccountBusy === "function") setDeleteAccountBusy(false);
    if (typeof clearDeleteAccountInputs === "function") clearDeleteAccountInputs();
  }
  if (typeof resetProfileEmailChangeNotice === "function") {
    resetProfileEmailChangeNotice();
  }
  showProfileSubpage("");
  return true;
}

function setProfileEditMode(editing) {
  isEditingProfile = Boolean(editing);
  const nameField = document.getElementById("profile-field-name");
  const editBtn = document.getElementById("profile-edit-btn");

  if (typeof resetProfileEmailChangeNotice === "function") {
    resetProfileEmailChangeNotice();
  }
  if (isEditingProfile) {
    showProfileSubpage("profile-details-modal");
  } else if (activeProfileSubpage === "profile-details-modal") {
    showProfileSubpage("");
  } else {
    const detailsPanel = document.getElementById("profile-details-modal");
    if (detailsPanel) detailsPanel.classList.add("hidden");
  }
  if (editBtn) editBtn.setAttribute("aria-pressed", String(isEditingProfile));
  if (isEditingProfile && nameField) {
    try {
      nameField.focus();
      nameField.select();
    } catch (_) {}
  }
}

function setAuthLoading(loading) {
  isAuthLoading = Boolean(loading);
  const loader = document.getElementById("auth-loading-screen");
  if (loader) loader.classList.toggle("hidden", !isAuthLoading);
  document.documentElement.dataset.authLoading = String(isAuthLoading);
  document.documentElement.dataset.authState = isAuthLoading
    ? "loading"
    : session
      ? "authenticated"
      : "unauthenticated";
}

function persistLocalSession(authData) {
  if (!authData || !authData.userId || !authData.sessionToken) return null;
  if (window.SheetKeepAuth && typeof window.SheetKeepAuth.savePersistedSession === "function") {
    return window.SheetKeepAuth.savePersistedSession(safeStorage, authData);
  }
  try {
    safeStorage.set("sheetkeep_auth_session", JSON.stringify(authData));
  } catch (e) {}
  return authData;
}

function clearLocalSession() {
  if (window.SheetKeepAuth && typeof window.SheetKeepAuth.clearPersistedSession === "function") {
    window.SheetKeepAuth.clearPersistedSession(safeStorage);
  } else {
    safeStorage.remove("sheetkeep_auth_session");
  }
}

function isKnownStaticHost() {
  try {
    const h = String((window.location && window.location.hostname) || "").toLowerCase();
    return h.endsWith(".github.io") || h === "github.io";
  } catch (e) {
    return false;
  }
}

async function persistSessionCookie(authData) {
  if (!authData || !authData.userId || !authData.sessionToken) return "";
  if (localSessionEndpointAvailable === false || isKnownStaticHost()) return "";
  if (typeof navigator !== "undefined" && navigator.onLine === false) return serverApiToken;
  try {
    const res = await fetchJsonWithTimeout(
      resolveRelativeAppUrl("./api/session"),
      {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "SheetKeep"
        },
        body: JSON.stringify({
          userId: authData.userId,
          fullName: authData.fullName,
          email: authData.email,
          sessionToken: authData.sessionToken,
          theme: authData.theme || currentTheme
        })
      },
      5000
    );
    if (res.isHtml || res.status === 404 || res.status === 405) {
      localSessionEndpointAvailable = false;
      return "";
    }
    if (res.ok && res.json && res.json.apiToken) {
      localSessionEndpointAvailable = true;
      serverApiToken = String(res.json.apiToken);
    }
    return serverApiToken;
  } catch (e) {
    return serverApiToken;
  }
}

async function clearSessionCookie() {
  serverApiToken = "";
  if (localSessionEndpointAvailable === false) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    await fetch(resolveRelativeAppUrl("./api/session"), {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "X-Requested-With": "SheetKeep" }
    });
  } catch (e) {
    // Non-fatal
  }
}

function getPublicShareTokenFromLocation() {
  try {
    const params = new URLSearchParams(window.location.search || "");
    const fromQuery = String(params.get("share") || "").trim();
    if (fromQuery) return fromQuery;
    const match = String(window.location.pathname || "").match(/\/share\/([A-Za-z0-9_-]{12,128})\/?$/);
    if (match && match[1]) return match[1];
  } catch (e) {}
  return "";
}

function showAuthScreenFallback() {
  applyLoggedOutWhiteTheme();
  const pill = document.getElementById("header-loggedout-pill");
  const authScreen = document.getElementById("auth-screen");
  const appScreen = document.getElementById("app-screen");
  const sharedScreen = document.getElementById("shared-note-screen");
  const mobNav = document.getElementById("mobile-bottom-nav");
  const signedInActions = document.getElementById("header-signedin-actions");
  const searchWrap = document.getElementById("header-search-wrap");
  if (sharedScreen) sharedScreen.classList.add("hidden");
  if (appScreen) appScreen.classList.add("hidden");
  if (mobNav) mobNav.classList.add("hidden");
  if (signedInActions) signedInActions.classList.add("hidden");
  if (searchWrap) searchWrap.classList.remove("lg:flex");
  if (pill) pill.classList.remove("hidden");
  if (authScreen) authScreen.classList.remove("hidden");
  clearLoginFormFields();
  switchAuthTab("login");
  setAuthLoading(false);
  if (pwaController) pwaController.syncVisibility(false);
}

async function fetchServerCookieSession(timeoutMs) {
  if (localSessionEndpointAvailable === false || isKnownStaticHost()) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return null;
  }
  const ms = Number(timeoutMs) > 0 ? Number(timeoutMs) : 2500;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timerId = controller ? setTimeout(() => controller.abort(), ms) : null;
  try {
    const fetchOpts = {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store"
    };
    if (controller) fetchOpts.signal = controller.signal;
    const res = await fetch(resolveRelativeAppUrl("./api/session"), fetchOpts);
    if (res.status === 404 || res.status === 405) {
      localSessionEndpointAvailable = false;
      return null;
    }
    if (!res.ok) return null;
    const contentType = (res.headers && res.headers.get("content-type")) || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      localSessionEndpointAvailable = false;
      return null;
    }
    localSessionEndpointAvailable = true;
    const json = await res.json();
    if (json && json.authenticated && json.data && json.data.userId && json.data.sessionToken) {
      if (json.apiToken) serverApiToken = String(json.apiToken);
      return json.data;
    }
    return null;
  } catch (e) {
    return null;
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

async function restoreSessionOnLoad() {
  const shareToken = getPublicShareTokenFromLocation();
  if (shareToken) {
    // Check locally if user is already signed in so Back button label is contextual
    try {
      const localAuth = window.SheetKeepAuth && window.SheetKeepAuth.readPersistedSession
        ? window.SheetKeepAuth.readPersistedSession(safeStorage)
        : null;
      if (localAuth) {
        session = Object.assign({}, localAuth);
      }
    } catch (e) {}
    openPublicShareScreen(shareToken);
    return;
  }

  setAuthLoading(true);
  const hardTimeoutId = setTimeout(() => {
    if (isAuthLoading && !session) {
      showAuthScreenFallback();
    }
  }, 3500);
  try {
    const authResolver = window.SheetKeepAuth && window.SheetKeepAuth.resolveInitialAuthState;
    const result = authResolver
      ? await authResolver({
          storage: safeStorage,
          isOnline: typeof navigator === "undefined" ? true : navigator.onLine !== false,
          timeoutMs: 2500,
          fetchServerSession: () => fetchServerCookieSession(2500)
        })
      : { authenticated: false, session: null };

    if (result && result.authenticated && result.session) {
      safeStorage.remove("sheetkeep_active_tab");
      enterWorkspace(result.session, 0, {
        skipPersist: false,
        initialTab: "notes"
      });
      return;
    }

    showAuthScreenFallback();
  } catch (err) {
    // Never clear persisted local session on transient UI/runtime errors
    showAuthScreenFallback();
  } finally {
    clearTimeout(hardTimeoutId);
    setAuthLoading(false);
  }
}

function setWorkspaceTab(tab, options) {
  const opts = options && typeof options === "object" ? options : {};
  const prevTab = activeTab;
  if (typeof clearNoteSelection === "function" && selectedNoteIds.size > 0) {
    clearNoteSelection({ skipRender: true });
  }
  if (!opts.fromBack && !opts.skipHistory) {
    if (tab === "notes") {
      workspaceTabHistory = [];
    } else if (prevTab && prevTab !== tab && session) {
      if (workspaceTabHistory.length === 0 && prevTab !== "notes") {
        workspaceTabHistory.push("notes");
      }
      if (workspaceTabHistory[workspaceTabHistory.length - 1] !== prevTab) {
        workspaceTabHistory.push(prevTab);
        if (workspaceTabHistory.length > 15) {
          workspaceTabHistory = ["notes"].concat(workspaceTabHistory.slice(-14));
        }
      }
    }
  }
  activeTab = tab;
  safeStorage.remove("sheetkeep_active_tab");
  const isNotes = tab === "notes";
  const isShared = tab === "shared";
  const isArchive = tab === "archive";
  const isTrash = tab === "trash";
  const isProfile = tab === "profile";

  const notesView = document.getElementById("notes-workspace-view");
  const profileView = document.getElementById("profile-view");
  if (notesView) notesView.classList.toggle("hidden", isProfile);
  if (profileView) {
    const wasHidden = profileView.classList.contains("hidden");
    profileView.classList.toggle("hidden", !isProfile);
    if (isProfile) {
      if (wasHidden) {
        closeAllProfileSubpages({ force: true });
      }
      if (wasHidden || !profileView.classList.contains("profile-view-enter")) {
        profileView.classList.remove("profile-view-enter");
        void profileView.offsetWidth;
        profileView.classList.add("profile-view-enter");
      }
      if (typeof syncNotificationButtonsUI === "function") {
        syncNotificationButtonsUI();
      }
    } else {
      closeAllProfileSubpages({ force: true });
      profileView.classList.remove("profile-view-enter");
    }
  }

  const searchPlaceholder = isTrash
    ? "Search deleted notes..."
    : isArchive
      ? "Search archived notes..."
      : isShared
        ? "Search shared notes..."
        : isProfile
          ? "Search profile & settings..."
          : "Search notes, titles, or categories...";
  const deskSearch = document.getElementById("search-input");
  const mobSearch = document.getElementById("mobile-search-input");
  if (deskSearch) deskSearch.placeholder = searchPlaceholder;
  if (mobSearch) mobSearch.placeholder = searchPlaceholder;

  if (!isNotes) {
    setComposerExpanded(false);
  }

  const deskNewFab = document.getElementById("desk-new-note-fab");
  if (deskNewFab) {
    deskNewFab.classList.add("hidden");
    deskNewFab.classList.remove("inline-flex");
    deskNewFab.classList.toggle("lg:inline-flex", !isTrash);
  }

  const deskActive = "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-md shadow-indigo-500/20";
  const deskIdle = "text-slate-300 hover:bg-white/[0.05] hover:text-white";
  const deskNotes = document.getElementById("desk-nav-notes");
  const deskShared = document.getElementById("desk-nav-shared");
  const deskArchive = document.getElementById("desk-nav-archive");
  const deskTrash = document.getElementById("desk-nav-trash");
  const deskProfile = document.getElementById("desk-nav-profile");
  const deskActiveCount = document.getElementById("desk-active-count");
  const deskSharedCount = document.getElementById("desk-shared-count");
  const deskArchiveCount = document.getElementById("desk-archive-count");
  const deskTrashCount = document.getElementById("desk-trash-count");
  const countBadgeActive = "font-mono tabular-nums text-xs rounded-md bg-white/15 px-2 py-0.5 text-white";
  const countBadgeIdle = "font-mono tabular-nums text-xs text-slate-400";
  if (deskNotes) deskNotes.className = "w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all whitespace-nowrap min-h-[42px] " + (isNotes ? deskActive : deskIdle);
  if (deskShared) deskShared.className = "w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all whitespace-nowrap min-h-[42px] " + (isShared ? deskActive : deskIdle);
  if (deskArchive) deskArchive.className = "w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all whitespace-nowrap min-h-[42px] " + (isArchive ? deskActive : deskIdle);
  if (deskTrash) deskTrash.className = "w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all whitespace-nowrap min-h-[42px] " + (isTrash ? deskActive : deskIdle);
  if (deskProfile) deskProfile.className = "w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all whitespace-nowrap min-h-[42px] " + (isProfile ? deskActive : deskIdle);
  if (deskActiveCount) deskActiveCount.className = isNotes ? countBadgeActive : countBadgeIdle;
  if (deskSharedCount) deskSharedCount.className = isShared ? countBadgeActive : countBadgeIdle;
  if (deskArchiveCount) deskArchiveCount.className = isArchive ? countBadgeActive : countBadgeIdle;
  if (deskTrashCount) deskTrashCount.className = isTrash ? countBadgeActive : countBadgeIdle;

  syncMobileNavState();

  renderWorkspace();
  if (isShared && navigator.onLine !== false) {
    fetchSharedWithMe();
  }
  if (!opts.fromBack && typeof syncAppBackHistoryGuard === "function") {
    syncAppBackHistoryGuard();
  }
}

function syncMobileNavState() {
  const isNotes = activeTab === "notes";
  const isShared = activeTab === "shared";
  const isTrash = activeTab === "trash";
  const isProfile = activeTab === "profile";
  const isNewOpen = isNotes && typeof isComposerExpanded !== "undefined" && Boolean(isComposerExpanded);
  const isHomeSelected = isNotes && !isNewOpen;

  const mobNotes = document.getElementById("mob-nav-notes");
  const mobShared = document.getElementById("mob-nav-shared");
  const mobHome = document.getElementById("mob-nav-home");
  const mobHomeBadge = document.getElementById("mob-nav-home-badge");
  const mobTrash = document.getElementById("mob-nav-trash");
  const mobProfile = document.getElementById("mob-nav-profile");

  const mobBtnBase = "flex flex-col items-center justify-center h-[46px] mx-0.5 rounded-2xl border border-transparent gap-0.5 text-[10px] font-semibold active:scale-95 whitespace-nowrap ";
  const mobBtnActive = "mob-nav-active text-white";
  const mobBtnIdle = "text-slate-400 hover:text-slate-200";

  if (mobNotes) {
    mobNotes.className = mobBtnBase + (isNewOpen ? mobBtnActive : mobBtnIdle);
    mobNotes.setAttribute("aria-pressed", isNewOpen ? "true" : "false");
  }
  if (mobShared) {
    mobShared.className = mobBtnBase + (isShared ? mobBtnActive : mobBtnIdle);
    mobShared.setAttribute("aria-current", isShared ? "page" : "false");
  }
  if (mobHome) {
    mobHome.className = "group flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-semibold whitespace-nowrap " + (isHomeSelected ? "mob-nav-home-active text-indigo-300" : "text-slate-400");
    mobHome.setAttribute("aria-current", isHomeSelected ? "page" : "false");
  }
  if (mobHomeBadge) {
    mobHomeBadge.className =
      "-mt-6 h-[46px] w-[46px] rounded-[16px] bg-gradient-to-br from-[#5E5CE6] to-[#7C5CFF] border-[3px] border-[#0B0F17] flex items-center justify-center transition-all duration-200 group-hover:scale-105 group-active:scale-95";
  }
  if (mobTrash) {
    mobTrash.className = mobBtnBase + (isTrash ? mobBtnActive : mobBtnIdle);
    mobTrash.setAttribute("aria-current", isTrash ? "page" : "false");
  }
  if (mobProfile) {
    mobProfile.className = mobBtnBase + (isProfile ? mobBtnActive : mobBtnIdle);
    mobProfile.setAttribute("aria-current", isProfile ? "page" : "false");
  }
}

function enterWorkspace(authData, purgedCount, options) {
  const opts = options || {};
  session = Object.assign({}, authData);
  applyServerIdentityToSession(authData, { skipPersist: true, syncUI: false });
  const startTab =
    opts.initialTab === "trash" || opts.initialTab === "profile" || opts.initialTab === "shared" || opts.initialTab === "archive"
      ? opts.initialTab
      : "notes";
  activeTab = startTab;
  selectedTags = [];
  tagMatchMode = "any";
  syncSearchInputs("");

  const storedTheme = safeStorage.get("sheetkeep_theme");
  const isValidThemePref = (v) => v === "light" || v === "dark" || v === "system";
  const targetTheme =
    authData && isValidThemePref(authData.theme)
      ? authData.theme
      : (isValidThemePref(storedTheme) ? storedTheme : "system");
  applyTheme(targetTheme);
  const sessionToPersist = Object.assign({}, session, { theme: currentTheme });
  persistLocalSession(sessionToPersist);
  const cookiePromise = !opts.skipPersist
    ? persistSessionCookie(sessionToPersist)
    : ensureServerApiToken();

  const badgeOut = document.getElementById("brand-badge-loggedout");
  const pillOut = document.getElementById("header-loggedout-pill");
  const searchWrap = document.getElementById("header-search-wrap");
  const signedInActions = document.getElementById("header-signedin-actions");
  const authScreen = document.getElementById("auth-screen");
  const sharedScreen = document.getElementById("shared-note-screen");
  const appScreen = document.getElementById("app-screen");
  const mobNav = document.getElementById("mobile-bottom-nav");

  if (badgeOut) badgeOut.classList.remove("hidden");
  if (pillOut) pillOut.classList.add("hidden");
  if (searchWrap) searchWrap.classList.add("lg:flex");
  if (signedInActions) signedInActions.classList.remove("hidden");
  if (authScreen) authScreen.classList.add("hidden");
  if (sharedScreen) sharedScreen.classList.add("hidden");
  if (appScreen) appScreen.classList.remove("hidden");
  if (mobNav) mobNav.classList.remove("hidden");
  setAuthLoading(false);
  if (pwaController) pwaController.syncVisibility(true);

  syncProfileIdentityUI();
  setProfileEditMode(false);

  notes = loadCache();
  workspaceTabHistory = [];
  setComposerExpanded(false);
  setWorkspaceTab(startTab, { skipHistory: true });

  if (purgedCount && purgedCount > 0) {
    notify("info", "Trash Cleaned", "Removed " + purgedCount + " expired note(s) from Trash.");
  }
  isHandlingRemoteLogout = false;
  startSessionWatcher();
  startAutoSync();
  startReminderWatcher();
  if (navigator.onLine !== false) {
    Promise.resolve(cookiePromise).finally(() => {
      syncFromSheets(true, false);
    });
  }
}

async function logoutUser(options) {
  const opts =
    typeof options === "boolean"
      ? { explicit: true, silentToast: options }
      : (options && typeof options === "object" && !(options instanceof Event))
        ? options
        : { explicit: true, silentToast: false };

  if (reorderTimer) { clearTimeout(reorderTimer); reorderTimer = null; }
  stopSessionWatcher();
  stopAutoSync();
  stopReminderWatcher();
  const prevSession = session;
  session = null;
  isHandlingRemoteLogout = false;
  backgroundSyncInFlight = false;
  lastSyncedOneSignalSubId = "";
  serverApiToken = "";
  notes = [];
  sharedWithMe = [];
  ownedSharesMap = new Map();
  workspaceTabHistory = [];
  safeStorage.remove("sheetkeep_active_tab");

  // Only clear frontend session credentials on logout (manual or auto-logout).
  // Never call OneSignal.logout(), never unsubscribe, and never clear the cached
  // OneSignal Push Subscription ID so reminders keep reaching the last login device.
  if (opts.explicit !== false) {
    clearLocalSession();
    clearSessionCookie();
  }
  if (
    typeof window !== "undefined" &&
    window.SheetKeepDrive &&
    typeof window.SheetKeepDrive.clearAllCache === "function"
  ) {
    window.SheetKeepDrive.clearAllCache();
  }
  if (prevSession && !opts.skipRemoteLogout) {
    apiPost({ action: "logout", userId: prevSession.userId, sessionToken: prevSession.sessionToken }).catch(() => {});
  }
  if (opts.explicit !== false && window.NoteVaultBackend && typeof window.NoteVaultBackend.signOutFirebaseAuth === "function") {
    window.NoteVaultBackend.signOutFirebaseAuth().catch(() => {});
  }
  closeEditModal();
  closeShareModal();
  closeEmptyBinModal();
  closeDeleteNoteModal();
  closeAllProfileSubpages({ force: true });
  if (typeof closeProfileAvatarSheet === "function") closeProfileAvatarSheet();
  if (typeof clearNoteSelection === "function") clearNoteSelection({ skipRender: true });

  const badgeOut = document.getElementById("brand-badge-loggedout");
  const pillOut = document.getElementById("header-loggedout-pill");
  const searchWrap = document.getElementById("header-search-wrap");
  const signedInActions = document.getElementById("header-signedin-actions");
  const deskNewFab = document.getElementById("desk-new-note-fab");
  const mobileSearchBar = document.getElementById("mobile-search-bar");
  const appScreen = document.getElementById("app-screen");
  const sharedScreen = document.getElementById("shared-note-screen");
  const mobNav = document.getElementById("mobile-bottom-nav");
  const authScreen = document.getElementById("auth-screen");

  closeMobCreateMenu();
  if (badgeOut) badgeOut.classList.remove("hidden");
  if (pillOut) pillOut.classList.remove("hidden");
  if (searchWrap) searchWrap.classList.remove("lg:flex");
  if (signedInActions) signedInActions.classList.add("hidden");
  if (deskNewFab) {
    deskNewFab.classList.add("hidden");
    deskNewFab.classList.remove("inline-flex");
    deskNewFab.classList.add("lg:inline-flex");
  }
  setComposerExpanded(false);
  if (mobileSearchBar) mobileSearchBar.classList.add("hidden");
  if (appScreen) appScreen.classList.add("hidden");
  if (sharedScreen) sharedScreen.classList.add("hidden");
  if (mobNav) mobNav.classList.add("hidden");
  if (authScreen) authScreen.classList.remove("hidden");
  applyLoggedOutWhiteTheme();
  setAuthLoading(false);
  if (pwaController) pwaController.syncVisibility(false);
  if (opts.explicit !== false) {
    isSmartLoggedOut = true;
    resetSignupVerifyPanel();
    resetForgotResetPanel();
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete("view");
      nextUrl.searchParams.set("logged_out", "true");
      window.history.replaceState({ noteVaultNavRoot: true }, "", nextUrl.pathname + nextUrl.search + nextUrl.hash);
    } catch (e) {}
  }
  clearLoginFormFields();
  switchAuthTab("login");
  if (!opts.silentToast) {
    showNoteVaultToast("success", "Successfully logged out.");
  }
}

let loginFieldsUserTouched = false;
let loginSweepTimers = [];
let loginReadonlyTimer = null;
let loginClearNonce = 0;

function clearLoginSweepTimers() {
  loginSweepTimers.forEach((id) => clearTimeout(id));
  loginSweepTimers = [];
}

function unlockLoginFormFields() {
  loginFieldsUserTouched = true;
  clearLoginSweepTimers();
  if (loginReadonlyTimer) {
    clearTimeout(loginReadonlyTimer);
    loginReadonlyTimer = null;
  }
  const emailEl = document.getElementById("login-email");
  const passEl = document.getElementById("login-password");
  if (emailEl) emailEl.readOnly = false;
  if (passEl) passEl.readOnly = false;
}

function resetLoginFieldDomValues() {
  const loginForm = document.getElementById("login-form");
  if (loginForm && typeof loginForm.reset === "function") {
    loginForm.reset();
  }
  const emailEl = document.getElementById("login-email");
  const passEl = document.getElementById("login-password");
  loginClearNonce += 1;
  if (emailEl) {
    emailEl.value = "";
    emailEl.defaultValue = "";
    emailEl.removeAttribute("value");
    emailEl.setAttribute("autocomplete", "off");
    emailEl.setAttribute("name", "nv_user_" + loginClearNonce);
  }
  if (passEl) {
    passEl.value = "";
    passEl.defaultValue = "";
    passEl.removeAttribute("value");
    passEl.setAttribute("autocomplete", "new-password");
    passEl.setAttribute("name", "nv_pass_" + loginClearNonce);
  }
  setPasswordFieldVisibility("login-password", "toggle-password-btn", "eye-icon", false, "password");
  const toggleBtn = document.getElementById("toggle-password-btn");
  if (toggleBtn) toggleBtn.setAttribute("aria-pressed", "false");
}

function clearLoginFormFields() {
  loginFieldsUserTouched = false;
  clearLoginSweepTimers();
  if (loginReadonlyTimer) {
    clearTimeout(loginReadonlyTimer);
    loginReadonlyTimer = null;
  }
  const active = document.activeElement;
  if (active && (active.id === "login-email" || active.id === "login-password") && typeof active.blur === "function") {
    active.blur();
  }
  const emailEl = document.getElementById("login-email");
  const passEl = document.getElementById("login-password");
  if (emailEl) emailEl.readOnly = true;
  if (passEl) passEl.readOnly = true;
  resetLoginFieldDomValues();

  loginReadonlyTimer = setTimeout(() => {
    loginReadonlyTimer = null;
    if (emailEl) emailEl.readOnly = false;
    if (passEl) passEl.readOnly = false;
  }, 350);

  const sweep = () => {
    if (loginFieldsUserTouched) return;
    const authScreen = document.getElementById("auth-screen");
    if (authScreen && authScreen.classList.contains("hidden")) return;
    const curEmail = document.getElementById("login-email");
    const curPass = document.getElementById("login-password");
    if ((curEmail && curEmail.value) || (curPass && curPass.value)) {
      resetLoginFieldDomValues();
    }
  };
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(sweep);
  }
  [80, 250, 550, 1000].forEach((delay) => {
    loginSweepTimers.push(setTimeout(sweep, delay));
  });
}

(function wireLoginFieldAntiAutofill() {
  ["login-email", "login-password"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    ["pointerdown", "mousedown", "touchstart", "focus", "keydown", "paste"].forEach((evt) => {
      el.addEventListener(
        evt,
        (e) => {
          if (e && e.isTrusted === false) return;
          unlockLoginFormFields();
        },
        { passive: true }
      );
    });
  });
  window.addEventListener("pageshow", () => {
    if (!session) {
      clearLoginFormFields();
    }
  });
})();

async function resolveServerNoteId(noteId) {
  const rawId = String(noteId || "").trim();
  if (!rawId) return "";
  if (resolvedTempIds.has(rawId)) {
    return resolvedTempIds.get(rawId);
  }
  if (pendingAdds.has(rawId)) {
    try {
      const resolved = await pendingAdds.get(rawId);
      if (resolved) return resolved;
    } catch (_) {}
  }
  return resolvedTempIds.get(rawId) || rawId;
}

function syncCreateNoteToServer(tempId, notePayload) {
  if (!session || !session.userId || !session.sessionToken) {
    return Promise.resolve("");
  }

  const task = (async () => {
    try {
      const cleanRemAt = getNoteReminderAt({ Reminder_At: notePayload.reminderAt });
      const subId = cleanRemAt
        ? await waitForOneSignalSubscriptionId(2500)
        : getOneSignalSubscriptionId();
      const payloadBg = getNormalizedBackgroundKey(
        notePayload.background !== undefined
          ? notePayload.background
          : getNoteMeta(tempId).background
      );
      const res = await apiPost({
        action: "add",
        userId: session.userId,
        sessionToken: session.sessionToken,
        title: notePayload.title,
        category: notePayload.category,
        content: notePayload.content,
        color: notePayload.color,
        background: payloadBg,
        pinned: String(Boolean(notePayload.pinned)),
        reminderAt: cleanRemAt,
        subscriptionId: subId,
        attachments: serializeAttachmentsForServer(notePayload.attachments)
      });

      if (res && res.success && res.data && res.data.Note_ID) {
        const realId = String(res.data.Note_ID);
        resolvedTempIds.set(tempId, realId);

        let followUpEdit = null;
        let followUpTrash = false;
        let followUpPin = null;

        if (window.SheetKeepUtils && typeof window.SheetKeepUtils.reconcileOptimisticNote === "function") {
          const rec = window.SheetKeepUtils.reconcileOptimisticNote(notes, tempId, res.data);
          notes = rec.notes;
          if (rec.localEdited && rec.mergedNote) followUpEdit = rec.mergedNote;
          if (rec.localTrashed) followUpTrash = true;
          if (rec.localPinnedChanged && rec.mergedNote) followUpPin = Boolean(rec.mergedNote.Pinned);
        } else {
          notes = notes.map((n) =>
            n.Note_ID === tempId ? Object.assign({}, res.data, { Note_ID: realId, Pinned: n.Pinned, Reminder_At: n.Reminder_At }) : n
          );
        }

        // Migrate pin/reminder/meta overrides & active edit modal ID if open
        if (session) {
          const tempMeta = getNoteMeta(tempId);
          const mergedBg = getNormalizedBackgroundKey(
            (followUpEdit && followUpEdit.Background) ||
              (res.data.Background !== undefined ? res.data.Background : tempMeta.background)
          );
          if (tempMeta && (tempMeta.background !== "none" || (tempMeta.attachments && tempMeta.attachments.length > 0) || mergedBg !== "none")) {
            setNoteMeta(realId, {
              background: mergedBg,
              attachments: Array.isArray(tempMeta.attachments) ? tempMeta.attachments.slice() : []
            });
            clearNoteMeta(tempId);
          }
          const pinMap = loadPinOverrides(session.userId);
          if (Object.prototype.hasOwnProperty.call(pinMap, tempId)) {
            pinMap[realId] = pinMap[tempId];
            delete pinMap[tempId];
            savePinOverrides(session.userId, pinMap);
          }
          if (typeof res.data.Pinned === "boolean" && followUpPin === null) {
            clearPinOverride(realId);
          }
          const remMap = loadReminderOverrides(session.userId);
          if (Object.prototype.hasOwnProperty.call(remMap, tempId)) {
            remMap[realId] = remMap[tempId];
            delete remMap[tempId];
            saveReminderOverrides(session.userId, remMap);
          }
          if (Object.prototype.hasOwnProperty.call(res.data, "Reminder_At") && !followUpEdit) {
            clearReminderOverride(realId);
          }
        }
        const editIdInp = document.getElementById("edit-id");
        if (editIdInp && editIdInp.value === tempId) {
          editIdInp.value = realId;
        }
        if (shareModalNote && shareModalNote.Note_ID === tempId) {
          shareModalNote = Object.assign({}, shareModalNote, { Note_ID: realId });
        }

        saveCache();
        renderWorkspace();
        if (!followUpEdit && getNoteReminderAt(res.data)) {
          const targetSubId = res.data.Subscription_ID || (session && (session.lastDeviceId || session.latestDeviceId)) || subId;
          scheduleOneSignalReminderPush({
            subscriptionId: targetSubId,
            title: res.data.Title || notePayload.title || "NoteVault Reminder",
            message: res.data.Content || notePayload.content || "You have a scheduled note reminder.",
            sendAfter: getNoteReminderAt(res.data)
          });
        }

        if (followUpEdit && session) {
          const followRemAt = getNoteReminderAt(followUpEdit);
          const followSubId = followRemAt
            ? await waitForOneSignalSubscriptionId(2500)
            : getOneSignalSubscriptionId();
          apiPost({
            action: "edit",
            userId: session.userId,
            sessionToken: session.sessionToken,
            noteId: realId,
            title: followUpEdit.Title,
            category: followUpEdit.Category,
            content: followUpEdit.Content,
            color: followUpEdit.Color,
            background: getNormalizedBackgroundKey(followUpEdit.Background || getNoteMeta(realId).background),
            pinned: String(Boolean(followUpEdit.Pinned)),
            reminderAt: followRemAt,
            subscriptionId: followSubId
          }).then((editRes) => {
            if (!editRes || !editRes.success) {
              notify("error", "Update Failed", (editRes && editRes.message) || "Follow-up reminder edit failed.");
            }
          }).catch((editErr) => {
            notify("error", "Update Failed", (editErr && editErr.message) ? editErr.message : "Follow-up reminder edit failed.");
          });
        } else if (followUpPin !== null && session) {
          apiPost({
            action: "pin",
            userId: session.userId,
            sessionToken: session.sessionToken,
            noteId: realId,
            pinned: String(followUpPin)
          }).catch(() => {});
        }
        if (followUpTrash && session) {
          apiPost({
            action: "trash",
            userId: session.userId,
            sessionToken: session.sessionToken,
            noteId: realId
          }).catch(() => {});
        }
        return realId;
      }

      if (res && typeof res.message === "string" && res.message.toLowerCase().includes("unauthorized")) {
        notify("error", "Session Expired", "Please sign out and sign back in to sync changes.");
      } else if (res && res.success === false && res.message) {
        notify("error", "Sync Issue", res.message);
      }
      return "";
    } catch (err) {
      // Keep optimistic note in localStorage cache so user never loses work offline;
      // syncFromSheets() will flush pending TEMP_ notes when connection is restored.
      return "";
    } finally {
      pendingAdds.delete(tempId);
    }
  })();

  pendingAdds.set(tempId, task);
  return task;
}

async function flushPendingLocalNotes() {
  if (!session || navigator.onLine === false) return;
  const unsynced = notes.filter(
    (n) => n && typeof n.Note_ID === "string" && n.Note_ID.startsWith("TEMP_") && n.Status === "Active" && !pendingAdds.has(n.Note_ID)
  );
  for (const item of unsynced) {
    const itemMeta = getNoteMeta(item.Note_ID);
    await syncCreateNoteToServer(item.Note_ID, {
      title: item.Title,
      category: item.Category || "",
      content: item.Content || "",
      color: item.Color || "white",
      background: getNoteBackgroundKey(item, itemMeta),
      pinned: isNotePinned(item),
      reminderAt: getNoteReminderAt(item),
      attachments: Array.isArray(item.Attachments) ? item.Attachments : (itemMeta.attachments || [])
    });
  }
}

function computeNotesSignature(list) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.computeNotesListSignature === "function") {
    return window.SheetKeepUtils.computeNotesListSignature(list);
  }
  if (!Array.isArray(list)) return "";
  return list
    .map((n) => [
      n.Note_ID || "",
      n.Updated_At || "",
      n.Title || "",
      n.Category || "",
      n.Content || "",
      n.Color || "",
      n.Status || "",
      n.Trashed_At || "",
      n.Sort_Order !== undefined && n.Sort_Order !== null ? n.Sort_Order : "",
      isNotePinned(n) ? "1" : "0",
      getNoteReminderAt(n)
    ].join("\x1f"))
    .sort()
    .join("\x1e");
}

async function syncFromSheets(silent, notifyOnSuccess) {
  if (!session) return;
  const spinA = document.getElementById("manual-sync-icon");
  const spinB = document.getElementById("profile-sync-icon");
  if (!silent) {
    if (spinA) spinA.classList.add("animate-spin");
    if (spinB) spinB.classList.add("animate-spin");
  }
  try {
    await flushPendingLocalNotes();
    const startEpoch = mutationEpoch;
    const startAvatarEpoch = avatarMutationEpoch;
    const prevSignature = silent ? computeNotesSignature(notes) : "";
    const res = await apiGet({
      action: "fetch",
      userId: session.userId,
      sessionToken: session.sessionToken
    });
    if (res.success && Array.isArray(res.data)) {
      lastBackgroundSyncAt = Date.now();
      lastSessionCheckAt = lastBackgroundSyncAt;
      // Protect optimistic local edits/creates that happened while fetch was in flight
      if (mutationEpoch !== startEpoch || pendingAdds.size > 0) {
        return;
      }
      const mergedServer = mergeWithReminderOverrides(mergeWithPinOverrides(res.data)).map((srvNote) => {
        if (!srvNote || !srvNote.Note_ID) return srvNote;
        const localMeta = getNoteMeta(srvNote.Note_ID);
        if (srvNote.Background !== undefined && srvNote.Background !== null) {
          const normBg = getNormalizedBackgroundKey(srvNote.Background);
          if (localMeta.background !== normBg) {
            setNoteMeta(srvNote.Note_ID, { background: normBg });
          }
          return Object.assign({}, srvNote, { Background: normBg });
        }
        return Object.assign({}, srvNote, {
          Background: getNormalizedBackgroundKey(localMeta && localMeta.background)
        });
      });
      const nextNotes =
        window.SheetKeepUtils && typeof window.SheetKeepUtils.mergeNotesWithUnsynced === "function"
          ? window.SheetKeepUtils.mergeNotesWithUnsynced(mergedServer, notes)
          : mergedServer;
      const nextSignature = silent ? computeNotesSignature(nextNotes) : "";
      let themeChanged = false;
      notes = nextNotes;
      saveCache();
      if (res.theme === "light" || res.theme === "dark" || res.theme === "system") {
        if (res.theme !== currentTheme) {
          themeChanged = true;
          applyTheme(res.theme);
          const updatedSession = Object.assign({}, session, { theme: res.theme });
          session = updatedSession;
          persistLocalSession(updatedSession);
          persistSessionCookie(updatedSession);
        }
      }
      const syncIdentityPayload = {
        fullName: res.fullName,
        email: res.email,
        username: res.username
      };
      if (avatarMutationEpoch === startAvatarEpoch) {
        syncIdentityPayload.avatarUrl = res.avatarUrl;
        syncIdentityPayload.avatarRemoved = res.avatarRemoved;
        syncIdentityPayload.avatarDriveFileId = res.avatarDriveFileId;
      }
      applyServerIdentityToSession(syncIdentityPayload, {
        persistCookie: true,
        syncUI: true,
        preserveInputs: activeProfileSubpage === "profile-details-modal"
      });
      if (!silent || themeChanged || nextSignature !== prevSignature) {
        renderWorkspace();
      }
      checkDueReminders();
      const liveSubId = getOneSignalSubscriptionId();
      const serverLastDeviceId =
        res && typeof res.lastDeviceId === "string"
          ? res.lastDeviceId.trim()
          : res && typeof res.latestDeviceId === "string"
            ? res.latestDeviceId.trim()
            : undefined;
      if (
        serverLastDeviceId !== undefined &&
        session &&
        (session.lastDeviceId !== serverLastDeviceId || session.latestDeviceId !== serverLastDeviceId)
      ) {
        session = Object.assign({}, session, {
          lastDeviceId: serverLastDeviceId,
          latestDeviceId: serverLastDeviceId
        });
        persistLocalSession(session);
        persistSessionCookie(session);
      }
      if (liveSubId) {
        const userDeviceMismatch =
          serverLastDeviceId !== undefined && serverLastDeviceId !== liveSubId;
        const needsSubSync =
          userDeviceMismatch ||
          notes.some((n) => {
            if (!n || n.Status !== "Active" || !getNoteReminderAt(n)) return false;
            const rowSub = String(n.Subscription_ID || "").trim();
            const rowErr = getCleanReminderError(n);
            return (
              !rowSub ||
              rowSub.toUpperCase() === "N/A" ||
              rowSub !== liveSubId ||
              rowErr.indexOf("Missing Subscription_ID") !== -1 ||
              rowErr.indexOf("Missing LatestDeviceID") !== -1
            );
          });
        if (needsSubSync) {
          syncSubscriptionIdToServer(true);
        }
      }
      if (res.purgedCount && res.purgedCount > 0) {
        notify("info", "Trash Cleaned", "Removed " + res.purgedCount + " expired note(s).");
      } else if (notifyOnSuccess) {
        notify("success", "Notes Updated", "Your workspace is up to date.");
      }
    } else if (isUnauthorizedSessionResponse(res)) {
      handleRemoteSessionInvalidated(res);
      return;
    } else if (!silent) {
      notify("error", "Unable to Refresh", "Could not refresh notes right now. Please try again.");
    }
    refreshSharingState();
  } catch (e) {
    if (!silent) notify("error", "Unable to Refresh", "Could not refresh notes right now. Please try again.");
  } finally {
    if (spinA) spinA.classList.remove("animate-spin");
    if (spinB) spinB.classList.remove("animate-spin");
  }
}

function getNoteTags(note) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.parseNoteTags === "function") {
    return window.SheetKeepUtils.parseNoteTags(note);
  }
  const cat = String((note && note.Category) || "").trim();
  if (!cat || cat === "N/A") return [];
  return cat.split(",").map((s) => s.trim()).filter(Boolean);
}

function getTagKey(tag) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeTagKey === "function") {
    return window.SheetKeepUtils.normalizeTagKey(tag);
  }
  return String(tag || "").trim().toLowerCase();
}

function isTagSelected(tag) {
  const key = getTagKey(tag);
  if (!key) return false;
  return selectedTags.some((t) => getTagKey(t) === key);
}

function toggleTagFilter(tag, switchToNotes) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.toggleTagSelection === "function") {
    selectedTags = window.SheetKeepUtils.toggleTagSelection(selectedTags, tag);
  } else {
    const key = getTagKey(tag);
    if (!key || key === "all") selectedTags = [];
    else if (isTagSelected(tag)) selectedTags = selectedTags.filter((t) => getTagKey(t) !== key);
    else selectedTags = selectedTags.concat(tag);
  }
  if (switchToNotes && activeTab !== "notes") {
    setWorkspaceTab("notes");
  } else {
    renderWorkspace();
  }
}

function clearTagFilters() {
  selectedTags = [];
  tagMatchMode = "any";
  renderWorkspace();
}

function setTagMatchMode(mode) {
  tagMatchMode = mode === "all" ? "all" : "any";
  renderWorkspace();
}

function syncTagMatchButtons() {
  ["sidebar-match-any", "grid-match-any"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute("aria-pressed", String(tagMatchMode !== "all"));
  });
  ["sidebar-match-all", "grid-match-all"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute("aria-pressed", String(tagMatchMode === "all"));
  });
}

function renderSidebarCategories(tagEntries, totalActiveCount, isNotNotesTab) {
  const list = document.getElementById("sidebar-category-list");
  const clearBtn = document.getElementById("sidebar-clear-tags-btn");
  const matchWrap = document.getElementById("sidebar-tag-match-wrap");
  if (!list) return;

  const hasSelected = selectedTags.length > 0;
  if (clearBtn) clearBtn.classList.toggle("hidden", !hasSelected);
  if (matchWrap) matchWrap.classList.toggle("hidden", selectedTags.length < 2);
  syncTagMatchButtons();

  const entries = tagEntries;
  const sidebarSig = JSON.stringify({
    total: totalActiveCount || 0,
    notNotes: Boolean(isNotNotesTab),
    selected: selectedTags.slice().sort(),
    entries: entries.map((e) => [e.tag, e.count || 0])
  });
  if (list.dataset.renderSig === sidebarSig) return;
  list.dataset.renderSig = sidebarSig;
  list.textContent = "";

  // "All Notes" clear-filter row
  const allBtn = document.createElement("button");
  allBtn.type = "button";
  const allActive = !isNotNotesTab && !hasSelected;
  allBtn.setAttribute("aria-pressed", String(allActive));
  allBtn.className =
    "w-full flex items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap " +
    (allActive
      ? "bg-white/[0.08] text-white font-semibold"
      : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200");

  const allLeft = document.createElement("span");
  allLeft.className = "flex items-center gap-2.5 min-w-0";
  const allDot = document.createElement("span");
  allDot.setAttribute("aria-hidden", "true");
  allDot.className = "h-2 w-2 rounded-full shrink-0";
  allDot.style.backgroundColor = "#94A3B8";
  const allLbl = document.createElement("span");
  allLbl.className = "truncate";
  allLbl.textContent = "All Notes";
  allLeft.appendChild(allDot);
  allLeft.appendChild(allLbl);

  const allCount = document.createElement("span");
  allCount.className = "font-mono tabular-nums text-[11px] text-slate-500 shrink-0";
  allCount.textContent = String(totalActiveCount || 0);

  allBtn.appendChild(allLeft);
  allBtn.appendChild(allCount);
  allBtn.addEventListener("click", () => {
    selectedTags = [];
    if (activeTab !== "notes") {
      setWorkspaceTab("notes");
    } else {
      renderWorkspace();
    }
  });
  list.appendChild(allBtn);

  entries.forEach((entry, idx) => {
    const tag = entry.tag;
    const isActive = !isNotNotesTab && isTagSelected(tag);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.tag = tag;
    btn.setAttribute("aria-pressed", String(isActive));
    btn.className =
      "sidebar-tag-btn w-full flex items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap " +
      (isActive
        ? "font-semibold"
        : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200");

    const left = document.createElement("span");
    left.className = "flex items-center gap-2.5 min-w-0";

    const indicator = document.createElement("span");
    indicator.setAttribute("aria-hidden", "true");
    indicator.className = "sidebar-tag-check h-4 w-4 rounded-[5px] flex items-center justify-center shrink-0 transition-colors";
    if (isActive) {
      indicator.innerHTML = '<svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    } else {
      const dot = document.createElement("span");
      dot.className = "h-2 w-2 rounded-full";
      dot.style.backgroundColor = getCategoryDotColor(tag, idx + 1);
      indicator.appendChild(dot);
    }

    const lbl = document.createElement("span");
    lbl.className = "truncate";
    lbl.textContent = tag;

    left.appendChild(indicator);
    left.appendChild(lbl);

    const countEl = document.createElement("span");
    countEl.className = "font-mono tabular-nums text-[11px] shrink-0 " + (isActive ? "text-indigo-200" : "text-slate-500");
    countEl.textContent = String(entry.count || 0);

    btn.appendChild(left);
    btn.appendChild(countEl);
    btn.addEventListener("click", () => {
      toggleTagFilter(tag, true);
    });
    list.appendChild(btn);
  });
}

function reconcileGridCards(grid, entries) {
  if (!grid) return;
  const existingByKey = new Map();
  Array.from(grid.children).forEach((child) => {
    const key = child && child.dataset ? child.dataset.cardKey : "";
    if (key && !existingByKey.has(key)) {
      existingByKey.set(key, child);
    }
  });

  const desiredKeys = new Set();
  const orderedNodes = [];
  entries.forEach((entry) => {
    desiredKeys.add(entry.key);
    const existing = existingByKey.get(entry.key);
    if (existing && existing.dataset.cardSig === entry.sig) {
      orderedNodes.push(existing);
    } else {
      const built = entry.build();
      built.dataset.cardKey = entry.key;
      built.dataset.cardSig = entry.sig;
      orderedNodes.push(built);
    }
  });

  // Remove stale nodes not present in the next render
  Array.from(grid.children).forEach((child) => {
    const key = child && child.dataset ? child.dataset.cardKey : "";
    if (!key || !desiredKeys.has(key) || !orderedNodes.includes(child)) {
      grid.removeChild(child);
    }
  });

  // Reconcile order in place; skip DOM moves when already in exact slot
  let cursor = grid.firstElementChild;
  orderedNodes.forEach((node) => {
    if (node === cursor) {
      cursor = cursor.nextElementSibling;
    } else {
      grid.insertBefore(node, cursor);
    }
  });

  if (grid.id === "notes-grid") {
    applyNotesMasonryLayout(grid);
    scheduleNotesMasonryLayout(grid);
  }
}

const NOTES_MASONRY_ROW_PX = 4;

function ensureNotesMasonryListeners(grid) {
  if (typeof window === "undefined") return;
  if (!notesMasonryListenersBound) {
    notesMasonryListenersBound = true;
    window.addEventListener("resize", () => scheduleNotesMasonryLayout());
    window.addEventListener("orientationchange", () => scheduleNotesMasonryLayout());
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(() => scheduleNotesMasonryLayout()).catch(() => {});
    }
  }
  if (grid && grid.dataset.masonryLoadBound !== "1") {
    grid.dataset.masonryLoadBound = "1";
    grid.addEventListener("load", () => scheduleNotesMasonryLayout(grid), true);
  }
  if (typeof ResizeObserver === "function" && grid) {
    if (!notesMasonryResizeObserver || notesMasonryObservedGrid !== grid) {
      if (notesMasonryResizeObserver) {
        try { notesMasonryResizeObserver.disconnect(); } catch (err) {}
      }
      notesMasonryObservedGrid = grid;
      notesMasonryResizeObserver = new ResizeObserver(() => {
        if (!isNoteDragging) {
          scheduleNotesMasonryLayout(grid);
        }
      });
    }
  }
}

function applyNotesMasonryLayout(gridEl) {
  const grid = gridEl || (typeof document !== "undefined" ? document.getElementById("notes-grid") : null);
  if (!grid || isNoteDragging) return;
  if (!grid.classList.contains("notes-masonry")) {
    grid.classList.add("notes-masonry");
  }
  ensureNotesMasonryListeners(grid);

  const cards = Array.from(grid.children).filter(
    (el) => el && el.classList && el.classList.contains("note-card")
  );
  if (cards.length === 0) return;

  const computed = typeof window !== "undefined" ? window.getComputedStyle(grid) : null;
  const parsedGap = computed ? parseFloat(computed.columnGap) : NaN;
  const fallbackGap = typeof window !== "undefined" && window.innerWidth >= 640 ? 16 : 12;
  const gapPx = Number.isFinite(parsedGap) ? parsedGap : fallbackGap;

  // Read phase: measure natural un-transformed heights first to avoid layout thrashing
  const heights = cards.map((card) => card.offsetHeight);

  // Write phase: assign exact masonry row spans (exact gap with 4px tracks)
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const h = heights[i];
    if (h <= 0) continue;
    const span = Math.max(1, Math.ceil((h + gapPx) / NOTES_MASONRY_ROW_PX));
    const nextGridRowEnd = "span " + span;
    if (card.style.gridRowEnd !== nextGridRowEnd) {
      card.style.gridRowEnd = nextGridRowEnd;
    }
    if (notesMasonryResizeObserver && card.dataset.masonryObserved !== "1") {
      card.dataset.masonryObserved = "1";
      try { notesMasonryResizeObserver.observe(card); } catch (err) {}
    }
  }
}

function scheduleNotesMasonryLayout(gridEl) {
  if (typeof window === "undefined" || isNoteDragging) return;
  if (notesMasonryRaf) return;
  const target = gridEl || document.getElementById("notes-grid");
  notesMasonryRaf = window.requestAnimationFrame(() => {
    notesMasonryRaf = 0;
    applyNotesMasonryLayout(target);
  });
}

function renderWorkspace() {
  const utils = window.SheetKeepUtils;
  const nowMs = Date.now();
  const rawActive = notes.filter((n) => n.Status === "Active");
  const activeList =
    utils && typeof utils.sortActiveNotes === "function"
      ? utils.sortActiveNotes(rawActive, nowMs)
      : rawActive.sort((a, b) => {
          const ar = getNoteReminderAt(a);
          const br = getNoteReminderAt(b);
          const aUrgent = isNoteReminderUrgent(ar, nowMs) ? 1 : 0;
          const bUrgent = isNoteReminderUrgent(br, nowMs) ? 1 : 0;
          if (aUrgent !== bUrgent) return bUrgent - aUrgent;
          if (aUrgent && bUrgent) {
            const diff = new Date(ar).getTime() - new Date(br).getTime();
            if (diff !== 0) return diff;
          }
          const ap = isNotePinned(a) ? 1 : 0;
          const bp = isNotePinned(b) ? 1 : 0;
          if (ap !== bp) return bp - ap;
          return Number(a.Sort_Order) - Number(b.Sort_Order);
        });
  const archivedList = notes.filter((n) => n.Status === "Archived");
  const trashedList = notes.filter((n) => n.Status === "Trashed");
  const tagEntries =
    utils && typeof utils.collectTagsWithCounts === "function"
      ? utils.collectTagsWithCounts(activeList)
      : [];
  if (utils && typeof utils.pruneSelectedTags === "function") {
    selectedTags = utils.pruneSelectedTags(selectedTags, tagEntries);
  }
  const hasTagFilter = selectedTags.length > 0;

  const deskActiveEl = document.getElementById("desk-active-count");
  const deskSharedEl = document.getElementById("desk-shared-count");
  const deskArchiveEl = document.getElementById("desk-archive-count");
  const deskTrashEl = document.getElementById("desk-trash-count");
  const mobActiveEl = document.getElementById("mob-active-count");
  const mobSharedEl = document.getElementById("mob-shared-count");
  const mobTrashEl = document.getElementById("mob-trash-count");
  const profActiveEl = document.getElementById("profile-active-count");
  const profPinnedEl = document.getElementById("profile-pinned-count");
  const profSharedEl = document.getElementById("profile-shared-count");
  const profTrashEl = document.getElementById("profile-trash-count");
  const profCatEl = document.getElementById("profile-cat-count");
  const profArchiveEl = document.getElementById("profile-archive-count");

  const pinnedCount = activeList.filter((n) => isNotePinned(n)).length;

  if (deskActiveEl) deskActiveEl.textContent = String(activeList.length);
  if (deskSharedEl) deskSharedEl.textContent = String(sharedWithMe.length);
  if (deskArchiveEl) deskArchiveEl.textContent = String(archivedList.length);
  if (deskTrashEl) deskTrashEl.textContent = String(trashedList.length);
  if (mobActiveEl) mobActiveEl.textContent = String(activeList.length);
  if (mobSharedEl) mobSharedEl.textContent = String(sharedWithMe.length);
  if (mobTrashEl) mobTrashEl.textContent = String(trashedList.length);
  if (profActiveEl) profActiveEl.textContent = String(activeList.length);
  if (profPinnedEl) profPinnedEl.textContent = String(pinnedCount);
  if (profSharedEl) profSharedEl.textContent = String(sharedWithMe.length);
  if (profTrashEl) profTrashEl.textContent = String(trashedList.length);
  if (profCatEl) profCatEl.textContent = String(tagEntries.length);
  if (profArchiveEl) profArchiveEl.textContent = String(archivedList.length);

  // Real computed local workspace storage metrics for Profile KPI card
  const noteBytes = utils ? utils.computeNotesByteSize(notes) : JSON.stringify(notes).length;
  const storageText = utils ? utils.formatStorageBytes(noteBytes) : noteBytes + " B";
  const storagePct = utils ? utils.computeStoragePercent(noteBytes) : 2;
  const storageUsedEl = document.getElementById("profile-storage-used");
  const storageBarEl = document.getElementById("profile-storage-bar");
  if (storageUsedEl) storageUsedEl.textContent = storageText;
  if (storageBarEl) storageBarEl.style.width = storagePct + "%";

  const trashCount = trashedList.length;
  const binCountEl = document.getElementById("bin-banner-title-count");
  const bannerEmptyLabel = document.getElementById("banner-empty-bin-label");
  const bannerEmptyBtn = document.getElementById("banner-empty-bin-btn");
  if (binCountEl) binCountEl.textContent = "(" + trashCount + ")";
  if (bannerEmptyLabel) {
    bannerEmptyLabel.textContent = "Empty Trash (" + trashCount + (trashCount === 1 ? " item)" : " items)");
  }
  if (bannerEmptyBtn) bannerEmptyBtn.disabled = trashCount === 0;

  const isTrash = activeTab === "trash";
  const isArchive = activeTab === "archive";
  const isShared = activeTab === "shared";
  const isNotes = activeTab === "notes";
  renderSidebarCategories(tagEntries, activeList.length, !isNotes);

  if (activeTab === "profile") {
    if (activeProfileSubpage === "profile-archive-panel" && typeof renderProfileArchive === "function") {
      renderProfileArchive();
    }
    return;
  }

  const binBanner = document.getElementById("recycle-bin-banner");
  if (binBanner) binBanner.classList.toggle("hidden", !isTrash);

  const query = getSearchQuery();
  const source = isTrash ? trashedList : activeList;
  const visible = source.filter((n) => {
    if (!isTrash && hasTagFilter) {
      const matchesTags =
        utils && typeof utils.noteMatchesSelectedTags === "function"
          ? utils.noteMatchesSelectedTags(n, selectedTags, tagMatchMode)
          : true;
      if (!matchesTags) return false;
    }
    if (!query) return true;
    return (String(n.Title) + " " + String(n.Content) + " " + String(n.Category)).toLowerCase().includes(query);
  });

  const contextBar = document.getElementById("workspace-context-bar");
  const resetCatBtn = document.getElementById("reset-category-btn");
  const gridMatchWrap = document.getElementById("grid-tag-match-wrap");
  const activeChipsWrap = document.getElementById("active-tag-chips");
  const showContext = isShared || isArchive || (isNotes && hasTagFilter);
  if (contextBar) contextBar.classList.toggle("hidden", !showContext);
  if (showContext) {
    const headingEl = document.getElementById("workspace-heading");
    const subEl = document.getElementById("workspace-subheading");
    if (isShared || isArchive) {
      if (headingEl) headingEl.textContent = isArchive ? "Archive" : "Shared with Me";
      if (subEl) {
        subEl.textContent = isArchive
          ? "Notes you archived from your workspace"
          : "Notes shared with you by other NoteVault users";
      }
      if (resetCatBtn) resetCatBtn.classList.add("hidden");
      if (gridMatchWrap) {
        gridMatchWrap.classList.add("hidden");
        gridMatchWrap.classList.remove("inline-flex");
      }
      if (activeChipsWrap) {
        activeChipsWrap.classList.add("hidden");
        if (activeChipsWrap.dataset.renderSig !== "") {
          activeChipsWrap.dataset.renderSig = "";
          activeChipsWrap.textContent = "";
        }
      }
    } else {
      const summary =
        utils && typeof utils.formatSelectedTagsSummary === "function"
          ? utils.formatSelectedTagsSummary(selectedTags, tagMatchMode, visible.length)
          : { heading: selectedTags.join(", "), subheading: "Showing " + visible.length + " matching notes" };
      if (headingEl) headingEl.textContent = summary.heading;
      if (subEl) subEl.textContent = summary.subheading;
      if (resetCatBtn) resetCatBtn.classList.remove("hidden");
      if (gridMatchWrap) {
        const showGridMatch = selectedTags.length >= 2;
        gridMatchWrap.classList.toggle("hidden", !showGridMatch);
        gridMatchWrap.classList.toggle("inline-flex", showGridMatch);
      }
      if (activeChipsWrap) {
        const chipsSig = selectedTags.join("\x1f");
        if (activeChipsWrap.dataset.renderSig !== chipsSig) {
          activeChipsWrap.dataset.renderSig = chipsSig;
          activeChipsWrap.textContent = "";
          selectedTags.forEach((tag) => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.dataset.removeTag = tag;
            chip.setAttribute("aria-label", "Remove tag filter " + tag);
            chip.className = "active-tag-chip inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors whitespace-nowrap";
            const labelSpan = document.createElement("span");
            labelSpan.textContent = tag;
            const xSvg = document.createElement("span");
            xSvg.setAttribute("aria-hidden", "true");
            xSvg.innerHTML = '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
            chip.appendChild(labelSpan);
            chip.appendChild(xSvg);
            chip.addEventListener("click", () => toggleTagFilter(tag, false));
            activeChipsWrap.appendChild(chip);
          });
        }
        activeChipsWrap.classList.remove("hidden");
      }
    }
  } else {
    if (gridMatchWrap) {
      gridMatchWrap.classList.add("hidden");
      gridMatchWrap.classList.remove("inline-flex");
    }
    if (activeChipsWrap) {
      activeChipsWrap.classList.add("hidden");
      if (activeChipsWrap.dataset.renderSig !== "") {
        activeChipsWrap.dataset.renderSig = "";
        activeChipsWrap.textContent = "";
      }
    }
  }

  const composerForm = document.getElementById("composer-form");
  if (composerForm) {
    if (!isNotes) {
      composerForm.classList.add("hidden");
    } else {
      composerForm.classList.toggle("hidden", !isComposerExpanded);
    }
  }

  // Mobile/Tablet Multi-Select Tag Filter Chips (automatically arranged A to Z)
  const catWrap = document.getElementById("category-filters");
  if (catWrap) {
    if (isNotes && tagEntries.length > 0) {
      const sortedCatEntries =
        utils && typeof utils.sortTagsAlphabetically === "function"
          ? utils.sortTagsAlphabetically(tagEntries)
          : tagEntries.slice().sort((a, b) =>
              String((a && a.tag) || "").localeCompare(String((b && b.tag) || ""), undefined, {
                sensitivity: "base",
                numeric: true
              })
            );
      const catSig = JSON.stringify({
        selected: selectedTags.slice().sort(),
        entries: sortedCatEntries.map((e) => e.tag)
      });
      if (catWrap.dataset.renderSig !== catSig) {
        catWrap.dataset.renderSig = catSig;
        catWrap.textContent = "";

        const allChip = document.createElement("button");
        allChip.type = "button";
        allChip.setAttribute("aria-pressed", String(!hasTagFilter));
        allChip.textContent = "All";
        allChip.className = "rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] " +
          (!hasTagFilter ? "bg-gradient-to-r from-[#5E5CE6] to-[#7C5CFF] text-white" : "bg-[#151B2B] border border-white/[0.08] text-slate-300 hover:text-white");
        allChip.addEventListener("click", clearTagFilters);
        catWrap.appendChild(allChip);

        sortedCatEntries.forEach((entry) => {
          const active = isTagSelected(entry.tag);
          const btn = document.createElement("button");
          btn.type = "button";
          btn.dataset.tag = entry.tag;
          btn.setAttribute("aria-pressed", String(active));
          btn.className = "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] " +
            (active ? "bg-gradient-to-r from-[#5E5CE6] to-[#7C5CFF] text-white" : "bg-[#151B2B] border border-white/[0.08] text-slate-300 hover:text-white");
          if (active) {
            const check = document.createElement("span");
            check.setAttribute("aria-hidden", "true");
            check.innerHTML = '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
            btn.appendChild(check);
          }
          const txt = document.createElement("span");
          txt.textContent = entry.tag;
          btn.appendChild(txt);
          btn.addEventListener("click", () => toggleTagFilter(entry.tag, false));
          catWrap.appendChild(btn);
        });
      }
      if (catWrap.classList.contains("hidden")) catWrap.classList.remove("hidden");
    } else {
      if (!catWrap.classList.contains("hidden")) catWrap.classList.add("hidden");
      if (catWrap.dataset.renderSig !== "") {
        catWrap.dataset.renderSig = "";
        catWrap.textContent = "";
      }
    }
  }

  const grid = document.getElementById("notes-grid");
  const emptyBox = document.getElementById("empty-state");
  if (!grid || !emptyBox) return;
  const lightModeFlag = isLightMode() ? "1" : "0";

  // Shared with Me View
  if (isShared) {
    const visibleShared = sharedWithMe.filter((item) => {
      if (!query) return true;
      const n = item.note || {};
      return (String(n.Title) + " " + String(n.Content) + " " + String(item.ownerName) + " " + String(item.ownerEmail))
        .toLowerCase()
        .includes(query);
    });

    if (visibleShared.length === 0) {
      reconcileGridCards(grid, []);
      emptyBox.classList.remove("hidden");
      document.getElementById("empty-state-title").textContent = query
        ? 'No shared notes match "' + query + '"'
        : "No shared notes yet";
      document.getElementById("empty-state-desc").textContent = query
        ? "Try another keyword or clear your search filter."
        : "When another NoteVault user shares a note with your email, it will appear here.";
    } else {
      emptyBox.classList.add("hidden");
      const sharedEntries = visibleShared.map((item) => {
        const n = item.note || {};
        const shareKey = String(item.shareKey || (item.ownerId + ":" + item.noteId));
        const sig = JSON.stringify([
          "shared",
          shareKey,
          item.permission || "",
          item.ownerName || "",
          item.ownerEmail || "",
          n.Title || "",
          n.Content || "",
          n.Color || "",
          n.Updated_At || "",
          lightModeFlag
        ]);
        return {
          key: "shared:" + shareKey,
          sig,
          build: () => {
        const col = getColorTheme(getColorObj(n.Color));
        const canEdit = item.permission === "edit";

        const card = document.createElement("article");
        card.dataset.sharedKey = shareKey;
        card.style.backgroundColor = col.bg;
        card.style.backgroundImage = col.surface;
        card.style.backgroundRepeat = "no-repeat";
        card.style.borderColor = col.border;
        card.className = "note-card rounded-2xl border flex flex-col justify-between " +
          (isLightMode() ? "shadow-sm shadow-slate-900/5" : "shadow-lg shadow-black/25");

        const topBar = document.createElement("div");
        topBar.setAttribute("aria-hidden", "true");
        topBar.className = "h-[3px] w-full shrink-0";
        topBar.style.backgroundColor = col.accent;
        card.appendChild(topBar);

        const inner = document.createElement("div");
        inner.className = "p-3.5 sm:p-4 flex flex-col justify-between flex-1 min-h-0 overflow-hidden gap-3 cursor-pointer";
        inner.addEventListener("click", (e) => {
          if (e.target && e.target.closest("button, a, input, textarea, select, .drag-handle")) return;
          if (hasTextSelectionInCard(card)) return;
          openEditModal({
            Note_ID: item.noteId,
            Title: n.Title,
            Content: n.Content,
            Color: n.Color,
            Updated_At: n.Updated_At,
            sharedOwnerId: item.ownerId,
            sharedOwnerName: item.ownerName
          }, { mode: canEdit ? "edit" : "view" });
        });

        const top = document.createElement("div");
        top.className = "min-h-0 flex-1 overflow-hidden";

        const sharedKicker = document.createElement("p");
        sharedKicker.className = "text-[11px] font-medium text-indigo-300 mb-1 truncate";
        sharedKicker.textContent = "Shared by " + (item.ownerName || item.ownerEmail || "User") + " · " + (canEdit ? "Can edit" : "View only");
        top.appendChild(sharedKicker);

        const cleanSharedTitle = String(n.Title || "").trim();
        if (cleanSharedTitle) {
          const titleEl = document.createElement("h3");
          titleEl.className = "note-card-title-clamp font-display text-[13px] sm:text-[15px] font-bold text-white break-words leading-snug";
          titleEl.textContent = cleanSharedTitle;
          top.appendChild(titleEl);
        }

        if (n.Content) {
          const bodyEl = document.createElement("p");
          bodyEl.className = "note-card-body-clamp mt-2 text-xs sm:text-[13px] text-slate-300/90 whitespace-pre-wrap break-words leading-relaxed";
          bodyEl.textContent = n.Content;
          top.appendChild(bodyEl);
        }

        const foot = document.createElement("div");
        foot.className = "shrink-0 pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-1.5 sm:gap-2";

        const metaWrap = document.createElement("div");
        metaWrap.className = "min-w-0 flex flex-col gap-0.5";

        const timeEl = document.createElement("span");
        timeEl.className = "font-mono tabular-nums text-[10px] text-slate-500 truncate";
        timeEl.textContent = String(n.Updated_At || "").split(" ")[0] || "";

        metaWrap.appendChild(timeEl);

        const actions = document.createElement("div");
        actions.className = "flex items-center gap-0.5 shrink-0";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.setAttribute("aria-label", "Copy " + (n.Title || "note"));
        copyBtn.title = "Copy note";
        copyBtn.className = "rounded-lg p-1 sm:p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors";
        copyBtn.innerHTML = '<svg class="h-3.5 w-3.5 sm:h-4 sm:w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
        copyBtn.addEventListener("click", () => shareNoteText(n));
        actions.appendChild(copyBtn);

        if (canEdit) {
          const editBtn = document.createElement("button");
          editBtn.type = "button";
          editBtn.setAttribute("aria-label", "Edit shared note " + (n.Title || "note"));
          editBtn.title = "Edit shared note";
          editBtn.className = "rounded-lg p-1 sm:p-1.5 text-slate-400 hover:bg-indigo-500/20 hover:text-indigo-300 transition-colors";
          editBtn.innerHTML = '<svg class="h-3.5 w-3.5 sm:h-4 sm:w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>';
          editBtn.addEventListener("click", () => openEditModal({
            Note_ID: item.noteId,
            Title: n.Title,
            Content: n.Content,
            Color: n.Color,
            sharedOwnerId: item.ownerId,
            sharedOwnerName: item.ownerName
          }, { mode: "edit" }));
          actions.appendChild(editBtn);
        }

        foot.appendChild(metaWrap);
        foot.appendChild(actions);
        inner.appendChild(top);
        inner.appendChild(foot);
        card.appendChild(inner);
        return card;
          }
        };
      });
      reconcileGridCards(grid, sharedEntries);
    }
    setupSortable(false);
    return;
  }

  // Archive View (Desktop Sidebar -> Archive)
  if (isArchive) {
    const visibleArchived = archivedList
      .filter((n) => {
        if (!query) return true;
        return (String(n.Title || "") + " " + String(n.Content || "") + " " + String(n.Category || ""))
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => Number(a.Sort_Order || 0) - Number(b.Sort_Order || 0));

    if (visibleArchived.length === 0) {
      reconcileGridCards(grid, []);
      emptyBox.classList.remove("hidden");
      document.getElementById("empty-state-title").textContent = query
        ? 'No archived notes match "' + query + '"'
        : "No archived notes";
      document.getElementById("empty-state-desc").textContent = query
        ? "Try another keyword or clear your search filter."
        : "Notes you archive from your workspace appear here so you can restore or delete them anytime.";
    } else {
      emptyBox.classList.add("hidden");
      const archiveEntries = visibleArchived.map((note) => {
        const col = getColorTheme(getColorObj(note.Color));
        const cardMeta = getNoteMeta(note.Note_ID);
        const cardBgKey = getNoteBackgroundKey(note, cardMeta);
        const cardBgTheme =
          cardBgKey !== "none" && window.SheetKeepThemes
            ? window.SheetKeepThemes.getBackgroundTheme(cardBgKey)
            : null;
        const cardImgAtts = getMergedCardAttachments(note, cardMeta).filter((a) => {
          if (!a) return false;
          return getAttachmentMediaKind(a) !== "audio" && Boolean(getAttachmentPermanentSrc(a));
        });
        const cardThumbSrc = cardImgAtts.length > 0 ? getAttachmentPermanentSrc(cardImgAtts[0]) : "";
        const sig = JSON.stringify([
          "archive",
          note.Note_ID || "",
          note.Title || "",
          note.Category || "",
          note.Content || "",
          note.Color || "",
          cardBgKey,
          note.Updated_At || "",
          cardThumbSrc,
          lightModeFlag
        ]);
        return {
          key: "archive:" + String(note.Note_ID || ""),
          sig,
          build: () => {
            const card = document.createElement("article");
            card.dataset.noteId = note.Note_ID;
            if (cardBgTheme && cardBgTheme.key !== "none" && cardBgTheme.url) {
              const isLightCardBg = cardBgTheme.isLightSurface !== false;
              card.dataset.cardBgSurface = isLightCardBg ? "light" : "dark";
              card.style.backgroundColor = cardBgTheme.pageBg || col.bg;
              card.style.backgroundImage = 'url("' + cardBgTheme.url + '")';
              card.style.backgroundSize = "cover";
              card.style.backgroundPosition = "center bottom";
              card.style.backgroundRepeat = "no-repeat";
              card.style.borderColor = cardBgTheme.borderColor || (isLightCardBg ? "rgba(15,23,42,0.16)" : "rgba(255,255,255,0.22)");
            } else {
              card.style.backgroundColor = col.bg;
              card.style.backgroundImage = col.surface;
              card.style.backgroundRepeat = "no-repeat";
              card.style.borderColor = col.border;
            }
            card.className = "note-card rounded-2xl border flex flex-col justify-between overflow-hidden " +
              (isLightMode() ? "shadow-sm shadow-slate-900/5" : "shadow-lg shadow-black/25");

            const topBar = document.createElement("div");
            topBar.setAttribute("aria-hidden", "true");
            topBar.className = "h-[3px] w-full shrink-0";
            topBar.style.backgroundColor = col.accent;
            card.appendChild(topBar);

            const inner = document.createElement("div");
            inner.className = "p-3.5 sm:p-4 flex flex-col justify-between flex-1 min-h-0 overflow-hidden gap-3 cursor-pointer";
            inner.addEventListener("click", (e) => {
              if (e.target && e.target.closest("button, a, input, textarea, select")) return;
              if (hasTextSelectionInCard(card)) return;
              const liveNote = notes.find((x) => x.Note_ID === note.Note_ID) || note;
              openEditModal(liveNote, { mode: "edit" });
            });

            const top = document.createElement("div");
            top.className = "min-h-0 flex-1 overflow-hidden";
            const cleanArchTitle = String(note.Title || "").trim();
            if (cleanArchTitle) {
              const titleEl = document.createElement("h3");
              titleEl.className = "note-card-title-clamp font-display text-[13px] sm:text-[15px] font-bold text-white break-words leading-snug";
              titleEl.textContent = cleanArchTitle;
              top.appendChild(titleEl);
            }

            if (cardThumbSrc) {
              const thumbWrap = document.createElement("div");
              thumbWrap.className = "mt-2 rounded-xl overflow-hidden border border-white/10 max-h-36 bg-black/20";
              const thumbImg = document.createElement("img");
              thumbImg.referrerPolicy = "no-referrer";
              thumbImg.src = cardThumbSrc;
              thumbImg.alt = cardImgAtts[0].name || "Attached image";
              thumbImg.className = "w-full h-28 object-cover block";
              thumbImg.onerror = () => { thumbWrap.remove(); };
              thumbWrap.appendChild(thumbImg);
              top.appendChild(thumbWrap);
            }

            if (note.Content) {
              const bodyEl = document.createElement("div");
              bodyEl.className =
                "note-body-formatted note-card-body-clamp mt-2 text-xs sm:text-[13px] text-slate-300/90 whitespace-pre-wrap break-words leading-relaxed" +
                (cardThumbSrc ? " has-thumb" : "");
              renderFormattedContent(bodyEl, note.Content);
              top.appendChild(bodyEl);
            }

            const actionsRow = document.createElement("div");
            actionsRow.className = "shrink-0 grid grid-cols-2 gap-1.5 sm:gap-2 pt-2.5 border-t border-white/[0.07]";

            const unarchiveBtn = document.createElement("button");
            unarchiveBtn.type = "button";
            unarchiveBtn.setAttribute("aria-label", "Unarchive " + (note.Title || "note"));
            unarchiveBtn.className = "archive-unarchive-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/25 bg-indigo-500/15 px-2.5 py-2 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition-colors whitespace-nowrap min-h-[34px]";
            unarchiveBtn.innerHTML = '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M12 17v-6"/><path d="m9 14 3-3 3 3"/></svg><span>Unarchive</span>';
            unarchiveBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              unarchiveNoteSnapshot([{ id: note.Note_ID, pinned: false }]);
            });

            const trashBtn = document.createElement("button");
            trashBtn.type = "button";
            trashBtn.setAttribute("aria-label", "Delete " + (note.Title || "note"));
            trashBtn.className = "archive-trash-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-400/25 bg-red-500/15 px-2.5 py-2 text-[11px] font-semibold text-red-300 hover:bg-red-500/25 transition-colors whitespace-nowrap min-h-[34px]";
            trashBtn.innerHTML = '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg><span>Delete</span>';
            trashBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              openDeleteNoteModal(note);
            });

            actionsRow.appendChild(unarchiveBtn);
            actionsRow.appendChild(trashBtn);
            inner.appendChild(top);
            inner.appendChild(actionsRow);
            card.appendChild(inner);
            return card;
          }
        };
      });
      reconcileGridCards(grid, archiveEntries);
    }
    setupSortable(false);
    return;
  }

  const showDragHandle = isNotes && !query && !hasTagFilter && visible.length > 1;
  if (visible.length === 0) {
    reconcileGridCards(grid, []);
    emptyBox.classList.remove("hidden");
    document.getElementById("empty-state-title").textContent = query
      ? 'No notes match "' + query + '"'
      : (!isTrash && hasTagFilter)
        ? "No notes match selected tags"
        : isTrash ? "Trash is empty" : "No notes yet";
    document.getElementById("empty-state-desc").textContent = query
      ? "Try another keyword or clear your search filter."
      : (!isTrash && hasTagFilter)
        ? "Try removing a tag filter, switching between Any and All, or clearing all filters."
        : isTrash
          ? "Deleted notes appear here for 7 days before automatic permanent removal."
          : "Use the composer above to capture your first note.";
  } else {
    emptyBox.classList.add("hidden");
    const selectedTagsSig = selectedTags.join("\x1f");
    const cardEntries = visible.map((note) => {
      const col = getColorTheme(getColorObj(note.Color));
      const pinned = !isTrash && isNotePinned(note);
      const cardReminderAt = !isTrash ? getNoteReminderAt(note) : "";
      const hasReminder = Boolean(cardReminderAt);
      const isCardReminderDue = hasReminder && isNoteReminderDue(cardReminderAt);
      const isCardReminderUrgent = hasReminder && isNoteReminderUrgent(cardReminderAt, nowMs);
      const shareRecord = !isTrash ? ownedSharesMap.get(note.Note_ID) : null;
      const shareSummary =
        window.SheetKeepUtils && typeof window.SheetKeepUtils.getNoteShareSummary === "function"
          ? window.SheetKeepUtils.getNoteShareSummary(shareRecord)
          : {
              isShared: Boolean(
                shareRecord &&
                  (shareRecord.publicEnabled ||
                    (Array.isArray(shareRecord.collaborators) && shareRecord.collaborators.length > 0))
              ),
              hasPublicLink: Boolean(shareRecord && shareRecord.publicEnabled),
              collaboratorCount:
                shareRecord && Array.isArray(shareRecord.collaborators)
                  ? shareRecord.collaborators.length
                  : 0,
              label: "Shared note"
            };
      const isActivelyShared = shareSummary.isShared;
      const cardMeta = getNoteMeta(note.Note_ID);
      const cardBgKey = getNoteBackgroundKey(note, cardMeta);
      const cardBgTheme =
        cardBgKey !== "none" && window.SheetKeepThemes
          ? window.SheetKeepThemes.getBackgroundTheme(cardBgKey)
          : null;
      const cardAllAtts = getMergedCardAttachments(note, cardMeta);
      const cardImgAtts = cardAllAtts.filter((a) => {
        if (!a) return false;
        const kind = getAttachmentMediaKind(a);
        return kind !== "audio" && Boolean(getAttachmentPermanentSrc(a));
      });
      const firstThumb = cardImgAtts.length > 0 ? cardImgAtts[0] : null;
      const thumbSig = firstThumb
        ? [
            getAttachmentFileId(firstThumb),
            firstThumb.kind || "",
            firstThumb.name || "",
            firstThumb.thumbnailDataUrl ? firstThumb.thumbnailDataUrl.length : 0,
            firstThumb.thumbnailDataUrl ? firstThumb.thumbnailDataUrl.slice(-24) : ""
          ].join(":")
        : "";
      const retentionInfo = isTrash && window.SheetKeepUtils && typeof window.SheetKeepUtils.getTrashRetentionInfo === "function"
        ? window.SheetKeepUtils.getTrashRetentionInfo(note.Trashed_At, Date.now(), window.SheetKeepUtils.TRASH_RETENTION_DAYS)
        : null;
      const cardKey = (isTrash ? "trash:" : "note:") + String(note.Note_ID || "");
      const sig = JSON.stringify([
        isTrash ? "trash" : "active",
        note.Note_ID || "",
        note.Title || "",
        note.Category || "",
        note.Content || "",
        note.Color || "",
        cardBgKey,
        note.Status || "",
        note.Updated_At || "",
        note.Trashed_At || "",
        note.Sort_Order !== undefined && note.Sort_Order !== null ? note.Sort_Order : "",
        pinned ? "1" : "0",
        cardReminderAt,
        isCardReminderDue ? "1" : "0",
        isCardReminderUrgent ? "1" : "0",
        getCleanReminderError(note),
        String(note.Reminder_Sent || ""),
        note.Subscription_ID && String(note.Subscription_ID).toUpperCase() !== "N/A" ? "1" : "0",
        isActivelyShared ? "1|" + shareSummary.label : "0",
        thumbSig,
        showDragHandle ? "1" : "0",
        lightModeFlag,
        selectedTagsSig,
        retentionInfo ? retentionInfo.label + "|" + retentionInfo.urgency : ""
      ]);
      return {
        key: cardKey,
        sig,
        build: () => {
      const card = document.createElement("article");
      card.dataset.noteId = note.Note_ID;
      card.dataset.pinned = pinned ? "true" : "false";
      card.dataset.reminder = hasReminder ? "true" : "false";
      card.dataset.reminderUrgent = isCardReminderUrgent ? "true" : "false";
      card.dataset.reminderDue = isCardReminderDue ? "true" : "false";
      card.dataset.shared = isActivelyShared ? "true" : "false";
      if (cardBgTheme && cardBgTheme.key !== "none" && cardBgTheme.url) {
        const isLightCardBg = cardBgTheme.isLightSurface !== false;
        card.dataset.cardBgSurface = isLightCardBg ? "light" : "dark";
        card.style.backgroundColor = cardBgTheme.pageBg || col.bg;
        card.style.backgroundImage = 'url("' + cardBgTheme.url + '")';
        card.style.backgroundSize = "cover";
        card.style.backgroundPosition = "center bottom";
        card.style.backgroundRepeat = "no-repeat";
        card.style.borderColor =
          isCardReminderDue
            ? "rgba(251,113,133,0.7)"
            : (cardBgTheme.borderColor || (isLightCardBg ? "rgba(15,23,42,0.16)" : "rgba(255,255,255,0.22)"));
      } else {
        card.style.backgroundColor = col.bg;
        card.style.backgroundImage = col.surface;
        card.style.backgroundRepeat = "no-repeat";
        card.style.borderColor =
          isCardReminderDue
            ? "rgba(251,113,133,0.65)"
            : isCardReminderUrgent && note.Color === "white"
              ? "rgba(99,102,241,0.5)"
              : pinned && note.Color === "white"
                ? "rgba(245,158,11,0.45)"
                : col.border;
      }
      card.className = "note-card rounded-2xl border flex flex-col justify-between " +
        (isCardReminderDue
          ? "note-card-reminder-due "
          : isCardReminderUrgent
            ? "ring-1 ring-indigo-400/30 "
            : pinned
              ? "ring-1 ring-amber-400/25 "
              : "") +
        (isLightMode() ? "shadow-sm shadow-slate-900/5" : "shadow-lg shadow-black/25");

      const topBar = document.createElement("div");
      topBar.setAttribute("aria-hidden", "true");
      topBar.className = "h-[3px] w-full shrink-0";
      topBar.style.backgroundColor =
        isCardReminderDue
          ? "#F43F5E"
          : isCardReminderUrgent && note.Color === "white"
            ? "#6366F1"
            : pinned && note.Color === "white"
              ? "#F59E0B"
              : col.accent;
      card.appendChild(topBar);

      if (selectedNoteIds.has(note.Note_ID)) {
        card.classList.add("note-card-selected");
        card.setAttribute("aria-selected", "true");
      } else {
        card.setAttribute("aria-selected", "false");
      }

      const inner = document.createElement("div");
      inner.className = "p-3.5 sm:p-4 flex flex-col justify-between flex-1 min-h-0 overflow-hidden gap-3 cursor-pointer";
      if (!isTrash) {
        bindNoteCardSelectionGestures(card, note.Note_ID);
        inner.addEventListener("click", (e) => {
          if (Date.now() < selectionSuppressClickUntil) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          if (selectedNoteIds.size > 0) {
            e.preventDefault();
            e.stopPropagation();
            toggleNoteSelection(note.Note_ID);
            return;
          }
          if (e.target && e.target.closest("button, a, input, textarea, select, .drag-handle")) return;
          if (hasTextSelectionInCard(card)) return;
          const liveNote = notes.find((x) => x.Note_ID === note.Note_ID) || note;
          openEditModal(liveNote, { mode: "edit" });
        });
      } else {
        inner.addEventListener("click", (e) => {
          if (e.target && e.target.closest("button, a, input, textarea, select, .drag-handle")) return;
          if (hasTextSelectionInCard(card)) return;
          const liveNote = notes.find((x) => x.Note_ID === note.Note_ID) || note;
          openEditModal(liveNote, { mode: "view" });
        });
      }

      const top = document.createElement("div");
      top.className = "min-h-0 flex-1 overflow-hidden";

      if (isTrash) {
        const deletedKicker = document.createElement("span");
        deletedKicker.className = "block text-[11px] font-medium text-slate-400 mb-1";
        deletedKicker.textContent = "Deleted";
        top.appendChild(deletedKicker);
      } else if (isCardReminderUrgent) {
        const remKicker = document.createElement("span");
        remKicker.className =
          "reminder-kicker inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider mb-1 " +
          (isCardReminderDue ? "reminder-kicker-due text-rose-300" : "text-indigo-300");
        remKicker.innerHTML = '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span></span>';
        remKicker.querySelector("span").textContent = isCardReminderDue
          ? (pinned ? "Reminder Due · Pinned" : "Reminder Due")
          : (pinned ? "Reminder · Pinned" : "Reminder");
        top.appendChild(remKicker);
      } else if (pinned) {
        const pinnedKicker = document.createElement("span");
        pinnedKicker.className = "pinned-kicker inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300 mb-1";
        pinnedKicker.innerHTML = '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg><span>Pinned</span>';
        top.appendChild(pinnedKicker);
      }

      const titleRow = document.createElement("div");
      titleRow.className = "flex items-start justify-between gap-1.5";

      const cleanCardTitle = String(note.Title || "").trim();
      if (cleanCardTitle) {
        const titleEl = document.createElement("h3");
        titleEl.className = "note-card-title-clamp font-display text-[13px] sm:text-[15px] font-bold text-white break-words leading-snug min-w-0 flex-1";
        titleEl.textContent = cleanCardTitle;
        titleRow.appendChild(titleEl);
      } else {
        const spacer = document.createElement("div");
        spacer.className = "min-w-0 flex-1";
        titleRow.appendChild(spacer);
      }

      if (!isTrash) {
        const headerControls = document.createElement("div");
        headerControls.className = "flex items-center gap-0.5 sm:gap-1 shrink-0 -mr-1 -mt-0.5";

        if (isActivelyShared) {
          const shareBtn = document.createElement("button");
          shareBtn.type = "button";
          shareBtn.dataset.sharedIndicator = "true";
          shareBtn.className =
            "note-shared-indicator inline-flex items-center justify-center rounded-md p-1 transition-colors shrink-0";
          shareBtn.title = shareSummary.label || "Shared note";
          shareBtn.setAttribute("aria-label", (shareSummary.label || "Shared note") + " — open sharing settings");
          shareBtn.innerHTML =
            '<svg class="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
          shareBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            openShareModal(note);
          });
          headerControls.appendChild(shareBtn);
        }

        if (!query && !hasTagFilter && visible.length > 1) {
          const handle = document.createElement("span");
          handle.className = "drag-handle cursor-grab text-slate-500 hover:text-slate-200 select-none px-0.5 sm:px-1 text-xs shrink-0";
          handle.title = "Drag to reorder";
          handle.textContent = "⋮⋮";
          headerControls.appendChild(handle);
        }

        if (headerControls.childNodes.length > 0) {
          titleRow.appendChild(headerControls);
        }
      }

      top.appendChild(titleRow);

      const cardThumbSrc = cardImgAtts.length > 0 ? getAttachmentPermanentSrc(cardImgAtts[0]) : "";
      if (cardThumbSrc) {
        const thumbWrap = document.createElement("div");
        thumbWrap.className = "mt-2 rounded-xl overflow-hidden border border-white/10 max-h-36 bg-black/20";
        const thumbImg = document.createElement("img");
        thumbImg.referrerPolicy = "no-referrer";
        thumbImg.src = cardThumbSrc;
        thumbImg.alt = cardImgAtts[0].name || "Attached image";
        thumbImg.className = "w-full h-28 object-cover block";
        thumbImg.onerror = () => { thumbWrap.remove(); };
        thumbWrap.appendChild(thumbImg);
        top.appendChild(thumbWrap);
      }

      if (note.Content) {
        const bodyEl = document.createElement("div");
        bodyEl.className =
          "note-body-formatted mt-2 text-xs sm:text-[13px] text-slate-300/90 whitespace-pre-wrap break-words leading-relaxed note-card-body-clamp" +
          (cardThumbSrc ? " has-thumb" : "");
        renderFormattedContent(bodyEl, note.Content);
        top.appendChild(bodyEl);
      }

      if (!isTrash) {
        const foot = document.createElement("div");
        foot.className = "note-card-foot shrink-0 pt-2.5 border-t border-white/[0.07] flex flex-col gap-2";

        const reminderAt = getNoteReminderAt(note);
        if (reminderAt) {
          const isDue = isNoteReminderDue(reminderAt);
          const remError = getCleanReminderError(note);
          const remSent = String(note.Reminder_Sent || "").trim();
          const remRow = document.createElement("div");
          remRow.className = "flex items-center gap-1 min-w-0";
          const remChip = document.createElement("button");
          remChip.type = "button";
          remChip.className = "reminder-badge inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold truncate max-w-full transition-colors " + (isDue ? "reminder-badge-overdue" : "");
          remChip.title = "Edit reminder (" + formatReminderLabelText(reminderAt) + ")" + (remSent === "Yes" ? " · Push sent" : remSent === "Failed" ? " · Push failed" : "");
          remChip.innerHTML = '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span class="truncate"></span>';
          remChip.querySelector("span").textContent = formatReminderLabelText(reminderAt) + (remSent === "Yes" ? " · Sent" : "");
          remChip.addEventListener("click", (e) => {
            e.stopPropagation();
            openEditModal(note, { mode: "edit", openReminder: true });
          });
          remRow.appendChild(remChip);
          foot.appendChild(remRow);

          if (remError) {
            if (typeof window !== "undefined") {
              window.__loggedReminderErrors = window.__loggedReminderErrors || new Set();
              const errLogKey = String(note.Note_ID || "") + "|" + remError;
              if (!window.__loggedReminderErrors.has(errLogKey)) {
                window.__loggedReminderErrors.add(errLogKey);
                if (typeof console !== "undefined" && typeof console.debug === "function") {
                  console.debug("[Reminders] Delivery issue for note", note.Note_ID, ":", remError);
                }
              }
            }
            const remErrEl = document.createElement("p");
            remErrEl.className = "reminder-error-note text-[10px] leading-snug font-medium text-rose-400 break-words";
            remErrEl.setAttribute("role", "alert");
            remErrEl.textContent = /missing\s+subscription/i.test(remError)
              ? "Enable notifications to receive alerts on this device."
              : "Reminder alert could not be delivered.";
            foot.appendChild(remErrEl);
          }
        }

        inner.appendChild(top);
        if (foot.childNodes.length > 0) {
          inner.appendChild(foot);
        }
      } else {
        const trashFoot = document.createElement("div");
        trashFoot.className = "shrink-0 space-y-2.5";

        const metaRow = document.createElement("div");
        metaRow.className = "flex items-center justify-between gap-2";

        const trashCat = String(note.Category || "").trim();
        if (trashCat) {
          const catTag = document.createElement("span");
          catTag.className = "inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold truncate max-w-[140px]";
          catTag.style.backgroundColor = col.badgeBg;
          catTag.style.color = col.badgeText;
          catTag.textContent = trashCat;
          metaRow.appendChild(catTag);
        }

        const trashedDate = String(note.Trashed_At || "").split(" ")[0];
        if (trashedDate && trashedDate !== "N/A") {
          const dateSpan = document.createElement("span");
          dateSpan.className = "hidden sm:inline font-mono tabular-nums text-[10px] text-slate-500 shrink-0";
          dateSpan.textContent = "Trashed " + trashedDate;
          metaRow.appendChild(dateSpan);
        }

        let countdownEl = null;
        if (retentionInfo) {
          countdownEl = document.createElement("div");
          const urgencyCls =
            retentionInfo.urgency === "expired"
              ? "trash-countdown-expired"
              : retentionInfo.urgency === "urgent"
                ? "trash-countdown-urgent"
                : "trash-countdown-normal";
          countdownEl.className =
            "trash-countdown inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold leading-none whitespace-nowrap w-fit max-w-full " +
            urgencyCls;
          countdownEl.title = retentionInfo.title;
          countdownEl.setAttribute("aria-label", retentionInfo.title);
          countdownEl.innerHTML =
            '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
          if (retentionInfo.daysLeft === 0) {
            const textSpan = document.createElement("span");
            textSpan.className = "tabular-nums truncate";
            textSpan.textContent = "Deletes soon";
            countdownEl.appendChild(textSpan);
          } else {
            const shortSpan = document.createElement("span");
            shortSpan.className = "sm:hidden tabular-nums truncate";
            shortSpan.textContent = retentionInfo.label;
            const fullSpan = document.createElement("span");
            fullSpan.className = "hidden sm:inline tabular-nums truncate";
            fullSpan.textContent = retentionInfo.label + " to delete";
            countdownEl.appendChild(shortSpan);
            countdownEl.appendChild(fullSpan);
          }
        }

        const btnRow = document.createElement("div");
        btnRow.className = "grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 pt-2.5 border-t border-white/[0.07]";

        const restoreBtn = document.createElement("button");
        restoreBtn.type = "button";
        restoreBtn.setAttribute("aria-label", "Restore " + (note.Title || "note"));
        restoreBtn.className = "inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/15 px-2.5 py-2 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 transition-colors whitespace-nowrap min-h-[34px]";
        restoreBtn.innerHTML = '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg><span>Restore</span>';
        restoreBtn.addEventListener("click", () => restoreNote(note.Note_ID));

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.setAttribute("aria-label", "Delete forever " + (note.Title || "note"));
        delBtn.className = "inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-400/25 bg-red-500/15 px-2.5 py-2 text-[11px] font-semibold text-red-300 hover:bg-red-500/25 transition-colors whitespace-nowrap min-h-[34px]";
        delBtn.innerHTML = '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg><span>Delete Forever</span>';
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const cleanT = String(note.Title || "").trim();
          openConfirmDeleteDialog({
            title: "Delete Forever?",
            badgeText: "Permanent Action",
            permanent: true,
            message: cleanT
              ? 'Are you sure you want to permanently delete "' + cleanT + '"? This cannot be undone.'
              : "Are you sure you want to permanently delete this note? This cannot be undone.",
            confirmLabel: "Yes, Delete",
            onConfirm: () => deleteForever(note.Note_ID)
          });
        });

        btnRow.appendChild(restoreBtn);
        btnRow.appendChild(delBtn);

        trashFoot.appendChild(metaRow);
        if (countdownEl) trashFoot.appendChild(countdownEl);
        trashFoot.appendChild(btnRow);
        inner.appendChild(top);
        inner.appendChild(trashFoot);
      }

      card.appendChild(inner);
      return card;
        }
      };
    });
    reconcileGridCards(grid, cardEntries);
  }

  syncSelectionStateWithNotes();
  setupSortable(showDragHandle && selectedNoteIds.size === 0);
}

function isMobileWholeCardDrag() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
  return Boolean(
    window.matchMedia &&
      window.matchMedia("(any-pointer: coarse)").matches &&
      window.innerWidth < 1024
  );
}

function setDraggingBodyState(active, gridEl) {
  isNoteDragging = Boolean(active);
  if (typeof document !== "undefined" && document.body) {
    document.body.classList.toggle("dragging-note-active", isNoteDragging);
  }
  const g = gridEl || document.getElementById("notes-grid");
  if (g) {
    g.classList.toggle("dragging-note-active", isNoteDragging);
  }
}

function setupSortable(enabled) {
  const grid = document.getElementById("notes-grid");
  if (!enabled || !session || typeof Sortable === "undefined" || !grid) {
    if (sortableInstance) { sortableInstance.destroy(); sortableInstance = null; }
    sortableEnabled = false;
    sortableGridRef = null;
    sortableWholeCardMode = false;
    setDraggingBodyState(false, grid);
    return;
  }
  const wholeCardMode = isMobileWholeCardDrag();
  if (
    sortableInstance &&
    sortableEnabled &&
    sortableGridRef === grid &&
    sortableWholeCardMode === wholeCardMode
  ) {
    return;
  }
  if (sortableInstance) { sortableInstance.destroy(); sortableInstance = null; }
  sortableEnabled = true;
  sortableGridRef = grid;
  sortableWholeCardMode = wholeCardMode;

  const sortableOptions = {
    animation: 180,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    ghostClass: "sortable-ghost",
    chosenClass: "sortable-chosen",
    dragClass: "sortable-drag",
    fallbackClass: "sortable-fallback",
    filter: "button, a, input, textarea, select",
    preventOnFilter: false,
    delay: 260,
    delayOnTouchOnly: true,
    touchStartThreshold: 8,
    swapThreshold: 0.65,
    scroll: true,
    bubbleScroll: true,
    scrollSensitivity: 80,
    scrollSpeed: 16,
    fallbackOnBody: true,
    fallbackTolerance: 4,
    forceFallback: wholeCardMode,
    onChoose() {
      if (window.getSelection) {
        try { window.getSelection().removeAllRanges(); } catch (err) {}
      }
      if (wholeCardMode && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try { navigator.vibrate(14); } catch (err) {}
      }
    },
    onUnchoose() {
      if (!isNoteDragging) {
        setDraggingBodyState(false, grid);
      }
    },
    onStart(evt) {
      cancelSelectionLongPress();
      const draggedEl = evt && evt.item;
      const draggedId = (draggedEl && draggedEl.dataset && draggedEl.dataset.noteId) || "";
      if (selectionAutoAddedNoteId && selectionAutoAddedNoteId === draggedId) {
        selectedNoteIds.delete(draggedId);
        selectionAutoAddedNoteId = "";
        renderSelectionUI();
      }
      setDraggingBodyState(true, grid);
      selectionSuppressClickUntil = Date.now() + 550;
      if (window.getSelection) {
        try { window.getSelection().removeAllRanges(); } catch (err) {}
      }
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try { navigator.vibrate(20); } catch (err) {}
      }
    },
    onMove(evt) {
      if (evt && evt.dragged && evt.related) {
        return (
          evt.dragged.dataset.reminderUrgent === evt.related.dataset.reminderUrgent &&
          evt.dragged.dataset.pinned === evt.related.dataset.pinned
        );
      }
      return true;
    },
    onEnd(evt) {
      setDraggingBodyState(false, grid);
      selectionAutoAddedNoteId = "";
      selectionSuppressClickUntil = Date.now() + 450;
      scheduleNotesMasonryLayout(grid);
      const draggedEl = evt && evt.item;
      const draggedIsUrgentReminder = Boolean(draggedEl && draggedEl.dataset.reminderUrgent === "true");
      const draggedIsPinned = Boolean(draggedEl && draggedEl.dataset.pinned === "true");
      const groupCards = Array.from(grid.children).filter(
        (el) =>
          el.dataset.noteId &&
          (el.dataset.reminderUrgent === "true") === draggedIsUrgentReminder &&
          (el.dataset.pinned === "true") === draggedIsPinned
      );
      if (groupCards.length > 0) {
        const groupIds = groupCards.map((el) => el.dataset.noteId);
        const existingSlots = groupIds
          .map((id) => {
            const match = notes.find((n) => n.Note_ID === id);
            const val = Number(match && match.Sort_Order);
            return Number.isFinite(val) ? val : 0;
          })
          .sort((a, b) => a - b);
        groupIds.forEach((id, i) => {
          const target = notes.find((n) => n.Note_ID === id);
          if (target) target.Sort_Order = existingSlots[i];
        });
      }
      const orderedIds = Array.from(notes)
        .filter((n) => n.Status === "Active")
        .sort((a, b) => Number(a.Sort_Order) - Number(b.Sort_Order))
        .map((n) => n.Note_ID);
      saveCache();
      clearTimeout(reorderTimer);
      reorderTimer = setTimeout(async () => {
        if (!session) return;
        try {
          await apiPost({
            action: "reorder",
            userId: session.userId,
            sessionToken: session.sessionToken,
            orderedIds: orderedIds.join(",")
          });
        } catch (e) {
          // Silent background retry on next refresh
        }
      }, 1500);
    }
  };

  if (!wholeCardMode) {
    sortableOptions.handle = ".drag-handle";
  }

  sortableInstance = new Sortable(grid, sortableOptions);
}

async function togglePinNote(noteId) {
  if (!session || !noteId) return;
  const target = notes.find((n) => n.Note_ID === noteId && n.Status === "Active");
  if (!target) return;
  const nextPinned = !isNotePinned(target);
  const istNow = formatIST(new Date());
  mutationEpoch++;

  notes = notes.map((n) =>
    n.Note_ID === noteId
      ? Object.assign({}, n, {
          Pinned: nextPinned,
          Updated_At: istNow,
          _localPinDirty: n.Note_ID.startsWith("TEMP_") ? true : n._localPinDirty
        })
      : n
  );
  setPinOverride(noteId, nextPinned);
  saveCache();
  renderWorkspace();
  notify(
    "success",
    nextPinned ? "Pinned to Top" : "Unpinned",
    nextPinned ? "Critical note pinned to top of grid." : "Note returned to regular order.",
    2600
  );

  if (navigator.onLine === false) return;
  const targetId = await resolveServerNoteId(noteId);
  if (!targetId || targetId.startsWith("TEMP_")) return;
  try {
    const res = await apiPost({
      action: "pin",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      pinned: String(nextPinned)
    });
    if (res && res.success) {
      clearPinOverride(targetId);
    }
  } catch (e) {
    // Keep optimistic local pin state
  }
}

async function copyTextFallback(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // Fallback to hidden textarea below
    }
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.pointerEvents = "none";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

async function shareNoteText(note) {
  const payload =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.buildSharePayload === "function"
      ? window.SheetKeepUtils.buildSharePayload(note)
      : {
          title: String((note && note.Title) || "").trim() || "Untitled Note",
          text: [String((note && note.Title) || "").trim() || "Untitled Note", String((note && note.Content) || "").trim()].filter(Boolean).join("\n\n")
        };

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: payload.title, text: payload.text });
      notify("success", "Shared", '"' + payload.title + '" shared successfully.', 2600);
      return;
    } catch (err) {
      if (err && err.name === "AbortError") {
        return;
      }
    }
  }

  const copied = await copyTextFallback(payload.text);
  if (copied) {
    notify("success", "Copied", '"' + payload.title + '" copied to clipboard.', 2600);
  } else {
    notify("error", "Copy Unavailable", "Unable to copy note text right now.");
  }
}

// =========================================================================
// SECURE NOTE SHARING & COLLABORATION
// =========================================================================
function buildNoteSnapshot(note) {
  if (!note) return null;
  return {
    Title: note.Title || "Untitled Note",
    Content: note.Content || "",
    Color: note.Color || "white",
    Updated_At: note.Updated_At || formatIST(new Date())
  };
}

function buildPublicShareUrl(token) {
  if (!token) return "";
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.buildPublicShareLink === "function") {
    return window.SheetKeepUtils.buildPublicShareLink(window.location, token);
  }
  return window.location.origin + window.location.pathname + "?share=" + encodeURIComponent(token);
}

function generateShareTokenClient() {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.generateClientShareToken === "function") {
    return window.SheetKeepUtils.generateClientShareToken();
  }
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "") + Math.random().toString(36).slice(2, 10);
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 14);
}

function loadAppliedShareVersions(userId) {
  if (!userId) return {};
  try {
    const raw = safeStorage.get("sheetkeep_share_versions_" + userId);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveAppliedShareVersions(userId, map) {
  if (!userId) return;
  safeStorage.set("sheetkeep_share_versions_" + userId, JSON.stringify(map || {}));
}

function applySharesPayload(data) {
  if (!session || !data || typeof data !== "object") return;
  const utils = window.SheetKeepUtils;
  const prevSharesSig =
    utils && typeof utils.computeSharesSignature === "function"
      ? utils.computeSharesSignature(Array.from(ownedSharesMap.values()), sharedWithMe)
      : JSON.stringify([Array.from(ownedSharesMap.entries()), sharedWithMe]);
  const ownedList = Array.isArray(data.owned) ? data.owned : [];
  const nextMap = new Map();
  const versions = loadAppliedShareVersions(session.userId);
  let notesUpdated = false;

  ownedList.forEach((item) => {
    if (!item || !item.noteId) return;
    nextMap.set(item.noteId, item);
    const knownVer = Number(versions[item.noteId]) || 1;
    if (item.lastEditedBy && Number(item.version) > knownVer && item.note) {
      const idx = notes.findIndex((n) => n.Note_ID === item.noteId && n.Status === "Active");
      if (idx !== -1) {
        const target = notes[idx];
        const changed =
          target.Title !== item.note.Title ||
          target.Content !== item.note.Content;
        if (changed) {
          const updated = Object.assign({}, target, {
            Title: item.note.Title,
            Content: item.note.Content,
            Updated_At: item.note.Updated_At || formatIST(new Date())
          });
          notes[idx] = updated;
          notesUpdated = true;
        }
      }
      versions[item.noteId] = Number(item.version);
    }
  });

  ownedSharesMap = nextMap;
  if (Array.isArray(data.sharedWithMe)) {
    sharedWithMe = data.sharedWithMe;
  }
  const nextSharesSig =
    utils && typeof utils.computeSharesSignature === "function"
      ? utils.computeSharesSignature(Array.from(ownedSharesMap.values()), sharedWithMe)
      : JSON.stringify([Array.from(ownedSharesMap.entries()), sharedWithMe]);
  if (notesUpdated) {
    saveAppliedShareVersions(session.userId, versions);
    saveCache();
  }
  if (notesUpdated || nextSharesSig !== prevSharesSig) {
    renderWorkspace();
  }
}

let shareListInFlight = null;
async function fetchAllSharesFromBackend() {
  if (!session || navigator.onLine === false) return;
  if (shareListInFlight) return shareListInFlight;
  shareListInFlight = (async () => {
    try {
      const res = await apiGet({
        action: "list_shares",
        userId: session.userId,
        sessionToken: session.sessionToken
      });
      if (res && res.success && res.data) {
        applySharesPayload(res.data);
      }
    } catch (e) {
      // Silent background check
    } finally {
      shareListInFlight = null;
    }
  })();
  return shareListInFlight;
}

function fetchOwnedShares() {
  return fetchAllSharesFromBackend();
}

function fetchSharedWithMe() {
  return fetchAllSharesFromBackend();
}

function refreshSharingState() {
  if (!session || navigator.onLine === false) return;
  fetchAllSharesFromBackend();
}

function renderShareModalState() {
  if (!shareModalNote) return;
  const data = shareModalData || {
    noteId: shareModalNote.Note_ID,
    publicEnabled: false,
    publicPermission: "view",
    publicToken: "",
    collaborators: []
  };

  const subtitle = document.getElementById("share-note-subtitle");
  if (subtitle) subtitle.textContent = shareModalNote.Title || "Untitled Note";

  const toggleBtn = document.getElementById("share-public-toggle");
  const toggleKnob = document.getElementById("share-public-knob");
  const publicDesc = document.getElementById("share-public-desc");
  const publicControls = document.getElementById("share-public-controls");
  const permViewBtn = document.getElementById("share-perm-view");
  const permEditBtn = document.getElementById("share-perm-edit");
  const linkInput = document.getElementById("share-link-input");
  const previewLink = document.getElementById("share-open-preview-link");

  const enabled = Boolean(data.publicEnabled);
  const perm = data.publicPermission === "edit" ? "edit" : "view";

  if (toggleBtn) {
    toggleBtn.setAttribute("aria-checked", String(enabled));
    toggleBtn.classList.toggle("bg-indigo-600", enabled);
    toggleBtn.classList.toggle("bg-slate-600", !enabled);
  }
  if (toggleKnob) {
    toggleKnob.classList.toggle("translate-x-6", enabled);
    toggleKnob.classList.toggle("translate-x-1", !enabled);
  }
  if (publicDesc) {
    publicDesc.textContent = !enabled
      ? "Off — previous public links are invalid"
      : perm === "edit"
        ? "Active — anyone with this link can edit"
        : "Active — anyone with this link can view";
  }
  if (publicControls) {
    publicControls.classList.toggle("hidden", !enabled);
  }

  if (permViewBtn && permEditBtn) {
    const isView = perm === "view";
    permViewBtn.setAttribute("aria-pressed", String(isView));
    permEditBtn.setAttribute("aria-pressed", String(!isView));
    permViewBtn.className = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap min-h-[34px] " +
      (isView ? "share-perm-active" : "text-slate-400 hover:text-white");
    permEditBtn.className = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap min-h-[34px] " +
      (!isView ? "share-perm-active" : "text-slate-400 hover:text-white");
  }

  const shareUrl = enabled && data.publicToken ? buildPublicShareUrl(data.publicToken) : "";
  if (linkInput) linkInput.value = shareUrl;
  if (previewLink) previewLink.href = shareUrl || "#";

  const collabList = document.getElementById("share-collab-list");
  const collabEmpty = document.getElementById("share-collab-empty");
  const collabs = Array.isArray(data.collaborators) ? data.collaborators : [];
  if (collabList) {
    collabList.textContent = "";
    collabs.forEach((c) => {
      const row = document.createElement("div");
      row.className = "flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#0D121D] px-3 py-2";

      const left = document.createElement("div");
      left.className = "flex items-center gap-2.5 min-w-0";

      const av = document.createElement("span");
      av.className = "h-7 w-7 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 font-display text-[11px] font-bold flex items-center justify-center shrink-0";
      av.textContent = getInitials(c.email);

      const emailEl = document.createElement("span");
      emailEl.className = "text-xs font-medium text-slate-200 truncate";
      emailEl.textContent = c.email;

      left.appendChild(av);
      left.appendChild(emailEl);

      const right = document.createElement("div");
      right.className = "flex items-center gap-1.5 shrink-0";

      const roleSel = document.createElement("select");
      roleSel.setAttribute("aria-label", "Permission for " + c.email);
      roleSel.className = "rounded-lg border border-white/[0.1] bg-[#151B2B] px-2 py-1 text-[11px] font-semibold text-slate-200 focus:border-[#6366F1] focus:outline-none min-h-[32px]";
      const optView = document.createElement("option");
      optView.value = "view";
      optView.textContent = "View only";
      const optEdit = document.createElement("option");
      optEdit.value = "edit";
      optEdit.textContent = "Editor";
      roleSel.appendChild(optView);
      roleSel.appendChild(optEdit);
      roleSel.value = c.permission === "edit" ? "edit" : "view";
      roleSel.addEventListener("change", () => updateCollaboratorPermission(c.email, roleSel.value));

      const remBtn = document.createElement("button");
      remBtn.type = "button";
      remBtn.setAttribute("aria-label", "Remove " + c.email);
      remBtn.title = "Remove access";
      remBtn.className = "rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-300 transition-colors min-h-[32px] min-w-[32px] flex items-center justify-center";
      remBtn.innerHTML = '<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      remBtn.addEventListener("click", () => removeCollaboratorAccess(c.email));

      right.appendChild(roleSel);
      right.appendChild(remBtn);
      row.appendChild(left);
      row.appendChild(right);
      collabList.appendChild(row);
    });
  }
  if (collabEmpty) {
    collabEmpty.classList.toggle("hidden", collabs.length > 0);
  }
}

function setShareCollabError(message) {
  const errEl = document.getElementById("share-collab-error");
  const emailInp = document.getElementById("share-collab-email");
  const msg = String(message || "").trim();
  if (errEl) {
    errEl.textContent = msg;
    errEl.classList.toggle("hidden", !msg);
  }
  if (emailInp) {
    emailInp.classList.toggle("is-invalid", Boolean(msg));
    if (msg) {
      emailInp.setAttribute("aria-invalid", "true");
    } else {
      emailInp.removeAttribute("aria-invalid");
    }
  }
}

async function openShareModal(note) {
  if (!session || !note) return;
  const resolvedId = await resolveServerNoteId(note.Note_ID);
  const activeNote =
    notes.find((n) => n.Note_ID === resolvedId) ||
    Object.assign({}, note, { Note_ID: resolvedId || note.Note_ID });
  shareModalNote = activeNote;
  shareModalData = ownedSharesMap.get(activeNote.Note_ID) || {
    noteId: activeNote.Note_ID,
    publicEnabled: false,
    publicPermission: "view",
    publicToken: "",
    collaborators: []
  };

  const emailInp = document.getElementById("share-collab-email");
  const roleSel = document.getElementById("share-collab-role");
  const copyLbl = document.getElementById("share-copy-link-label");
  if (emailInp) emailInp.value = "";
  if (roleSel) roleSel.value = "view";
  if (copyLbl) copyLbl.textContent = "Copy link";
  setShareCollabError("");

  renderShareModalState();
  const modal = document.getElementById("share-modal");
  if (modal) modal.classList.remove("hidden");

  if (navigator.onLine === false) return;
  try {
    const res = await apiGet({
      action: "get_note_share",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: activeNote.Note_ID
    });
    if (res && res.success && res.data && shareModalNote && shareModalNote.Note_ID === activeNote.Note_ID) {
      shareModalData = res.data;
      const hasCollabs = Array.isArray(res.data.collaborators) && res.data.collaborators.length > 0;
      if (res.data.publicEnabled || hasCollabs) {
        ownedSharesMap.set(activeNote.Note_ID, res.data);
      } else {
        ownedSharesMap.delete(activeNote.Note_ID);
      }
      renderShareModalState();
    }
  } catch (e) {
    // Keep current UI state
  }
}

function closeShareModal() {
  const modal = document.getElementById("share-modal");
  if (modal) modal.classList.add("hidden");
  setShareCollabError("");
  shareModalNote = null;
  shareModalData = null;
  if (shareCopyResetTimer) {
    clearTimeout(shareCopyResetTimer);
    shareCopyResetTimer = null;
  }
}

function setSharePublicButtonsDisabled(disabled) {
  ["share-public-toggle", "share-perm-view", "share-perm-edit", "share-reset-link-btn"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = Boolean(disabled);
  });
}

async function saveShareSettingsUpdate(patch, toastTitle, toastMessage) {
  if (!session || !shareModalNote) return;
  const targetNoteId = shareModalNote.Note_ID;
  const prevData = shareModalData
    ? Object.assign({}, shareModalData)
    : {
        noteId: targetNoteId,
        publicEnabled: false,
        publicPermission: "view",
        publicToken: "",
        collaborators: []
      };

  const nextEnabled =
    patch && patch.publicEnabled !== undefined ? Boolean(patch.publicEnabled) : Boolean(prevData.publicEnabled);
  const nextPerm =
    patch && patch.publicPermission ? (patch.publicPermission === "edit" ? "edit" : "view") : (prevData.publicPermission || "view");
  const rotateToken = Boolean(patch && patch.rotateToken);
  let nextToken = prevData.publicToken || "";
  if (!nextEnabled) {
    nextToken = "";
  } else if (!nextToken || rotateToken) {
    nextToken = generateShareTokenClient();
  }

  // Optimistically show the generated link immediately while persisting in the background
  const optimisticData = Object.assign({}, prevData, {
    publicEnabled: nextEnabled,
    publicPermission: nextPerm,
    publicToken: nextToken
  });
  shareModalData = optimisticData;
  renderShareModalState();
  setSharePublicButtonsDisabled(true);

  try {
    const res = await apiPost({
      action: "update_share",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetNoteId,
      ownerName: session.fullName || "",
      ownerEmail: session.email || "",
      publicEnabled: String(nextEnabled),
      publicPermission: nextPerm,
      publicToken: nextToken,
      rotateToken: String(rotateToken),
      title: shareModalNote.Title || "Untitled Note",
      content: shareModalNote.Content || "",
      color: shareModalNote.Color || "white",
      updatedAt: shareModalNote.Updated_At || formatIST(new Date())
    });
    if (res && res.success && res.data) {
      if (shareModalNote && shareModalNote.Note_ID === targetNoteId) {
        shareModalData = res.data;
        renderShareModalState();
      }
      if (res.data.publicEnabled || (Array.isArray(res.data.collaborators) && res.data.collaborators.length > 0)) {
        ownedSharesMap.set(targetNoteId, res.data);
      } else {
        ownedSharesMap.delete(targetNoteId);
      }
      renderWorkspace();
      if (toastTitle) notify("success", toastTitle, toastMessage || "Saved successfully.", 2600);
    } else {
      if (shareModalNote && shareModalNote.Note_ID === targetNoteId) {
        shareModalData = prevData;
        renderShareModalState();
      }
      const errMsg = res && res.message ? String(res.message) : "";
      const friendlyMsg = errMsg.toLowerCase().includes("unsupported post action")
        ? "Could not save sharing settings. Please deploy the latest script version."
        : errMsg || "Could not update sharing settings.";
      notify("error", "Sharing Error", friendlyMsg);
    }
  } catch (e) {
    if (shareModalNote && shareModalNote.Note_ID === targetNoteId) {
      shareModalData = prevData;
      renderShareModalState();
    }
    notify("error", "Connection Error", "Unable to update sharing settings right now.");
  } finally {
    setSharePublicButtonsDisabled(false);
  }
}

async function updateCollaboratorPermission(email, permission) {
  if (!session || !shareModalNote) return;
  try {
    const res = await apiPost({
      action: "add_collaborator",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: shareModalNote.Note_ID,
      ownerName: session.fullName || "",
      ownerEmail: session.email || "",
      email: email,
      permission: permission,
      title: shareModalNote.Title || "Untitled Note",
      content: shareModalNote.Content || "",
      color: shareModalNote.Color || "white",
      updatedAt: shareModalNote.Updated_At || formatIST(new Date())
    });
    if (res && res.success && res.data) {
      shareModalData = res.data;
      ownedSharesMap.set(shareModalNote.Note_ID, res.data);
      renderShareModalState();
      renderWorkspace();
      notify("success", "Permission Updated", email + " is now " + (permission === "edit" ? "an Editor." : "View only."), 2400);
    } else {
      notify("error", "Update Failed", (res && res.message) || "Could not update permission.");
    }
  } catch (e) {
    notify("error", "Connection Error", "Unable to update permission right now.");
  }
}

async function removeCollaboratorAccess(email) {
  if (!session || !shareModalNote) return;
  try {
    const res = await apiPost({
      action: "remove_collaborator",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: shareModalNote.Note_ID,
      email: email
    });
    if (res && res.success && res.data) {
      shareModalData = res.data;
      if (res.data.publicEnabled || (Array.isArray(res.data.collaborators) && res.data.collaborators.length > 0)) {
        ownedSharesMap.set(shareModalNote.Note_ID, res.data);
      } else {
        ownedSharesMap.delete(shareModalNote.Note_ID);
      }
      renderShareModalState();
      renderWorkspace();
      notify("info", "Access Removed", "Removed " + email + " from this note.", 2400);
    } else {
      notify("error", "Remove Failed", (res && res.message) || "Could not remove collaborator.");
    }
  } catch (e) {
    notify("error", "Connection Error", "Unable to remove collaborator right now.");
  }
}

async function openPublicShareScreen(token) {
  publicShareToken = String(token || "").trim();
  publicShareData = null;

  const loader = document.getElementById("auth-loading-screen");
  const authScreen = document.getElementById("auth-screen");
  const appScreen = document.getElementById("app-screen");
  const mobNav = document.getElementById("mobile-bottom-nav");
  const searchWrap = document.getElementById("header-search-wrap");
  const signedInActions = document.getElementById("header-signedin-actions");
  const sharedScreen = document.getElementById("shared-note-screen");
  const loadingBox = document.getElementById("shared-loading-box");
  const errorBox = document.getElementById("shared-error-box");
  const noteCard = document.getElementById("shared-note-card");
  const backLabel = document.getElementById("shared-back-label");

  if (loader) loader.classList.add("hidden");
  if (authScreen) authScreen.classList.add("hidden");
  if (appScreen) appScreen.classList.add("hidden");
  if (mobNav) mobNav.classList.add("hidden");
  if (searchWrap) searchWrap.classList.remove("lg:flex");
  if (signedInActions) signedInActions.classList.add("hidden");
  if (sharedScreen) sharedScreen.classList.remove("hidden");
  if (loadingBox) loadingBox.classList.remove("hidden");
  if (errorBox) errorBox.classList.add("hidden");
  if (noteCard) noteCard.classList.add("hidden");
  if (backLabel) backLabel.textContent = session ? "Back to My Notes" : "Open NoteVault";
  setAuthLoading(false);

  try {
    const res = await apiGet({
      action: "get_public_share",
      token: publicShareToken
    });
    if (loadingBox) loadingBox.classList.add("hidden");
    if (!res || !res.success || !res.data) {
      const desc = document.getElementById("shared-error-desc");
      if (desc) desc.textContent = (res && res.message) || "This note link is invalid or has been turned off by the owner.";
      if (errorBox) errorBox.classList.remove("hidden");
      return;
    }

    publicShareData = res.data;
    renderPublicSharedNote();
  } catch (e) {
    if (loadingBox) loadingBox.classList.add("hidden");
    const desc = document.getElementById("shared-error-desc");
    if (desc) desc.textContent = "Unable to load this shared note right now. Please check your connection.";
    if (errorBox) errorBox.classList.remove("hidden");
  }
}

function renderPublicSharedNote() {
  if (!publicShareData) return;
  const noteCard = document.getElementById("shared-note-card");
  const accentBar = document.getElementById("shared-accent-bar");
  const metaText = document.getElementById("shared-meta-text");
  const readonlyView = document.getElementById("shared-readonly-view");
  const editForm = document.getElementById("shared-edit-form");

  const n = publicShareData.note || {};
  const col = getColorTheme(getColorObj(n.Color));
  const isEditor = publicShareData.permission === "edit";

  if (noteCard) {
    noteCard.style.backgroundColor = col.bg;
    noteCard.style.backgroundImage = col.surface;
    noteCard.style.backgroundRepeat = "no-repeat";
    noteCard.style.borderColor = col.border;
    noteCard.classList.remove("hidden");
  }
  if (accentBar) accentBar.style.backgroundColor = col.accent;
  if (metaText) {
    metaText.textContent = "Shared by " + (publicShareData.ownerName || "NoteVault User") + " · " + (isEditor ? "Editor access" : "View only");
  }

  const subInfoParts = [];
  if (n.Updated_At) subInfoParts.push("Updated " + n.Updated_At);
  if (publicShareData.lastEditedBy) subInfoParts.push("Last edited by " + publicShareData.lastEditedBy);
  const subInfo = subInfoParts.join(" · ");

  if (isEditor) {
    if (readonlyView) readonlyView.classList.add("hidden");
    if (editForm) editForm.classList.remove("hidden");
    const titleInp = document.getElementById("shared-edit-title");
    const contentInp = document.getElementById("shared-edit-content");
    const subMeta = document.getElementById("shared-edit-submeta");
    if (titleInp) titleInp.value = n.Title || "";
    if (contentInp) contentInp.value = n.Content || "";
    if (subMeta) subMeta.textContent = subInfo;
  } else {
    if (editForm) editForm.classList.add("hidden");
    if (readonlyView) readonlyView.classList.remove("hidden");
    const viewTitle = document.getElementById("shared-view-title");
    const viewSub = document.getElementById("shared-view-submeta");
    const viewContent = document.getElementById("shared-view-content");
    const cleanViewTitle = String(n.Title || "").trim();
    if (viewTitle) {
      viewTitle.textContent = cleanViewTitle;
      viewTitle.classList.toggle("hidden", !cleanViewTitle);
    }
    if (viewSub) {
      viewSub.textContent = subInfo;
      viewSub.classList.toggle("hidden", !subInfo);
    }
    if (viewContent) viewContent.textContent = n.Content || "";
  }
}

function exitPublicShareScreen() {
  publicShareToken = "";
  publicShareData = null;
  try {
    if (window.history && typeof window.history.pushState === "function") {
      window.history.pushState({}, "", getAppBaseUrl());
    }
  } catch (e) {}
  const sharedScreen = document.getElementById("shared-note-screen");
  if (sharedScreen) sharedScreen.classList.add("hidden");
  if (session) {
    enterWorkspace(session, 0, { skipPersist: true, initialTab: "notes" });
  } else {
    restoreSessionOnLoad();
  }
}

function hasTextSelectionInCard(card) {
  if (!window.getSelection) return false;
  const sel = window.getSelection();
  if (!sel || !String(sel).trim().length) return false;
  if (!card || !sel.anchorNode) return false;
  return card.contains(sel.anchorNode);
}

let editModalMode = "edit";
let editModalIsCollab = false;
let editModalIsTrash = false;

function setEditModalMode(mode) {
  const nextMode = mode === "view" ? "view" : "edit";
  const isReadOnly = nextMode === "view";
  editModalMode = nextMode;
  const modal = document.getElementById("edit-modal");
  const modalTitle = document.getElementById("edit-modal-title");
  const titleInp = document.getElementById("edit-title");
  const editorEl = document.getElementById("edit-content-editor");
  const saveBtn = document.getElementById("edit-save-btn");
  const pinBtn = document.getElementById("edit-pin-btn");
  const bottomBar = document.getElementById("edit-bottom-bar");
  const formatBar = document.getElementById("edit-format-toolbar");
  const addCheckBtn = document.getElementById("edit-checklist-add-btn");

  if (modal) modal.dataset.mode = nextMode;
  if (modalTitle) {
    modalTitle.textContent = editModalIsTrash
      ? "Deleted Note"
      : editModalIsCollab
        ? (isReadOnly ? "Shared Note (View only)" : "Shared Note")
        : (isReadOnly ? "View Note" : "Edit Note");
  }
  if (titleInp) titleInp.readOnly = isReadOnly;
  if (editorEl) editorEl.contentEditable = isReadOnly ? "false" : "true";
  if (saveBtn) saveBtn.classList.toggle("hidden", isReadOnly);
  if (pinBtn) pinBtn.classList.toggle("hidden", isReadOnly || editModalIsCollab || editModalIsTrash);
  if (bottomBar) bottomBar.classList.toggle("hidden", isReadOnly);
  if (isReadOnly && formatBar) formatBar.classList.add("hidden");
  if (addCheckBtn) addCheckBtn.classList.toggle("hidden", isReadOnly);

  syncEditChipBar();
  syncEditFormatToolbarState();
}

function getEditNoteSnapshotKey() {
  if (editChecklistMode) {
    syncChecklistToHiddenInput();
  } else {
    syncEditorToHiddenInput();
  }
  const titleVal = (document.getElementById("edit-title") && document.getElementById("edit-title").value) || "";
  const catVal = (document.getElementById("edit-category") && document.getElementById("edit-category").value) || "";
  const contentVal = (document.getElementById("edit-content") && document.getElementById("edit-content").value) || "";
  return JSON.stringify({
    t: titleVal.trim(),
    c: catVal.trim(),
    b: contentVal.trim(),
    col: editColor,
    bg: editBackground,
    pin: Boolean(editPinned),
    rem: getNoteReminderAt({ Reminder_At: editReminderAt }),
    rep: editReminderRepeat || "none",
    attCount: editAttachments.length,
    attIds: editAttachments.map((a) => a.id).join(",")
  });
}

function syncEditChipBar() {
  const chipsRow = document.getElementById("edit-chips-row");
  const remBtn = document.getElementById("edit-view-reminder");
  const labelsWrap = document.getElementById("edit-label-chips");
  let hasAny = false;

  if (remBtn) {
    const remNorm = getNoteReminderAt({ Reminder_At: editReminderAt });
    if (remNorm && !editModalIsCollab) {
      const isDue = isNoteReminderDue(remNorm);
      const repeatLabel = editReminderRepeat && editReminderRepeat !== "none" ? " · " + formatRepeatRuleText(editReminderRepeat) : "";
      remBtn.className =
        "inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-[12px] font-medium reminder-badge whitespace-nowrap shrink-0 hover:brightness-95 transition-all " +
        (isDue ? "reminder-badge-overdue" : "");
      remBtn.innerHTML = isDue
        ? '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span></span>'
        : '<span class="edit-rem-check-badge w-[16px] h-[16px] rounded-full shrink-0 inline-flex items-center justify-center" aria-hidden="true"><svg class="h-[10px] w-[10px] text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7" /></svg></span><span></span>';
      remBtn.querySelector("span:last-child").textContent = formatReminderLabelText(remNorm) + repeatLabel;
      remBtn.classList.remove("hidden");
      remBtn.classList.add("inline-flex");
      hasAny = true;
    } else {
      remBtn.classList.add("hidden");
      remBtn.classList.remove("inline-flex");
    }
  }

  if (labelsWrap) {
    labelsWrap.textContent = "";
    if (!editModalIsCollab) {
      const rawCat = (document.getElementById("edit-category") && document.getElementById("edit-category").value) || "";
      const tags = rawCat
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s);
      tags.forEach((tag) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "keep-meta-chip rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 hover:brightness-95 transition-all";
        chip.textContent = tag;
        chip.addEventListener("click", () => openLabelsModal());
        labelsWrap.appendChild(chip);
        hasAny = true;
      });
    }
  }

  if (chipsRow) {
    chipsRow.classList.toggle("hidden", !hasAny);
    chipsRow.classList.toggle("flex", hasAny);
  }
}

function syncEditArchiveButton(noteStatus, isCollab) {
  const btn = document.getElementById("edit-save-btn");
  if (!btn) return;
  if (isCollab) {
    btn.setAttribute("aria-label", "Save note");
    btn.setAttribute("title", "Save note");
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML =
      '<svg class="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    return;
  }
  const isArchived = noteStatus === "Archived";
  btn.setAttribute("aria-label", isArchived ? "Unarchive note" : "Archive note");
  btn.setAttribute("title", isArchived ? "Unarchive note" : "Archive note");
  btn.setAttribute("aria-pressed", String(isArchived));
  btn.innerHTML = isArchived
    ? '<svg class="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8h18"/><path d="M12 17v-6"/><path d="m9.5 13.5 2.5-2.5 2.5 2.5"/></svg>'
    : '<svg class="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8h18"/><path d="M12 11v6"/><path d="m9.5 14.5 2.5 2.5 2.5-2.5"/></svg>';
}

function openEditModal(note, options) {
  const isCollab = Boolean(note && note.sharedOwnerId);
  const isTrashNote = Boolean(note && note.Status === "Trashed");
  editModalIsCollab = isCollab;
  editModalIsTrash = isTrashNote;

  const ownerInput = document.getElementById("edit-shared-owner");
  const addMenuBtn = document.getElementById("edit-add-menu-btn");
  const paletteBtn = document.getElementById("edit-palette-btn");
  const pinBtn = document.getElementById("edit-pin-btn");
  const sheetLabelsBtn = document.getElementById("sheet-action-labels");
  if (ownerInput) ownerInput.value = isCollab ? String(note.sharedOwnerId) : "";
  if (addMenuBtn) addMenuBtn.classList.toggle("hidden", isCollab);
  if (paletteBtn) paletteBtn.classList.toggle("hidden", isCollab);
  if (pinBtn) pinBtn.classList.toggle("hidden", isCollab);
  if (sheetLabelsBtn) sheetLabelsBtn.classList.toggle("hidden", isCollab);
  syncEditArchiveButton(note && note.Status, isCollab);

  document.getElementById("edit-id").value = note.Note_ID;
  document.getElementById("edit-title").value = note.Title || "";
  document.getElementById("edit-category").value = isCollab ? "" : (note.Category || "");
  document.getElementById("edit-content").value = note.Content || "";

  const rawContent = note.Content || "";
  const hasChecklist = /^\s*[-*•]\s+\[([ xX])\]/m.test(rawContent);
  editChecklistMode = hasChecklist;
  if (hasChecklist) {
    editChecklistItems =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.extractChecklistItems === "function"
        ? window.SheetKeepUtils.extractChecklistItems(rawContent)
        : [{ checked: false, text: rawContent }];
    setChecklistModeUI(true);
    renderChecklistItems();
  } else {
    editChecklistItems = [];
    setChecklistModeUI(false);
    hydrateEditorFromMarkdown(rawContent);
  }

  editColor = note.Color || "white";
  const meta = getNoteMeta(note.Note_ID);
  editBackground = getNoteBackgroundKey(note, meta);
  const parsedEditGrad =
    window.SheetKeepThemes && typeof window.SheetKeepThemes.parseCustomGradientKey === "function"
      ? window.SheetKeepThemes.parseCustomGradientKey(editBackground)
      : null;
  if (parsedEditGrad) {
    lastCustomGradientKey = parsedEditGrad.key;
  }
  customGradientPanelOpen = Boolean(parsedEditGrad);
  editFontSize = normalizeEditFontSize(meta && meta.fontSize);
  applyEditFontSize(editFontSize, { skipHistory: true });
  editAttachments = Array.isArray(note.Attachments)
    ? note.Attachments
        .map((a) => (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeAttachment === "function"
          ? window.SheetKeepUtils.normalizeAttachment(a) || a
          : a))
        .filter(Boolean)
    : Array.isArray(meta.attachments)
    ? meta.attachments
        .map((a) => (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeAttachment === "function"
          ? window.SheetKeepUtils.normalizeAttachment(a) || a
          : a))
        .filter(Boolean)
    : [];

  editPinned = isCollab ? false : isNotePinned(note);
  syncPinToggleButton("edit-pin-btn", "edit-pin-label", editPinned);
  editReminderAt = isCollab ? "" : getNoteReminderAt(note);
  editReminderRepeat = isCollab || !editReminderAt ? "none" : (meta.reminderRepeat || "none");
  editReminderSource = editReminderAt ? "custom" : "none";
  editReminderOpen = false;
  syncReminderControls("edit", editReminderAt, false);

  const editedText = document.getElementById("edit-more-edited-text");
  if (editedText) {
    editedText.textContent =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.formatEditedShortDate === "function"
        ? window.SheetKeepUtils.formatEditedShortDate(note.Updated_At || note.Date_Time)
        : "Edited " + (note.Updated_At || "just now");
  }

  closeAllEditSheets();
  hideFormatStrip();
  closeFindBar();
  renderKeepPaletteControls();
  renderEditAttachments();
  applyEditSurface();
  syncEditChipBar();

  const notePage = document.getElementById("edit-modal");
  const wasHidden = notePage.classList.contains("hidden");
  notePage.classList.remove("hidden");
  const scrollBody = document.getElementById("edit-scroll-body");
  if (scrollBody) scrollBody.scrollTop = 0;
  document.body.classList.add("overflow-hidden");

  if (wasHidden && typeof syncAppBackHistoryGuard === "function") {
    syncAppBackHistoryGuard();
  }

  setEditModalMode(options && options.mode === "view" ? "view" : (isTrashNote ? "view" : "edit"));
  resetEditHistory();
  editInitialSnapshot = getEditNoteSnapshotKey();

  if (options && options.openReminder && !isCollab && !isTrashNote) {
    openReminderModal();
  }
}

async function trashNote(noteId) {
  if (!session || !noteId) return;
  const istNow = formatIST(new Date());
  mutationEpoch++;
  clearPinOverride(noteId);
  clearReminderOverride(noteId);
  notes = notes.map((n) => n.Note_ID === noteId ? Object.assign({}, n, { Status: "Trashed", Pinned: false, Reminder_At: "", Trashed_At: istNow, Updated_At: istNow }) : n);
  saveCache(); renderWorkspace();
  notify("info", "Moved to Trash", "Moved to Trash (auto-deletes in 7 days).");

  if (navigator.onLine === false) return;
  const targetId = await resolveServerNoteId(noteId);
  if (!targetId || targetId.startsWith("TEMP_")) return;
  try {
    const res = await apiPost({ action: "trash", userId: session.userId, sessionToken: session.sessionToken, noteId: targetId });
    if (!res.success) { notify("error", "Trash Failed", res.message || "Failed to move note to Trash."); syncFromSheets(true, false); }
  } catch (e) {
    notify("error", "Trash Failed", "Network error."); syncFromSheets(true, false);
  }
}

async function restoreNote(noteId) {
  if (!session || !noteId) return;
  const istNow = formatIST(new Date());
  mutationEpoch++;
  notes = notes.map((n) => n.Note_ID === noteId ? Object.assign({}, n, { Status: "Active", Trashed_At: "N/A", Updated_At: istNow }) : n);
  saveCache(); renderWorkspace();
  notify("success", "Note Restored", "Note restored to Active Notes.");

  if (navigator.onLine === false) return;
  const targetId = await resolveServerNoteId(noteId);
  if (!targetId || targetId.startsWith("TEMP_")) return;
  try {
    const res = await apiPost({ action: "restore", userId: session.userId, sessionToken: session.sessionToken, noteId: targetId });
    if (!res.success) { notify("error", "Restore Failed", res.message || "Could not restore note."); syncFromSheets(true, false); }
  } catch (e) {
    notify("error", "Restore Failed", "Network error."); syncFromSheets(true, false);
  }
}

async function deleteForever(noteId) {
  if (!session || !noteId) return;
  mutationEpoch++;
  notes = notes.filter((n) => n.Note_ID !== noteId);
  if (ownedSharesMap.has(noteId)) {
    ownedSharesMap.delete(noteId);
  }
  saveCache(); renderWorkspace();
  notify("info", "Deleted Permanently", "Note deleted permanently.");

  if (navigator.onLine === false) return;
  const targetId = await resolveServerNoteId(noteId);
  if (!targetId || targetId.startsWith("TEMP_")) return;
  try {
    const res = await apiPost({ action: "delete", userId: session.userId, sessionToken: session.sessionToken, noteId: targetId });
    if (!res.success) { notify("error", "Delete Failed", res.message || "Failed to delete note."); syncFromSheets(true, false); }
  } catch (e) {
    notify("error", "Delete Failed", "Network error."); syncFromSheets(true, false);
  }
}

async function emptyRecycleBin() {
  if (!session) return;
  const trashed = notes.filter((n) => n.Status === "Trashed");
  if (trashed.length === 0) {
    closeEmptyBinModal();
    return;
  }
  mutationEpoch++;
  const ids = trashed.map((n) => n.Note_ID);
  ids.forEach((id) => {
    if (ownedSharesMap.has(id)) {
      ownedSharesMap.delete(id);
    }
  });
  notes = notes.filter((n) => n.Status !== "Trashed");
  saveCache();
  closeEmptyBinModal();
  renderWorkspace();
  notify("info", "Trash Emptied", "Permanently removed " + ids.length + (ids.length === 1 ? " note." : " notes."));

  if (navigator.onLine === false) return;
  const activeUserId = session.userId;
  const activeToken = session.sessionToken;
  const results = await Promise.allSettled(
    ids.map(async (rawId) => {
      const targetId = await resolveServerNoteId(rawId);
      if (!targetId || String(targetId).startsWith("TEMP_")) {
        return { success: true, skipped: true };
      }
      return apiPost({
        action: "delete",
        userId: activeUserId,
        sessionToken: activeToken,
        noteId: targetId
      });
    })
  );
  const failedCount = results.filter(
    (r) => r.status === "rejected" || !r.value || r.value.success === false
  ).length;
  if (failedCount > 0) {
    notify(
      "error",
      "Delete Incomplete",
      "Could not permanently delete " + failedCount + (failedCount === 1 ? " note." : " notes.") + " Syncing your Trash."
    );
    syncFromSheets(true, false);
  }
}

// =========================================================================
// EVENT LISTENERS
// =========================================================================
const tabLoginBtn = document.getElementById("tab-login");
if (tabLoginBtn) tabLoginBtn.addEventListener("click", () => switchAuthTab("login"));
const tabSignupBtn = document.getElementById("tab-signup");
if (tabSignupBtn) tabSignupBtn.addEventListener("click", () => switchAuthTab("signup"));
const openForgotFooterBtn = document.getElementById("open-forgot-footer-btn");
if (openForgotFooterBtn) openForgotFooterBtn.addEventListener("click", () => switchAuthTab("forgot"));
const backToLoginBtn = document.getElementById("back-to-login-btn");
if (backToLoginBtn) backToLoginBtn.addEventListener("click", () => switchAuthTab("login"));

const toggleLoginPasswordBtn = document.getElementById("toggle-password-btn");
if (toggleLoginPasswordBtn) {
  toggleLoginPasswordBtn.addEventListener("click", () => {
    const inp = document.getElementById("login-password");
    const show = inp ? inp.type === "password" : false;
    setPasswordFieldVisibility("login-password", "toggle-password-btn", "eye-icon", show, "password");
    toggleLoginPasswordBtn.setAttribute("aria-pressed", String(show));
  });
}

let googleAuthInFlight = false;

function setGoogleAuthButtonsLoading(activeBtnId, isLoading) {
  const configs = [
    {
      btnId: "auth-google-btn",
      spinnerId: "auth-google-spinner",
      iconId: "auth-google-icon",
      labelId: "auth-google-label"
    },
    {
      btnId: "auth-google-signup-btn",
      spinnerId: "auth-google-signup-spinner",
      iconId: "auth-google-signup-icon",
      labelId: "auth-google-signup-label"
    }
  ];
  configs.forEach((cfg) => {
    const btn = document.getElementById(cfg.btnId);
    const spinner = document.getElementById(cfg.spinnerId);
    const icon = document.getElementById(cfg.iconId);
    const label = document.getElementById(cfg.labelId);
    const isActive = isLoading && cfg.btnId === activeBtnId;
    if (btn) {
      btn.disabled = Boolean(isLoading);
      btn.setAttribute("aria-busy", isActive ? "true" : "false");
    }
    if (spinner) spinner.classList.toggle("hidden", !isActive);
    if (icon) icon.classList.toggle("hidden", isActive);
    if (label) label.textContent = isActive ? "Signing in with Google..." : "Continue with Google";
  });
}

async function handleGoogleAuthClick(activeBtnId) {
  if (googleAuthInFlight) return;
  googleAuthInFlight = true;
  setGoogleAuthButtonsLoading(activeBtnId, true);

  try {
    // Call immediately on the user click gesture when already loaded so browsers never block the popup.
    const backend =
      window.NoteVaultBackend && typeof window.NoteVaultBackend.signInWithGooglePopup === "function"
        ? window.NoteVaultBackend
        : await ensureFirestoreBackend();

    if (!backend || typeof backend.signInWithGooglePopup !== "function") {
      showNoteVaultToast("error", "Google Sign-In is still loading. Please try again in a moment.");
      return;
    }

    const res = await backend.signInWithGooglePopup({
      theme: "system",
      getSubscriptionId: () => waitForOneSignalSubscriptionId(1800)
    });

    if (res && res.success && res.data) {
      const savedDeviceId = res.data.lastDeviceId || res.data.latestDeviceId || "";
      lastSyncedOneSignalSubId = savedDeviceId;
      console.info(
        "[NoteVault][Login] Google Sign-In OK | permission:",
        typeof Notification !== "undefined" ? Notification.permission : "unsupported",
        "| subscriptionId:",
        getOneSignalSubscriptionId() || "(none)",
        "| saved lastDeviceId:",
        savedDeviceId || "(none)"
      );
      isSmartLoggedOut = false;
      showNoteVaultToast(
        "success",
        res.data.isNewUser
          ? "Account created with Google — Redirecting to your notes..."
          : "Signed in with Google — Redirecting to your notes..."
      );
      enterWorkspace(res.data, res.purgedCount);
      if (!lastSyncedOneSignalSubId) {
        waitForOneSignalSubscriptionId(3500)
          .then((lateId) => {
            if (lateId && session && session.userId && session.sessionToken) {
              syncSubscriptionIdToServer(true);
            }
          })
          .catch(() => {});
      }
    } else {
      showNoteVaultToast(
        "error",
        (res && res.message) || "Google Sign-In failed. Please try again."
      );
    }
  } catch (err) {
    showNoteVaultToast(
      "error",
      getReadableBackendErrorMessage(err, "Google Sign-In failed. Please try again.")
    );
  } finally {
    googleAuthInFlight = false;
    setGoogleAuthButtonsLoading(activeBtnId, false);
  }
}

const authGoogleBtn = document.getElementById("auth-google-btn");
if (authGoogleBtn) {
  authGoogleBtn.addEventListener("click", () => handleGoogleAuthClick("auth-google-btn"));
}

const toggleSignupPasswordBtn = document.getElementById("toggle-signup-password-btn");
if (toggleSignupPasswordBtn) {
  toggleSignupPasswordBtn.addEventListener("click", () => {
    const inp = document.getElementById("signup-password");
    const show = inp ? inp.type === "password" : false;
    setPasswordFieldVisibility(
      "signup-password",
      "toggle-signup-password-btn",
      "signup-password-eye-icon",
      show,
      "password"
    );
    toggleSignupPasswordBtn.setAttribute("aria-pressed", String(show));
  });
}

const authGoogleSignupBtn = document.getElementById("auth-google-signup-btn");
if (authGoogleSignupBtn) {
  authGoogleSignupBtn.addEventListener("click", () => handleGoogleAuthClick("auth-google-signup-btn"));
}

const toggleForgotNewpassBtn = document.getElementById("toggle-forgot-newpass-btn");
if (toggleForgotNewpassBtn) {
  toggleForgotNewpassBtn.addEventListener("click", () => {
    const inp = document.getElementById("forgot-newpass");
    setPasswordFieldVisibility(
      "forgot-newpass",
      "toggle-forgot-newpass-btn",
      "forgot-newpass-eye-icon",
      inp ? inp.type === "password" : false,
      "new password"
    );
  });
}

function setLoginButtonLoading(isLoading) {
  const btn = document.getElementById("login-submit-btn");
  const lbl = document.getElementById("login-submit-label");
  const spinner = document.getElementById("login-submit-spinner");
  const arrow = document.getElementById("login-submit-arrow");
  if (btn) {
    btn.disabled = Boolean(isLoading);
    btn.setAttribute("aria-busy", isLoading ? "true" : "false");
  }
  if (lbl) lbl.textContent = isLoading ? "Please wait..." : "Login";
  if (spinner) spinner.classList.toggle("hidden", !isLoading);
  if (arrow) arrow.classList.toggle("hidden", Boolean(isLoading));
}

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  if (!email || !password) {
    showNoteVaultToast("error", "Please enter both your email and password.");
    return;
  }
  setLoginButtonLoading(true);
  try {
    const backend =
      window.NoteVaultBackend && typeof window.NoteVaultBackend.signInWithEmail === "function"
        ? window.NoteVaultBackend
        : await ensureFirestoreBackend();
    const lastDeviceId = await waitForOneSignalSubscriptionId(1800);
    const res =
      backend && typeof backend.signInWithEmail === "function"
        ? await backend.signInWithEmail({
            email,
            password,
            theme: "system",
            lastDeviceId,
            latestDeviceId: lastDeviceId,
            subscriptionId: lastDeviceId
          })
        : await apiPost({
            action: "login",
            email,
            password,
            last_device_id: lastDeviceId,
            lastDeviceId,
            latestDeviceId: lastDeviceId,
            subscriptionId: lastDeviceId
          });
    if (res && res.success && res.data) {
      const savedDeviceId = lastDeviceId || res.data.lastDeviceId || res.data.latestDeviceId || "";
      lastSyncedOneSignalSubId = savedDeviceId;
      console.info(
        "[NoteVault][Login] Email Sign-In OK | permission:",
        typeof Notification !== "undefined" ? Notification.permission : "unsupported",
        "| subscriptionId:",
        getOneSignalSubscriptionId() || "(none)",
        "| saved lastDeviceId:",
        savedDeviceId || "(none)"
      );
      isSmartLoggedOut = false;
      clearLoginFormFields();
      showNoteVaultToast("success", "Logged in securely — Redirecting to your notes...");
      enterWorkspace(res.data, res.purgedCount);
      if (!lastDeviceId) {
        waitForOneSignalSubscriptionId(3500).then((lateId) => {
          if (lateId && session && session.userId && session.sessionToken) {
            syncSubscriptionIdToServer(true);
          }
        }).catch(() => {});
      }
    } else {
      showNoteVaultToast("error", (res && res.message) || "Invalid email or password.");
    }
  } catch (err) {
    showNoteVaultToast("error", getReadableBackendErrorMessage(err, "Unable to connect right now. Please try again."));
  } finally {
    setLoginButtonLoading(false);
  }
});

function setSignupButtonState(state) {
  const btn = document.getElementById("signup-submit-btn");
  const lbl = document.getElementById("signup-submit-label");
  const spinner = document.getElementById("signup-submit-spinner");
  const check = document.getElementById("signup-submit-check");
  const arrow = document.getElementById("signup-submit-arrow");
  if (!btn) return;
  const isLoading = state === "loading";
  const isSuccess = state === "success";
  btn.disabled = isLoading || isSuccess;
  btn.setAttribute("aria-busy", isLoading ? "true" : "false");
  btn.classList.toggle("signup-btn-success", isSuccess);
  if (spinner) spinner.classList.toggle("hidden", !isLoading);
  if (check) check.classList.toggle("hidden", !isSuccess);
  if (arrow) arrow.classList.toggle("hidden", isLoading || isSuccess);
  if (lbl) {
    lbl.textContent = isLoading
      ? "Please wait..."
      : isSuccess
        ? "Account Created!"
        : "Create Account";
  }
}

document.getElementById("signup-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nameEl = document.getElementById("signup-name");
  const emailEl = document.getElementById("signup-email");
  const passEl = document.getElementById("signup-password");
  const fullName = nameEl ? nameEl.value.trim() : "";
  const email = emailEl ? emailEl.value.trim().toLowerCase() : "";
  const password = passEl ? passEl.value : "";

  if (fullName.length < 2) return showNoteVaultToast("error", "Full name must be at least 2 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showNoteVaultToast("error", "Enter a valid email address.");
  if (password.length < 6) return showNoteVaultToast("error", "Password must be at least 6 characters.");

  setSignupButtonState("loading");
  try {
    const backend =
      window.NoteVaultBackend && typeof window.NoteVaultBackend.signUpWithEmail === "function"
        ? window.NoteVaultBackend
        : await ensureFirestoreBackend();
    if (!backend || typeof backend.signUpWithEmail !== "function") {
      showNoteVaultToast("error", "Authentication service is still loading. Please try again.");
      return;
    }

    const res = await backend.signUpWithEmail({
      fullName,
      email,
      password,
      theme: "system",
      getSubscriptionId: () => waitForOneSignalSubscriptionId(1800)
    });

    if (res && res.success) {
      const emailDisplay = document.getElementById("signup-verify-email-display");
      const verifyPanel = document.getElementById("signup-verify-link-panel");
      const submitBtn = document.getElementById("signup-submit-btn");
      const socialBlock = document.getElementById("signup-social-block");
      if (emailDisplay) emailDisplay.textContent = email;
      if (verifyPanel) verifyPanel.classList.remove("hidden");
      if (submitBtn) submitBtn.classList.add("hidden");
      if (socialBlock) socialBlock.classList.add("hidden");
      if (nameEl) nameEl.disabled = true;
      if (emailEl) emailEl.disabled = true;
      if (passEl) passEl.disabled = true;
      if (res.data) {
        persistLocalSession(res.data);
      }
      showNoteVaultToast(
        res.verificationSent === false ? "warning" : "success",
        res.message || "Account created! Check your inbox/spam folder and click the verification link."
      );
    } else {
      showNoteVaultToast("error", (res && res.message) || "Unable to create account right now.");
    }
  } catch (err) {
    showNoteVaultToast("error", getReadableBackendErrorMessage(err, "Unable to create account right now. Please try again."));
  } finally {
    setSignupButtonState("idle");
  }
});

const signupResendVerifyBtn = document.getElementById("signup-resend-verify-btn");
if (signupResendVerifyBtn) {
  signupResendVerifyBtn.addEventListener("click", async () => {
    signupResendVerifyBtn.disabled = true;
    signupResendVerifyBtn.textContent = "Sending...";
    try {
      const backend =
        window.NoteVaultBackend && typeof window.NoteVaultBackend.resendVerificationEmail === "function"
          ? window.NoteVaultBackend
          : await ensureFirestoreBackend();
      const res = await backend.resendVerificationEmail();
      showNoteVaultToast(
        res && res.success ? "success" : "error",
        (res && res.message) || "Unable to resend verification link."
      );
    } catch (err) {
      showNoteVaultToast("error", getReadableBackendErrorMessage(err, "Unable to resend verification link."));
    } finally {
      signupResendVerifyBtn.disabled = false;
      signupResendVerifyBtn.textContent = "Resend Verification Link";
    }
  });
}

const signupGoLoginBtn = document.getElementById("signup-go-login-btn");
if (signupGoLoginBtn) {
  signupGoLoginBtn.addEventListener("click", () => {
    const email = (document.getElementById("signup-email")?.value || "").trim().toLowerCase();
    const loginEmail = document.getElementById("login-email");
    const loginPass = document.getElementById("login-password");
    if (email && loginEmail) {
      unlockLoginFormFields();
      loginEmail.value = email;
      if (loginPass) loginPass.value = "";
    }
    resetSignupVerifyPanel();
    switchAuthTab("login");
  });
}

// ---- Forgot Password (Firebase Auth sendPasswordResetEmail) ----
const forgotFormEl = document.getElementById("forgot-form");
if (forgotFormEl) {
  forgotFormEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById("forgot-email");
    const sendBtn = document.getElementById("forgot-send-reset-btn");
    const sendSpinner = document.getElementById("forgot-send-spinner");
    const sendLbl = document.getElementById("forgot-send-label");
    const email = emailInput ? emailInput.value.trim().toLowerCase() : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showNoteVaultToast("error", "Please enter a valid registered email address.");
      if (emailInput) emailInput.focus();
      return;
    }

    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.setAttribute("aria-busy", "true");
    }
    if (sendSpinner) sendSpinner.classList.remove("hidden");
    if (sendLbl) sendLbl.textContent = "Sending...";

    try {
      const backend =
        window.NoteVaultBackend && typeof window.NoteVaultBackend.sendPasswordReset === "function"
          ? window.NoteVaultBackend
          : await ensureFirestoreBackend();
      const res = await backend.sendPasswordReset(email);
      if (res && res.success) {
        const sentPanel = document.getElementById("forgot-reset-sent-panel");
        const sentEmail = document.getElementById("forgot-reset-sent-email");
        if (sentEmail) sentEmail.textContent = email;
        if (sentPanel) sentPanel.classList.remove("hidden");
        showNoteVaultToast("success", res.message || "Password reset link sent! Check your inbox and spam folder.");
      } else {
        showNoteVaultToast("error", (res && res.message) || "Unable to send password reset link.");
      }
    } catch (err) {
      showNoteVaultToast("error", getReadableBackendErrorMessage(err, "Unable to send password reset link right now."));
    } finally {
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.setAttribute("aria-busy", "false");
      }
      if (sendSpinner) sendSpinner.classList.add("hidden");
      if (sendLbl) sendLbl.textContent = "Send Reset Link";
    }
  });
}

document.getElementById("profile-logout-btn").addEventListener("click", () => logoutUser({ explicit: true }));

document.getElementById("desk-nav-notes").addEventListener("click", () => setWorkspaceTab("notes"));
const deskNavShared = document.getElementById("desk-nav-shared");
if (deskNavShared) deskNavShared.addEventListener("click", () => setWorkspaceTab("shared"));
const deskNavArchive = document.getElementById("desk-nav-archive");
if (deskNavArchive) deskNavArchive.addEventListener("click", () => setWorkspaceTab("archive"));
document.getElementById("desk-nav-trash").addEventListener("click", () => setWorkspaceTab("trash"));
document.getElementById("desk-nav-profile").addEventListener("click", () => setWorkspaceTab("profile"));
document.getElementById("sidebar-profile-card").addEventListener("click", () => setWorkspaceTab("profile"));
const sidebarAvatarEl = document.getElementById("sidebar-avatar");
if (sidebarAvatarEl) {
  const handleSidebarAvatarZoom = (e) => {
    const imgEl = document.getElementById("sidebar-avatar-img");
    const safeSrc =
      imgEl && !imgEl.classList.contains("hidden")
        ? getSafeImageSrc(imgEl.getAttribute("src") || "")
        : "";
    if (!safeSrc) return;
    e.preventDefault();
    e.stopPropagation();
    const displayName = (session && session.fullName) ? String(session.fullName).trim() : "Profile photo";
    openImageLightbox({ name: displayName, isProfileAvatar: true }, safeSrc);
  };
  sidebarAvatarEl.addEventListener("click", handleSidebarAvatarZoom);
  sidebarAvatarEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      handleSidebarAvatarZoom(e);
    }
  });
}
const profileAvatarImgZoomEl = document.getElementById("profile-avatar-img");
if (profileAvatarImgZoomEl) {
  const handleProfileAvatarZoom = (e) => {
    if (profileAvatarImgZoomEl.classList.contains("hidden")) return;
    const safeSrc = getSafeImageSrc(profileAvatarImgZoomEl.getAttribute("src") || "");
    if (!safeSrc) return;
    e.preventDefault();
    e.stopPropagation();
    const displayName = (session && session.fullName) ? String(session.fullName).trim() : "Profile photo";
    openImageLightbox({ name: displayName, isProfileAvatar: true }, safeSrc);
  };
  profileAvatarImgZoomEl.addEventListener("click", handleProfileAvatarZoom);
  profileAvatarImgZoomEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      handleProfileAvatarZoom(e);
    }
  });
}
let pendingNewFabNoteId = "";
function openNewNoteComposer() {
  if (activeTab !== "notes") setWorkspaceTab("notes");
  setComposerExpanded(true);
  const formEl = document.getElementById("composer-form");
  if (formEl) formEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function openMobCreateMenu() {
  const modal = document.getElementById("mob-create-menu-modal");
  if (!modal) {
    openNewNoteComposer();
    return;
  }
  modal.classList.remove("hidden");
  document.body.classList.add("overflow-hidden");
}
function closeMobCreateMenu(options) {
  const opts = options && typeof options === "object" ? options : {};
  const modal = document.getElementById("mob-create-menu-modal");
  if (!modal || modal.classList.contains("hidden")) return;
  modal.classList.add("hidden");
  const editModal = document.getElementById("edit-modal");
  if (!opts.keepBodyLock && (!editModal || editModal.classList.contains("hidden"))) {
    document.body.classList.remove("overflow-hidden");
  }
}
function startNewNoteFromFab(mode) {
  closeMobCreateMenu({ keepBodyLock: true });
  if (activeTab !== "notes") setWorkspaceTab("notes");
  const istNow = formatIST(new Date());
  const tempId = "TEMP_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  pendingNewFabNoteId = tempId;
  const draftNote = {
    Note_ID: tempId,
    User_ID: (session && session.userId) || "",
    Date_Time: istNow,
    Updated_At: istNow,
    Title: "",
    Category: "",
    Content: "",
    Color: "white",
    Status: "Active",
    Trashed_At: "N/A",
    Sort_Order: 0,
    Pinned: false,
    Reminder_At: ""
  };
  openEditModal(draftNote);

  if (mode === "list") {
    editChecklistMode = true;
    editChecklistItems = [{ checked: false, text: "" }];
    setChecklistModeUI(true);
    renderChecklistItems();
    syncChecklistToHiddenInput();
    editInitialSnapshot = getEditNoteSnapshotKey();
    window.setTimeout(() => {
      const firstInput = document.querySelector('#edit-checklist-items input[type="text"]');
      if (firstInput) firstInput.focus();
    }, 60);
  } else if (mode === "audio") {
    openRecordingModal();
  } else if (mode === "drawing") {
    openDrawingModal();
  } else if (mode === "image") {
    const imgInput = document.getElementById("edit-image-input");
    if (imgInput) imgInput.click();
  } else {
    window.setTimeout(() => {
      const titleInputEl = document.getElementById("edit-title");
      if (titleInputEl) {
        titleInputEl.focus();
        try {
          const len = titleInputEl.value.length;
          titleInputEl.setSelectionRange(len, len);
        } catch (err) {}
      }
    }, 60);
  }
}
document.getElementById("mob-nav-notes").addEventListener("click", openMobCreateMenu);
(function wireMobCreateMenu() {
  const modal = document.getElementById("mob-create-menu-modal");
  const closeBtn = document.getElementById("mob-create-menu-close-btn");
  if (!modal) return;
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeMobCreateMenu();
  });
  if (closeBtn) closeBtn.addEventListener("click", () => closeMobCreateMenu());
  modal.querySelectorAll("[data-create-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      startNewNoteFromFab(btn.getAttribute("data-create-mode") || "text");
    });
  });
})();
const mobNavShared = document.getElementById("mob-nav-shared");
if (mobNavShared) mobNavShared.addEventListener("click", () => setWorkspaceTab("shared"));
const mobNavHome = document.getElementById("mob-nav-home");
if (mobNavHome) {
  mobNavHome.addEventListener("click", () => {
    syncSearchInputs("");
    selectedTags = [];
    const mobSearchBar = document.getElementById("mobile-search-bar");
    if (mobSearchBar) mobSearchBar.classList.add("hidden");
    setComposerExpanded(false);
    setWorkspaceTab("notes");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
document.getElementById("mob-nav-trash").addEventListener("click", () => setWorkspaceTab("trash"));
document.getElementById("mob-nav-profile").addEventListener("click", () => setWorkspaceTab("profile"));

document.getElementById("reset-category-btn").addEventListener("click", clearTagFilters);
const sidebarClearTagsBtn = document.getElementById("sidebar-clear-tags-btn");
if (sidebarClearTagsBtn) sidebarClearTagsBtn.addEventListener("click", clearTagFilters);
["sidebar-match-any", "grid-match-any"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", () => setTagMatchMode("any"));
});
["sidebar-match-all", "grid-match-all"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", () => setTagMatchMode("all"));
});

// Desktop & Mobile Search Wiring + Cmd/Ctrl+K Shortcut
document.getElementById("search-input").addEventListener("input", (e) => {
  syncSearchInputs(e.target.value);
  if (activeTab === "profile" && e.target.value.trim()) {
    setWorkspaceTab("notes");
    return;
  }
  if (e.target.value.trim() && typeof syncAppBackHistoryGuard === "function") {
    syncAppBackHistoryGuard();
  }
  renderWorkspace();
});
document.getElementById("mobile-search-input").addEventListener("input", (e) => {
  syncSearchInputs(e.target.value);
  if (activeTab === "profile" && e.target.value.trim()) {
    setWorkspaceTab("notes");
    return;
  }
  if (e.target.value.trim() && typeof syncAppBackHistoryGuard === "function") {
    syncAppBackHistoryGuard();
  }
  renderWorkspace();
});
document.getElementById("clear-search-btn").addEventListener("click", () => {
  syncSearchInputs("");
  renderWorkspace();
});
document.getElementById("mobile-clear-search-btn").addEventListener("click", () => {
  syncSearchInputs("");
  renderWorkspace();
});
document.getElementById("mobile-search-toggle-btn").addEventListener("click", () => {
  const bar = document.getElementById("mobile-search-bar");
  const isHidden = bar.classList.toggle("hidden");
  if (!isHidden) {
    if (activeTab === "profile") setWorkspaceTab("notes");
    document.getElementById("mobile-search-input").focus();
  }
});

window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && session) {
    e.preventDefault();
    const desk = document.getElementById("search-input");
    if (desk && desk.offsetParent !== null) {
      desk.focus();
      desk.select();
    } else {
      const bar = document.getElementById("mobile-search-bar");
      bar.classList.remove("hidden");
      document.getElementById("mobile-search-input").focus();
    }
  }
});

// Expandable Composer & Header + New Note Action
function setComposerExpanded(expanded) {
  isComposerExpanded = Boolean(expanded);
  const composerForm = document.getElementById("composer-form");
  const collapsed = document.getElementById("composer-collapsed");
  const expandedBox = document.getElementById("composer-expanded");
  const titleInput = document.getElementById("note-title");
  if (collapsed) collapsed.classList.add("hidden");

  if (isComposerExpanded) {
    if (composerForm && activeTab === "notes") {
      composerForm.classList.remove("hidden");
      composerForm.classList.remove("lg:block");
    }
    if (expandedBox) {
      expandedBox.classList.remove("hidden");
      expandedBox.classList.remove("lg:block");
    }
    if (titleInput) titleInput.focus();
  } else {
    if (
      typeof document !== "undefined" &&
      document.activeElement &&
      composerForm &&
      composerForm.contains(document.activeElement) &&
      typeof document.activeElement.blur === "function"
    ) {
      document.activeElement.blur();
    }
    if (composerForm) {
      composerForm.classList.add("hidden");
      composerForm.classList.remove("lg:block");
    }
    if (expandedBox) {
      expandedBox.classList.add("hidden");
      expandedBox.classList.remove("lg:block");
    }
  }
  syncMobileNavState();
  if (isComposerExpanded && typeof syncAppBackHistoryGuard === "function") {
    syncAppBackHistoryGuard();
  }
}

const composerExpandText = document.getElementById("composer-expand-text");
if (composerExpandText) composerExpandText.addEventListener("click", () => setComposerExpanded(true));
const composerExpandBtn = document.getElementById("composer-expand-btn");
if (composerExpandBtn) composerExpandBtn.addEventListener("click", () => setComposerExpanded(true));
const composerCancelBtn = document.getElementById("composer-cancel-btn");
if (composerCancelBtn) {
  composerCancelBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    setComposerExpanded(false);
  });
}
const deskNewNoteFab = document.getElementById("desk-new-note-fab");
if (deskNewNoteFab) {
  deskNewNoteFab.addEventListener("click", openMobCreateMenu);
}

const composerPinBtn = document.getElementById("composer-pin-btn");
if (composerPinBtn) {
  composerPinBtn.addEventListener("click", () => {
    selectedPinned = !selectedPinned;
    syncPinToggleButton("composer-pin-btn", "composer-pin-label", selectedPinned);
  });
}

const editPinBtn = document.getElementById("edit-pin-btn");
if (editPinBtn) {
  editPinBtn.addEventListener("click", () => {
    editPinned = !editPinned;
    syncPinToggleButton("edit-pin-btn", "edit-pin-label", editPinned);
  });
}

function wireReminderPicker(prefix, getVal, setVal, getOpen, setOpen) {
  const btn = document.getElementById(prefix + "-reminder-btn");
  const input = document.getElementById(prefix + "-reminder-input");
  const clearBtn = document.getElementById(prefix + "-reminder-clear-btn");
  if (btn) {
    btn.addEventListener("click", () => {
      const nextOpen = !getOpen();
      setOpen(nextOpen);
      if (nextOpen) requestReminderNotificationPermission();
      syncReminderControls(prefix, getVal(), nextOpen);
    });
  }
  if (input) {
    const handleCustomInput = () => {
      const raw = input.value;
      const nextIso = raw ? getNoteReminderAt({ Reminder_At: raw }) : "";
      if (nextIso) requestReminderNotificationPermission();
      if (prefix === "edit") editReminderSource = nextIso ? "custom" : "none";
      setVal(nextIso);
      syncReminderControls(prefix, nextIso, getOpen());
    };
    input.addEventListener("change", handleCustomInput);
    input.addEventListener("input", handleCustomInput);
  }
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (prefix === "edit") editReminderSource = "none";
      setVal("");
      syncReminderControls(prefix, "", getOpen());
    });
  }
  document.querySelectorAll('[data-reminder-target="' + prefix + '"]').forEach((presetBtn) => {
    presetBtn.addEventListener("click", () => {
      const nextIso = computeReminderPresetISO(presetBtn.dataset.reminderPreset);
      if (!nextIso) return;
      requestReminderNotificationPermission();
      if (prefix === "edit") editReminderSource = "preset";
      setVal(nextIso);
      syncReminderControls(prefix, nextIso, true);
    });
  });
}

wireReminderPicker(
  "composer",
  () => selectedReminderAt,
  (v) => { selectedReminderAt = v; },
  () => composerReminderOpen,
  (v) => { composerReminderOpen = v; }
);

const composerContentEl = document.getElementById("note-content");
if (composerContentEl) {
  composerContentEl.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      const formEl = document.getElementById("composer-form");
      if (formEl) formEl.requestSubmit();
    }
  });
}

document.getElementById("composer-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!session || !session.userId || !session.sessionToken) {
    notify("error", "Session Expired", "Please sign in again before saving notes.");
    return;
  }
  const titleEl = document.getElementById("note-title");
  const categoryEl = document.getElementById("note-category");
  const contentEl = document.getElementById("note-content");
  const rawTitle = capitalizeFirstLetterValue((titleEl && titleEl.value ? titleEl.value : "").trim());
  const category = (categoryEl && categoryEl.value ? categoryEl.value : "").trim();
  const content = capitalizeFirstLetterValue((contentEl && contentEl.value ? contentEl.value : "").trim());
  const colorOnCreate = selectedColor;
  const pinOnCreate = Boolean(selectedPinned);
  const reminderOnCreate = getNoteReminderAt({ Reminder_At: selectedReminderAt });
  if (!rawTitle && !content) {
    notify("error", "Empty Note", "Enter a note title or write some content before saving.");
    return;
  }

  const istNow = formatIST(new Date());
  const tempId = "TEMP_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  const optimisticNote = {
    Note_ID: tempId,
    User_ID: session.userId,
    Date_Time: istNow,
    Updated_At: istNow,
    Title: rawTitle,
    Category: category,
    Content: content,
    Color: colorOnCreate,
    Status: "Active",
    Trashed_At: "N/A",
    Sort_Order: 0,
    Pinned: pinOnCreate,
    Reminder_At: reminderOnCreate
  };

  mutationEpoch++;
  if (pinOnCreate) {
    setPinOverride(tempId, true);
  }
  if (reminderOnCreate) {
    setReminderOverride(tempId, reminderOnCreate);
  }
  notes.forEach((n) => {
    if (n.Status === "Active") n.Sort_Order = Number(n.Sort_Order || 0) + 1;
  });
  notes.unshift(optimisticNote);
  saveCache();

  if (titleEl) titleEl.value = "";
  if (contentEl) contentEl.value = "";
  if (categoryEl) categoryEl.value = "";
  selectedColor = "white";
  selectedPinned = false;
  selectedReminderAt = "";
  composerReminderOpen = false;
  syncPinToggleButton("composer-pin-btn", "composer-pin-label", false);
  syncReminderControls("composer", "", false);
  renderColorPicker("composer-colors", selectedColor, pickComposerColor);
  applyComposerSurface();
  setComposerExpanded(false);
  renderWorkspace();
  notify(
    "success",
    "Note Saved",
    reminderOnCreate
      ? "Saved with reminder for " + formatReminderLabelText(reminderOnCreate).replace(/^Due · /, "") + "."
      : (pinOnCreate ? "Saved and pinned to top." : "Saved successfully.")
  );

  if (navigator.onLine !== false) {
    syncCreateNoteToServer(tempId, {
      title: rawTitle,
      category,
      content,
      color: colorOnCreate,
      pinned: pinOnCreate,
      reminderAt: reminderOnCreate
    });
  }
});

// Full-Page Keep-Style Note View & Editor
let notePagePushedHistory = false;
function closeEditModal(options) {
  const opts = options && typeof options === "object" ? options : {};
  const notePage = document.getElementById("edit-modal");
  if (!notePage || notePage.classList.contains("hidden")) return;
  closeAllEditSheets();
  hideFormatStrip();
  closeFindBar();
  if (!opts.skipAutoSave && !editModalIsCollab && editModalMode === "edit") {
    const currentSnap = getEditNoteSnapshotKey();
    if (editInitialSnapshot && currentSnap !== editInitialSnapshot) {
      persistCurrentEditNote({ silentClose: true });
    }
  }
  const closingId = (document.getElementById("edit-id") && document.getElementById("edit-id").value) || "";
  if (pendingNewFabNoteId && closingId === pendingNewFabNoteId) {
    pendingNewFabNoteId = "";
  }
  notePage.classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
  notePagePushedHistory = false;
}
document.getElementById("edit-cancel-btn").addEventListener("click", () => closeEditModal({ skipAutoSave: true }));
document.getElementById("edit-close-x").addEventListener("click", () => closeEditModal());
const editViewCloseBtn = document.getElementById("edit-view-close-btn");
if (editViewCloseBtn) editViewCloseBtn.addEventListener("click", () => closeEditModal());
const editModeBtn = document.getElementById("edit-mode-btn");
if (editModeBtn) {
  editModeBtn.addEventListener("click", () => {
    setEditModalMode(editModalMode === "view" ? "edit" : "view");
  });
}

function appendInlineRunsToElement(parentEl, runs) {
  const list = Array.isArray(runs) ? runs : [];
  list.forEach((run) => {
    if (!run || !run.text) return;
    let node = document.createTextNode(run.text);
    if (run.italic) {
      const em = document.createElement("em");
      em.appendChild(node);
      node = em;
    }
    if (run.bold) {
      const strong = document.createElement("strong");
      strong.appendChild(node);
      node = strong;
    }
    parentEl.appendChild(node);
  });
}

function renderFormattedContent(container, rawText) {
  if (!container) return;
  while (container.firstChild) container.removeChild(container.firstChild);
  const str = rawText === null || rawText === undefined ? "" : String(rawText);
  if (!str) return;

  const lines =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.parseFormattedLines === "function"
      ? window.SheetKeepUtils.parseFormattedLines(str)
      : str.replace(/\r\n?/g, "\n").split("\n").map((line) => ({
          type: "line",
          runs: [{ text: line, bold: false, italic: false }]
        }));

  let activeList = null;
  lines.forEach((lineObj) => {
    if (lineObj.type === "checkbox") {
      activeList = null;
      const row = document.createElement("div");
      row.className = "note-checkbox-row text-[inherit] my-0.5";
      const box = document.createElement("span");
      box.className = "note-checkbox-box pointer-events-none " + (lineObj.checked ? "is-checked" : "");
      if (lineObj.checked) {
        box.innerHTML = '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>';
      }
      const label = document.createElement("span");
      if (lineObj.checked) label.className = "line-through opacity-60";
      appendInlineRunsToElement(label, lineObj.runs);
      row.appendChild(box);
      row.appendChild(label);
      container.appendChild(row);
    } else if (lineObj.type === "bullet") {
      if (!activeList) {
        activeList = document.createElement("ul");
        container.appendChild(activeList);
      }
      const li = document.createElement("li");
      if (lineObj.runs && lineObj.runs.length > 0) {
        appendInlineRunsToElement(li, lineObj.runs);
      } else {
        li.appendChild(document.createElement("br"));
      }
      activeList.appendChild(li);
    } else {
      activeList = null;
      const div = document.createElement("div");
      if (lineObj.runs && lineObj.runs.length > 0) {
        appendInlineRunsToElement(div, lineObj.runs);
      } else {
        div.appendChild(document.createElement("br"));
      }
      container.appendChild(div);
    }
  });
}

function wrapInlineToken(text, bold, italic) {
  if (!text) return "";
  if (!bold && !italic) return text;
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  if (!match || !match[2]) return text;
  const marker = bold && italic ? "***" : bold ? "**" : "*";
  return match[1] + marker + match[2] + marker + match[3];
}

function serializeInlineTokens(tokens) {
  const merged = [];
  tokens.forEach((tok) => {
    const clean = (tok.text || "").replace(/\u200B/g, "");
    if (!clean) return;
    const prev = merged.length > 0 ? merged[merged.length - 1] : null;
    if (prev && prev.bold === tok.bold && prev.italic === tok.italic) {
      prev.text += clean;
    } else {
      merged.push({ text: clean, bold: Boolean(tok.bold), italic: Boolean(tok.italic) });
    }
  });
  return merged.map((tok) => wrapInlineToken(tok.text, tok.bold, tok.italic)).join("");
}

function serializeEditorToMarkdown(root) {
  if (!root) return "";
  const lines = [];
  let pendingTokens = [];
  let pendingHadContent = false;

  function flushPending(forceLine) {
    if (pendingHadContent || forceLine) {
      lines.push(serializeInlineTokens(pendingTokens));
    }
    pendingTokens = [];
    pendingHadContent = false;
  }

  function collectInline(node, bold, italic, targetTokens) {
    if (!node) return;
    if (node.nodeType === 3) {
      const txt = node.nodeValue || "";
      if (txt) {
        targetTokens.push({ text: txt, bold, italic });
      }
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toUpperCase();
    if (tag === "BR") {
      targetTokens.push({ text: "\n", bold: false, italic: false });
      return;
    }
    const nextBold = bold || tag === "STRONG" || tag === "B";
    const nextItalic = italic || tag === "EM" || tag === "I";
    node.childNodes.forEach((child) => collectInline(child, nextBold, nextItalic, targetTokens));
  }

  function walkBlockChildren(parent) {
    parent.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        const txt = child.nodeValue || "";
        if (txt.replace(/\u200B/g, "")) {
          pendingTokens.push({ text: txt, bold: false, italic: false });
          pendingHadContent = true;
        }
        return;
      }
      if (child.nodeType !== 1) return;
      const tag = child.tagName.toUpperCase();

      if (tag === "UL" || tag === "OL") {
        flushPending(false);
        Array.from(child.children).forEach((li) => {
          if (li.tagName.toUpperCase() === "LI") {
            const liInline = [];
            const nestedLists = [];
            li.childNodes.forEach((liChild) => {
              if (liChild.nodeType === 1 && (liChild.tagName.toUpperCase() === "UL" || liChild.tagName.toUpperCase() === "OL")) {
                nestedLists.push(liChild);
              } else {
                collectInline(liChild, false, false, liInline);
              }
            });
            const liText = serializeInlineTokens(liInline).replace(/\n+$/g, "");
            if (liText.includes("\n")) {
              const parts = liText.split("\n");
              parts.forEach((part, idx) => {
                lines.push(idx === 0 ? "- " + part : part);
              });
            } else {
              lines.push("- " + liText);
            }
            nestedLists.forEach((nested) => {
              Array.from(nested.children).forEach((subLi) => {
                if (subLi.tagName.toUpperCase() === "LI") {
                  const subInline = [];
                  collectInline(subLi, false, false, subInline);
                  lines.push("- " + serializeInlineTokens(subInline).replace(/\n+$/g, ""));
                }
              });
            });
          }
        });
        return;
      }

      if (tag === "DIV" || tag === "P") {
        flushPending(false);
        const blockTokens = [];
        let hasNestedBlock = false;
        child.childNodes.forEach((bChild) => {
          if (
            bChild.nodeType === 1 &&
            ["UL", "OL", "DIV", "P"].includes(bChild.tagName.toUpperCase())
          ) {
            hasNestedBlock = true;
          }
        });
        if (hasNestedBlock) {
          walkBlockChildren(child);
          flushPending(false);
        } else {
          collectInline(child, false, false, blockTokens);
          const blockText = serializeInlineTokens(blockTokens);
          const normalized = blockText === "\n" ? "" : blockText.replace(/\n$/, "");
          if (normalized.includes("\n")) {
            normalized.split("\n").forEach((part) => lines.push(part));
          } else {
            lines.push(normalized);
          }
        }
        return;
      }

      if (tag === "BR") {
        flushPending(true);
        return;
      }

      const inlineTokens = [];
      collectInline(child, false, false, inlineTokens);
      if (inlineTokens.length > 0) {
        inlineTokens.forEach((tok) => pendingTokens.push(tok));
        pendingHadContent = true;
      }
    });
  }

  walkBlockChildren(root);
  flushPending(false);

  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.join("\n");
}

function syncEditorEmptyState() {
  const editor = document.getElementById("edit-content-editor");
  if (!editor) return;
  const hasList = Boolean(editor.querySelector("li"));
  const text = (editor.textContent || "").replace(/\u200B/g, "").trim();
  editor.dataset.empty = !hasList && text.length === 0 ? "true" : "false";
}

function syncEditorToHiddenInput() {
  const editor = document.getElementById("edit-content-editor");
  const hidden = document.getElementById("edit-content");
  if (!editor || !hidden) return;
  const markdown = serializeEditorToMarkdown(editor);
  hidden.value = markdown;
  syncEditorEmptyState();
}

function hydrateEditorFromMarkdown(rawText) {
  const editor = document.getElementById("edit-content-editor");
  if (!editor) return;
  renderFormattedContent(editor, rawText || "");
  syncEditorEmptyState();
}

let savedEditEditorRange = null;

function isSelectionInsideEditEditor() {
  const editor = document.getElementById("edit-content-editor");
  if (!editor) return false;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  const node = sel.anchorNode;
  return Boolean(node && (node === editor || editor.contains(node)));
}

const EDIT_FONT_SIZE_STEPS = [12, 13, 14, 15, 16, 18, 20, 22, 24, 28];
const DEFAULT_EDIT_FONT_SIZE = 15;

function normalizeEditFontSize(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return DEFAULT_EDIT_FONT_SIZE;
  const clamped = Math.max(EDIT_FONT_SIZE_STEPS[0], Math.min(EDIT_FONT_SIZE_STEPS[EDIT_FONT_SIZE_STEPS.length - 1], Math.round(num)));
  // Snap to closest configured step
  let closest = EDIT_FONT_SIZE_STEPS[0];
  let bestDiff = Math.abs(clamped - closest);
  for (let i = 1; i < EDIT_FONT_SIZE_STEPS.length; i++) {
    const d = Math.abs(clamped - EDIT_FONT_SIZE_STEPS[i]);
    if (d < bestDiff) {
      bestDiff = d;
      closest = EDIT_FONT_SIZE_STEPS[i];
    }
  }
  return closest;
}

function getCurrentEditHistorySnapshot() {
  const editor = document.getElementById("edit-content-editor");
  return {
    html: editor ? editor.innerHTML : "",
    fontSize: editFontSize
  };
}

function syncEditHistoryButtons() {
  const undoBtn = document.getElementById("edit-fmt-undo-btn");
  const redoBtn = document.getElementById("edit-fmt-redo-btn");
  if (undoBtn) undoBtn.disabled = editHistoryIndex <= 0;
  if (redoBtn) redoBtn.disabled = editHistoryIndex < 0 || editHistoryIndex >= editHistory.length - 1;
}

function resetEditHistory() {
  if (editHistoryInputTimer) {
    window.clearTimeout(editHistoryInputTimer);
    editHistoryInputTimer = null;
  }
  editHistory = [getCurrentEditHistorySnapshot()];
  editHistoryIndex = 0;
  syncEditHistoryButtons();
}

function pushEditHistorySnapshot() {
  if (editHistoryApplying) return;
  const snap = getCurrentEditHistorySnapshot();
  const current = editHistory[editHistoryIndex];
  if (current && current.html === snap.html && current.fontSize === snap.fontSize) {
    return;
  }
  if (editHistoryIndex < editHistory.length - 1) {
    editHistory = editHistory.slice(0, editHistoryIndex + 1);
  }
  editHistory.push(snap);
  if (editHistory.length > 60) {
    editHistory.shift();
  }
  editHistoryIndex = editHistory.length - 1;
  syncEditHistoryButtons();
}

function schedulePushEditHistorySnapshot() {
  if (editHistoryApplying) return;
  if (editHistoryInputTimer) window.clearTimeout(editHistoryInputTimer);
  editHistoryInputTimer = window.setTimeout(() => {
    editHistoryInputTimer = null;
    pushEditHistorySnapshot();
  }, 180);
}

function applyEditFontSize(size, options) {
  const next = normalizeEditFontSize(size);
  editFontSize = next;
  const editor = document.getElementById("edit-content-editor");
  if (editor) {
    editor.style.fontSize = next + "px";
  }
  const checklistPanel = document.getElementById("edit-checklist-panel");
  if (checklistPanel) {
    checklistPanel.style.fontSize = next + "px";
  }
  const sizeLabel = document.getElementById("edit-fmt-font-size-label");
  if (sizeLabel) {
    sizeLabel.textContent = String(next);
  }
  const decBtn = document.getElementById("edit-fmt-font-dec-btn");
  const incBtn = document.getElementById("edit-fmt-font-inc-btn");
  if (decBtn) decBtn.disabled = next <= EDIT_FONT_SIZE_STEPS[0];
  if (incBtn) incBtn.disabled = next >= EDIT_FONT_SIZE_STEPS[EDIT_FONT_SIZE_STEPS.length - 1];

  if (!(options && options.skipHistory)) {
    const noteId = document.getElementById("edit-id") && document.getElementById("edit-id").value;
    if (noteId) {
      setNoteMeta(noteId, { fontSize: next });
    }
    pushEditHistorySnapshot();
  }
}

function stepEditFontSize(direction) {
  if (editModalMode !== "edit") return;
  const idx = EDIT_FONT_SIZE_STEPS.indexOf(normalizeEditFontSize(editFontSize));
  const nextIdx = direction === "decrease"
    ? Math.max(0, idx - 1)
    : Math.min(EDIT_FONT_SIZE_STEPS.length - 1, idx + 1);
  if (nextIdx === idx) return;
  applyEditFontSize(EDIT_FONT_SIZE_STEPS[nextIdx]);
}

function performEditUndo() {
  if (editModalMode !== "edit") return;
  if (editHistoryInputTimer) {
    window.clearTimeout(editHistoryInputTimer);
    editHistoryInputTimer = null;
    pushEditHistorySnapshot();
  }
  if (editHistoryIndex <= 0) return;
  editHistoryApplying = true;
  editHistoryIndex--;
  const snap = editHistory[editHistoryIndex];
  const editor = document.getElementById("edit-content-editor");
  if (editor && snap) {
    editor.innerHTML = snap.html;
    syncEditorToHiddenInput();
    applyEditFontSize(snap.fontSize, { skipHistory: true });
    const noteId = document.getElementById("edit-id") && document.getElementById("edit-id").value;
    if (noteId) setNoteMeta(noteId, { fontSize: editFontSize });
  }
  editHistoryApplying = false;
  syncEditHistoryButtons();
  syncEditFormatToolbarState();
}

function performEditRedo() {
  if (editModalMode !== "edit") return;
  if (editHistoryInputTimer) {
    window.clearTimeout(editHistoryInputTimer);
    editHistoryInputTimer = null;
  }
  if (editHistoryIndex < 0 || editHistoryIndex >= editHistory.length - 1) return;
  editHistoryApplying = true;
  editHistoryIndex++;
  const snap = editHistory[editHistoryIndex];
  const editor = document.getElementById("edit-content-editor");
  if (editor && snap) {
    editor.innerHTML = snap.html;
    syncEditorToHiddenInput();
    applyEditFontSize(snap.fontSize, { skipHistory: true });
    const noteId = document.getElementById("edit-id") && document.getElementById("edit-id").value;
    if (noteId) setNoteMeta(noteId, { fontSize: editFontSize });
  }
  editHistoryApplying = false;
  syncEditHistoryButtons();
  syncEditFormatToolbarState();
}

function syncEditFormatToolbarState() {
  const toolbar = document.getElementById("edit-format-toolbar");
  if (!toolbar) return;
  const inEditor = isSelectionInsideEditEditor();
  const checks = [
    ["edit-fmt-bold-btn", "bold"],
    ["edit-fmt-italic-btn", "italic"],
    ["edit-fmt-bullet-btn", "insertUnorderedList"]
  ];
  checks.forEach(([id, cmd]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    let active = false;
    if (inEditor && editModalMode === "edit") {
      try {
        active = Boolean(document.queryCommandState(cmd));
      } catch (_) {
        active = false;
      }
    }
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  syncEditHistoryButtons();
}

function applyEditTextFormat(format) {
  if (format === "undo") {
    performEditUndo();
    return;
  }
  if (format === "redo") {
    performEditRedo();
    return;
  }
  const editor = document.getElementById("edit-content-editor");
  const hidden = document.getElementById("edit-content");
  if (!editor || editModalMode !== "edit") return;

  editor.focus();
  if (!isSelectionInsideEditEditor() && savedEditEditorRange) {
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(savedEditEditorRange);
    }
  } else if (!isSelectionInsideEditEditor()) {
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }

  const cmdMap = {
    bold: "bold",
    italic: "italic",
    bullet: "insertUnorderedList"
  };
  const cmd = cmdMap[format];
  if (!cmd) return;

  try {
    document.execCommand("styleWithCSS", false, false);
  } catch (_) {}

  document.execCommand(cmd, false, null);

  syncEditorToHiddenInput();
  pushEditHistorySnapshot();
  syncEditFormatToolbarState();
  if (hidden) {
    hidden.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function findFirstLetterIndexForAutoCap(text) {
  const s = String(text || "");
  if (!s) return -1;
  const prefixMatch = s.match(/^\s*(?:(?:[•\-*]\s+|\[\s?[xX]?\s?\]\s+))?/);
  const idx = prefixMatch ? prefixMatch[0].length : 0;
  return idx < s.length ? idx : -1;
}

function capitalizeFirstLetterValue(text) {
  const s = String(text || "");
  const idx = findFirstLetterIndexForAutoCap(s);
  if (idx < 0) return s;
  const ch = s[idx];
  const upper = ch.toUpperCase();
  if (upper === ch) return s;
  return s.slice(0, idx) + upper + s.slice(idx + 1);
}

function autoCapitalizeInputElement(el) {
  if (!el || typeof el.value !== "string") return false;
  const val = el.value;
  const idx = findFirstLetterIndexForAutoCap(val);
  if (idx < 0) return false;
  const ch = val[idx];
  const upper = ch.toUpperCase();
  if (upper === ch) return false;

  const selStart = typeof el.selectionStart === "number" ? el.selectionStart : null;
  const selEnd = typeof el.selectionEnd === "number" ? el.selectionEnd : null;
  const delta = upper.length - ch.length;

  el.value = val.slice(0, idx) + upper + val.slice(idx + 1);

  if (selStart !== null && selEnd !== null && typeof el.setSelectionRange === "function") {
    try {
      const nextStart = selStart > idx ? selStart + delta : selStart;
      const nextEnd = selEnd > idx ? selEnd + delta : selEnd;
      el.setSelectionRange(nextStart, nextEnd);
    } catch (err) {}
  }
  return true;
}

function autoCapitalizeContentEditable(editor) {
  if (!editor || typeof document === "undefined" || typeof document.createTreeWalker !== "function") {
    return false;
  }
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  let targetNode = null;
  let targetIdx = -1;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node && typeof node.nodeValue === "string" ? node.nodeValue : "";
    if (!text) continue;
    const idx = findFirstLetterIndexForAutoCap(text);
    if (idx < 0) continue;
    targetNode = node;
    targetIdx = idx;
    break;
  }
  if (!targetNode || targetIdx < 0) return false;
  const rawText = targetNode.nodeValue || "";
  const ch = rawText[targetIdx];
  if (!ch) return false;
  const upper = ch.toUpperCase();
  if (upper === ch) return false;

  const sel = typeof window !== "undefined" && window.getSelection ? window.getSelection() : null;
  let savedRange = null;
  if (sel && sel.rangeCount > 0) {
    const r = sel.getRangeAt(0);
    if (editor.contains(r.startContainer) && editor.contains(r.endContainer)) {
      savedRange = {
        startContainer: r.startContainer,
        startOffset: r.startOffset,
        endContainer: r.endContainer,
        endOffset: r.endOffset
      };
    }
  }

  const delta = upper.length - ch.length;
  targetNode.replaceData(targetIdx, 1, upper);

  if (savedRange && sel) {
    try {
      const restored = document.createRange();
      const sOff = savedRange.startContainer === targetNode && savedRange.startOffset > targetIdx
        ? savedRange.startOffset + delta
        : savedRange.startOffset;
      const eOff = savedRange.endContainer === targetNode && savedRange.endOffset > targetIdx
        ? savedRange.endOffset + delta
        : savedRange.endOffset;
      restored.setStart(savedRange.startContainer, Math.max(0, Math.min(sOff, (savedRange.startContainer.length ?? sOff))));
      restored.setEnd(savedRange.endContainer, Math.max(0, Math.min(eOff, (savedRange.endContainer.length ?? eOff))));
      sel.removeAllRanges();
      sel.addRange(restored);
    } catch (err) {}
  }
  return true;
}

["note-title", "note-content", "edit-title", "shared-edit-title", "shared-edit-content"].forEach((id) => {
  const field = document.getElementById(id);
  if (!field || field.dataset.autoCapBound === "1") return;
  field.dataset.autoCapBound = "1";
  field.addEventListener("input", (e) => {
    if (e && e.isComposing) return;
    autoCapitalizeInputElement(field);
  });
  field.addEventListener("compositionend", () => {
    autoCapitalizeInputElement(field);
  });
});

const editContentEditor = document.getElementById("edit-content-editor");
if (editContentEditor) {
  const editContentLabel = document.getElementById("edit-content-label");
  if (editContentLabel) {
    editContentLabel.addEventListener("click", (e) => {
      e.preventDefault();
      if (editModalMode === "edit") editContentEditor.focus();
    });
  }
  editContentEditor.addEventListener("input", (e) => {
    if (!e || !e.isComposing) {
      autoCapitalizeContentEditable(editContentEditor);
    }
    syncEditorToHiddenInput();
    schedulePushEditHistorySnapshot();
    syncEditFormatToolbarState();
  });
  editContentEditor.addEventListener("compositionend", () => {
    autoCapitalizeContentEditable(editContentEditor);
    syncEditorToHiddenInput();
  });
  editContentEditor.addEventListener("keyup", syncEditFormatToolbarState);
  editContentEditor.addEventListener("mouseup", () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && isSelectionInsideEditEditor()) {
      savedEditEditorRange = sel.getRangeAt(0).cloneRange();
    }
    syncEditFormatToolbarState();
  });
  editContentEditor.addEventListener("focus", syncEditFormatToolbarState);
  editContentEditor.addEventListener("blur", () => {
    syncEditorToHiddenInput();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && isSelectionInsideEditEditor()) {
      savedEditEditorRange = sel.getRangeAt(0).cloneRange();
    }
  });
  editContentEditor.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = (e.key || "").toLowerCase();
      if (k === "b") {
        e.preventDefault();
        applyEditTextFormat("bold");
      } else if (k === "i") {
        e.preventDefault();
        applyEditTextFormat("italic");
      } else if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        performEditUndo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        performEditRedo();
      }
    }
  });
  editContentEditor.addEventListener("paste", (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData("text/plain") || "";
    document.execCommand("insertText", false, text);
    autoCapitalizeContentEditable(editContentEditor);
    syncEditorToHiddenInput();
    pushEditHistorySnapshot();
  });
}

document.addEventListener("selectionchange", () => {
  if (editModalMode !== "edit") return;
  const modal = document.getElementById("edit-modal");
  if (!modal || modal.classList.contains("hidden")) return;
  if (isSelectionInsideEditEditor()) {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedEditEditorRange = sel.getRangeAt(0).cloneRange();
    }
    syncEditFormatToolbarState();
  }
});

const editFormatToolbar = document.getElementById("edit-format-toolbar");
if (editFormatToolbar) {
  editFormatToolbar.querySelectorAll("[data-format]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
    });
    btn.addEventListener("click", () => {
      applyEditTextFormat(btn.dataset.format);
    });
  });
  editFormatToolbar.querySelectorAll("[data-font-size]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
    });
    btn.addEventListener("click", () => {
      stepEditFontSize(btn.dataset.fontSize);
    });
  });
}

// =========================================================================
// KEEP-STYLE BOTTOM SHEETS, CHECKLISTS, DRAWING, AUDIO & GOOGLE DRIVE
// =========================================================================

function closeAllEditSheets() {
  editActiveSheet = "";
  const backdrop = document.getElementById("edit-sheet-backdrop");
  if (backdrop) backdrop.classList.add("hidden");
  ["edit-add-sheet", "edit-palette-sheet", "edit-more-sheet"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  });
  ["edit-add-menu-btn", "edit-palette-btn", "edit-more-menu-btn"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute("aria-expanded", "false");
  });
}

function openEditSheet(name) {
  if (editActiveSheet === name) {
    closeAllEditSheets();
    return;
  }
  closeAllEditSheets();
  hideFormatStrip();
  const map = {
    add: ["edit-add-sheet", "edit-add-menu-btn"],
    palette: ["edit-palette-sheet", "edit-palette-btn"],
    more: ["edit-more-sheet", "edit-more-menu-btn"]
  };
  const pair = map[name];
  if (!pair) return;
  const sheet = document.getElementById(pair[0]);
  const trigger = document.getElementById(pair[1]);
  const backdrop = document.getElementById("edit-sheet-backdrop");
  if (backdrop) backdrop.classList.remove("hidden");
  if (sheet) sheet.classList.remove("hidden");
  if (trigger) trigger.setAttribute("aria-expanded", "true");
  editActiveSheet = name;
  if (name === "palette") renderKeepPaletteControls();
  if (name === "add") {
    const cbLabel = document.getElementById("sheet-checkboxes-label");
    if (cbLabel) cbLabel.textContent = editChecklistMode ? "Hide checkboxes" : "Checkboxes";
  }
}

function toggleFormatStrip() {
  const strip = document.getElementById("edit-format-toolbar");
  const btn = document.getElementById("edit-format-toggle-btn");
  if (!strip) return;
  closeAllEditSheets();
  const isHidden = strip.classList.contains("hidden");
  strip.classList.toggle("hidden", !isHidden);
  strip.classList.toggle("flex", isHidden);
  if (btn) btn.setAttribute("aria-pressed", String(isHidden));
  if (isHidden) syncEditFormatToolbarState();
}

function hideFormatStrip() {
  const strip = document.getElementById("edit-format-toolbar");
  const btn = document.getElementById("edit-format-toggle-btn");
  if (strip) {
    strip.classList.add("hidden");
    strip.classList.remove("flex");
  }
  if (btn) btn.setAttribute("aria-pressed", "false");
}

function renderCustomGradientControls(themes) {
  const panel = document.getElementById("keep-custom-gradient-panel");
  if (!panel || !themes) return;
  const presetsWrap = document.getElementById("keep-custom-gradient-presets");
  const color1Input = document.getElementById("keep-grad-color1");
  const color2Input = document.getElementById("keep-grad-color2");
  const angleBtn = document.getElementById("keep-grad-angle-btn");
  const readout = document.getElementById("keep-grad-readout");

  const parsedCurrent =
    typeof themes.parseCustomGradientKey === "function"
      ? themes.parseCustomGradientKey(editBackground)
      : null;
  const isCustomActive = Boolean(parsedCurrent);
  panel.classList.toggle("hidden", !(customGradientPanelOpen && isCustomActive));
  if (!(customGradientPanelOpen && isCustomActive)) return;

  const activeGrad = parsedCurrent || themes.parseCustomGradientKey(lastCustomGradientKey) || {
    key: "grad:#6366f1:#ec4899:135",
    color1: "#6366f1",
    color2: "#ec4899",
    angle: 135
  };

  if (color1Input && color1Input.value.toLowerCase() !== activeGrad.color1) {
    color1Input.value = activeGrad.color1;
  }
  if (color2Input && color2Input.value.toLowerCase() !== activeGrad.color2) {
    color2Input.value = activeGrad.color2;
  }
  if (angleBtn) {
    angleBtn.textContent = activeGrad.angle + "°";
  }
  if (readout) {
    readout.textContent =
      activeGrad.color1.toUpperCase() + " → " + activeGrad.color2.toUpperCase() + " · " + activeGrad.angle + "°";
  }

  if (presetsWrap && Array.isArray(themes.CUSTOM_GRADIENTS)) {
    presetsWrap.textContent = "";
    themes.CUSTOM_GRADIENTS.forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const match =
        activeGrad.color1 === preset.color1 &&
        activeGrad.color2 === preset.color2;
      btn.className = "keep-grad-preset-btn " + (match ? "is-active" : "");
      btn.title = preset.label;
      btn.setAttribute("aria-label", "Gradient " + preset.label);
      btn.setAttribute("aria-pressed", String(match));
      btn.style.backgroundImage =
        "linear-gradient(" + (preset.angle || 135) + "deg, " + preset.color1 + ", " + preset.color2 + ")";
      btn.addEventListener("click", () => {
        const nextKey = "grad:" + preset.color1 + ":" + preset.color2 + ":" + (activeGrad.angle || 135);
        lastCustomGradientKey = nextKey;
        editBackground = nextKey;
        customGradientPanelOpen = true;
        applyEditSurface();
        syncNoteBackgroundToCacheAndServer(editBackground);
        renderKeepPaletteControls();
      });
      presetsWrap.appendChild(btn);
    });
  }
}

function renderKeepPaletteControls() {
  const themes = window.SheetKeepThemes;
  if (!themes) return;
  const colorRow = document.getElementById("keep-color-row");
  const bgRow = document.getElementById("keep-bg-row");
  const activeBgLabel = document.getElementById("keep-bg-active-label");
  const parsedCustom =
    typeof themes.parseCustomGradientKey === "function"
      ? themes.parseCustomGradientKey(editBackground)
      : null;
  const activeBgTheme = themes.getBackgroundTheme(editBackground);
  const light =
    editBackground !== "none"
      ? (activeBgTheme && activeBgTheme.isLightSurface !== false)
      : isLightMode();

  if (activeBgLabel) {
    activeBgLabel.textContent = parsedCustom
      ? "Custom Gradient"
      : activeBgTheme && activeBgTheme.key !== "none"
        ? activeBgTheme.label
        : "Default";
  }

  if (colorRow) {
    colorRow.textContent = "";
    const resolvedSheetColor =
      typeof themes.getSheetColor === "function" ? themes.getSheetColor(editColor) : null;
    const activeColorKey = (resolvedSheetColor && resolvedSheetColor.key) || editColor;
    themes.SHEET_COLORS.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = activeColorKey === c.key;
      btn.className = "keep-swatch-btn shrink-0 " + (active ? "is-active" : "");
      btn.dataset.colorKey = c.key;
      btn.title = c.label;
      btn.setAttribute("aria-label", "Color " + c.label);
      btn.setAttribute("aria-pressed", String(active));
      btn.style.backgroundColor = light ? c.swatchLight : c.swatchDark;
      btn.style.border = c.isNone
        ? (light ? "1.5px solid rgba(15,23,42,0.20)" : "1.5px solid rgba(255,255,255,0.24)")
        : "1.5px solid rgba(255,255,255,0.26)";
      if (c.isNone) {
        btn.innerHTML =
          '<svg class="h-5 w-5" style="color:' + (light ? "#1f2937" : "#e2e8f0") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/><line x1="4" y1="4" x2="20" y2="20"/></svg>';
      }
      if (active) {
        const badge = document.createElement("span");
        badge.className = "keep-check-badge";
        badge.innerHTML = '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>';
        btn.appendChild(badge);
      }
      btn.addEventListener("click", () => {
        editColor = c.key;
        applyEditSurface();
        renderKeepPaletteControls();
      });
      colorRow.appendChild(btn);
    });
  }

  if (bgRow) {
    bgRow.textContent = "";
    themes.BACKGROUNDS.forEach((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = b.isCustomPreset ? Boolean(parsedCustom) : editBackground === b.key;
      btn.className = "keep-bg-btn " + (active ? "is-active" : "");
      btn.dataset.bgKey = b.key;
      btn.title = b.label;
      btn.setAttribute("aria-label", "Background " + b.label);
      btn.setAttribute("aria-pressed", String(active));
      btn.style.border = light ? "1.5px solid rgba(15,23,42,0.16)" : "1.5px solid rgba(255,255,255,0.22)";

      const thumb = document.createElement("span");
      thumb.className = "keep-bg-thumb";
      if (b.isNone) {
        thumb.style.backgroundColor = light ? "#ffffff" : "#1f2937";
        thumb.innerHTML =
          '<svg class="h-6 w-6 opacity-70 relative z-[1]" style="color:' + (light ? "#334155" : "#e2e8f0") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="4" y1="20" x2="20" y2="4"/></svg>';
      } else if (b.isCustomPreset && parsedCustom) {
        thumb.style.backgroundImage =
          "linear-gradient(" + parsedCustom.angle + "deg, " + parsedCustom.color1 + ", " + parsedCustom.color2 + ")";
        thumb.innerHTML =
          '<svg class="h-5 w-5 relative z-[1] drop-shadow" style="color:#ffffff" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>';
      } else {
        thumb.style.backgroundImage = 'url("' + b.thumbUrl + '")';
      }
      btn.appendChild(thumb);

      if (active) {
        const badge = document.createElement("span");
        badge.className = "keep-check-badge";
        badge.innerHTML = '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>';
        btn.appendChild(badge);
      }

      btn.addEventListener("click", () => {
        if (b.isCustomPreset) {
          if (parsedCustom) {
            customGradientPanelOpen = !customGradientPanelOpen;
          } else {
            editBackground = lastCustomGradientKey || "grad:#6366f1:#ec4899:135";
            customGradientPanelOpen = true;
            applyEditSurface();
            syncNoteBackgroundToCacheAndServer(editBackground);
          }
        } else {
          customGradientPanelOpen = false;
          editBackground = b.key;
          applyEditSurface();
          syncNoteBackgroundToCacheAndServer(editBackground);
        }
        renderKeepPaletteControls();
        window.requestAnimationFrame(() => {
          const updatedBtn = bgRow.querySelector('[data-bg-key="' + b.key + '"]');
          if (updatedBtn && typeof updatedBtn.scrollIntoView === "function") {
            updatedBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          }
        });
      });
      bgRow.appendChild(btn);
    });
  }

  renderCustomGradientControls(themes);
}

// Checkboxes mode
function setChecklistModeUI(enabled) {
  const editor = document.getElementById("edit-content-editor");
  const panel = document.getElementById("edit-checklist-panel");
  if (editor) editor.classList.toggle("hidden", enabled);
  if (panel) panel.classList.toggle("hidden", !enabled);
}

function syncChecklistToHiddenInput() {
  const hidden = document.getElementById("edit-content");
  if (!hidden) return;
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.serializeChecklistItems === "function") {
    hidden.value = window.SheetKeepUtils.serializeChecklistItems(editChecklistItems);
  } else {
    hidden.value = editChecklistItems
      .filter((it) => it && String(it.text || "").trim())
      .map((it) => "- [" + (it.checked ? "x" : " ") + "] " + String(it.text).trim())
      .join("\n");
  }
}

function renderChecklistItems() {
  const wrap = document.getElementById("edit-checklist-items");
  if (!wrap) return;
  wrap.textContent = "";
  if (editChecklistItems.length === 0) {
    editChecklistItems.push({ checked: false, text: "" });
  }
  editChecklistItems.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "flex items-center gap-2.5";

    const box = document.createElement("button");
    box.type = "button";
    box.className = "note-checkbox-box " + (item.checked ? "is-checked" : "");
    box.setAttribute("aria-label", item.checked ? "Uncheck item" : "Check item");
    box.setAttribute("aria-pressed", String(Boolean(item.checked)));
    if (item.checked) {
      box.innerHTML = '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>';
    }
    box.addEventListener("click", () => {
      editChecklistItems[idx].checked = !editChecklistItems[idx].checked;
      syncChecklistToHiddenInput();
      renderChecklistItems();
    });

    const input = document.createElement("input");
    input.type = "text";
    input.value = item.text || "";
    input.placeholder = "List item";
    input.className =
      "flex-1 min-w-0 bg-transparent border-0 p-1 text-[16px] focus:outline-none " +
      (item.checked ? "line-through opacity-55" : "");
    input.style.color = "inherit";
    input.addEventListener("input", () => {
      editChecklistItems[idx].text = input.value;
      syncChecklistToHiddenInput();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        editChecklistItems.splice(idx + 1, 0, { checked: false, text: "" });
        syncChecklistToHiddenInput();
        renderChecklistItems();
        window.setTimeout(() => {
          const inputs = wrap.querySelectorAll('input[type="text"]');
          if (inputs[idx + 1]) inputs[idx + 1].focus();
        }, 0);
      }
    });

    const del = document.createElement("button");
    del.type = "button";
    del.setAttribute("aria-label", "Remove item");
    del.className = "h-8 w-8 rounded-full flex items-center justify-center opacity-50 hover:opacity-100";
    del.innerHTML = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    del.addEventListener("click", () => {
      editChecklistItems.splice(idx, 1);
      syncChecklistToHiddenInput();
      renderChecklistItems();
    });

    row.appendChild(box);
    row.appendChild(input);
    row.appendChild(del);
    wrap.appendChild(row);
  });
}

function toggleChecklistMode() {
  if (!editChecklistMode) {
    syncEditorToHiddenInput();
    const raw = (document.getElementById("edit-content") && document.getElementById("edit-content").value) || "";
    editChecklistItems =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.extractChecklistItems === "function"
        ? window.SheetKeepUtils.extractChecklistItems(raw)
        : raw.split("\n").filter(Boolean).map((line) => ({ checked: false, text: line }));
    editChecklistMode = true;
    setChecklistModeUI(true);
    renderChecklistItems();
    syncChecklistToHiddenInput();
  } else {
    syncChecklistToHiddenInput();
    const plain = editChecklistItems
      .filter((it) => it && String(it.text || "").trim())
      .map((it) => String(it.text).trim())
      .join("\n");
    editChecklistMode = false;
    setChecklistModeUI(false);
    document.getElementById("edit-content").value = plain;
    hydrateEditorFromMarkdown(plain);
  }
}

// Server-Backed Image Uploads (FormData -> /api/upload)
let pendingDeleteAttachment = null;

async function uploadImageFileToServer(fileOrBlob, kind, fileName) {
  if (!session || !session.userId || !session.sessionToken) {
    throw new Error("Please sign in again to continue.");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("You are offline. Please reconnect and try again.");
  }
  if (!window.SheetKeepDrive || typeof window.SheetKeepDrive.uploadFileToDrive !== "function") {
    throw new Error("Photo storage module is not ready yet. Please reload and try again.");
  }
  const normalizedKind = kind === "avatar" ? "avatar" : kind === "drawing" ? "drawing" : "image";
  const safeName = String(fileName || (fileOrBlob && fileOrBlob.name) || (normalizedKind === "drawing" ? "drawing.jpg" : "photo.jpg"));
  const uploaded = await window.SheetKeepDrive.uploadFileToDrive(fileOrBlob, {
    userId: session.userId,
    sessionToken: session.sessionToken,
    name: safeName,
    mimeType: (fileOrBlob && fileOrBlob.type) || "image/jpeg"
  });
  const fileId = String((uploaded && (uploaded.fileId || uploaded.driveFileId)) || "").trim();
  const safeUrl = getSafeImageSrc((uploaded && uploaded.url) || `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}`);
  if (!fileId || !safeUrl || !/^https:\/\//i.test(safeUrl)) {
    throw new Error("Something went wrong. Please try again.");
  }
  return {
    fileId,
    driveFileId: fileId,
    kind: normalizedKind,
    url: safeUrl,
    viewUrl: safeUrl,
    name: String((uploaded && uploaded.name) || safeName),
    mimeType: String((uploaded && uploaded.mimeType) || "image/jpeg"),
    sizeBytes: Number((uploaded && uploaded.size) || (fileOrBlob && fileOrBlob.size) || 0),
    avatarUrl: normalizedKind === "avatar" ? safeUrl : "",
    attachments: null
  };
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = (err) => reject(err || new Error("Could not read audio recording."));
    reader.readAsDataURL(blob);
  });
}

async function uploadAudioToBackend(blob, fileName, noteId) {
  if (!session || !session.userId || !session.sessionToken) {
    throw new Error("Please sign in again to continue.");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("You are offline. Please reconnect and try again.");
  }
  if (!blob || blob.size === 0) {
    throw new Error("Please record a valid audio clip.");
  }
  if (blob.size > 10 * 1024 * 1024) {
    throw new Error("Recording is too large. Please record a shorter clip.");
  }
  const dataUrl = await blobToDataUrl(blob);
  const rawMime = String(blob.type || "audio/webm").split(";")[0].trim().toLowerCase() || "audio/webm";
  const payload = {
    action: "upload_media",
    userId: session.userId,
    sessionToken: session.sessionToken,
    mediaData: dataUrl,
    mimeType: rawMime,
    fileName: fileName || ("voice-note-" + Date.now() + ".webm"),
    kind: "audio"
  };
  if (noteId && !String(noteId).startsWith("TEMP_")) {
    payload.noteId = String(noteId);
  }
  const res = await apiPost(payload);
  if (!res || !res.success || !res.data || (!res.data.url && !res.data.fileId)) {
    console.error("[AudioUpload] Upload rejected:", res);
    throw new Error("Something went wrong. Please try again.");
  }
  const fileId = String(res.data.fileId || res.data.driveFileId || "");
  const canonicalUrl =
    fileId && window.SheetKeepUtils && typeof window.SheetKeepUtils.buildPermanentMediaUrl === "function"
      ? window.SheetKeepUtils.buildPermanentMediaUrl(fileId, "audio")
      : String(res.data.url || "");
  const safeUrl = getSafeAudioSrc(canonicalUrl);
  if (!safeUrl || !/^https:\/\//i.test(safeUrl)) {
    console.error("[AudioUpload] Invalid returned URL:", canonicalUrl);
    throw new Error("Something went wrong. Please try again.");
  }
  return {
    fileId: fileId,
    driveFileId: fileId,
    kind: "audio",
    url: safeUrl,
    viewUrl: safeUrl,
    name: String(res.data.name || fileName || "voice-note.webm"),
    mimeType: String(res.data.mimeType || rawMime),
    sizeBytes: Number(res.data.sizeBytes || blob.size || 0),
    attachments: Array.isArray(res.data.attachments) ? res.data.attachments : null
  };
}

function setUploadStatus(visible, text) {
  const pill = document.getElementById("edit-upload-status");
  const label = document.getElementById("edit-upload-status-text");
  if (!pill) return;
  pill.classList.toggle("hidden", !visible);
  pill.classList.toggle("inline-flex", visible);
  if (label && text) label.textContent = text;
}

function syncLocalNoteAttachmentsState(noteId, nextAttachments) {
  const cleanList = Array.isArray(nextAttachments)
    ? nextAttachments.slice()
    : [];
  if (noteId) {
    setNoteMeta(noteId, { background: editBackground, attachments: cleanList });
    notes = notes.map((n) =>
      n && n.Note_ID === noteId
        ? Object.assign({}, n, { Attachments: cleanList })
        : n
    );
    saveCache();
  }
  renderEditAttachments();
  renderWorkspace();
}

function renderEditAttachments() {
  const wrap = document.getElementById("edit-attachments-wrap");
  const grid = document.getElementById("edit-attachments-grid");
  const audioList = document.getElementById("edit-audio-list");
  if (!wrap || !grid || !audioList) return;
  grid.textContent = "";
  audioList.textContent = "";

  const images = editAttachments.filter((a) => a && getAttachmentMediaKind(a) !== "audio");
  const audios = editAttachments.filter((a) => a && getAttachmentMediaKind(a) === "audio");
  wrap.classList.toggle("hidden", images.length === 0 && audios.length === 0);

  images.forEach((att) => {
    const mediaKind = getAttachmentMediaKind(att);
    const fileId = getAttachmentFileId(att);
    const card = document.createElement("div");
    card.className = "relative group rounded-2xl overflow-hidden bg-black/15 border border-black/10 min-h-[120px]";
    const img = document.createElement("img");
    img.alt = att.name || (mediaKind === "drawing" ? "Drawing attachment" : "Note attachment");
    img.referrerPolicy = "no-referrer";
    img.className = "w-full max-h-[280px] object-cover block cursor-pointer";
    const permanentSrc = getAttachmentPermanentSrc(att);
    if (permanentSrc) {
      img.src = permanentSrc;
    }
    img.addEventListener("click", () => openImageLightbox(att, img.src || permanentSrc));

    const badge = document.createElement("span");
    badge.className =
      "pointer-events-none absolute left-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs";
    badge.textContent = fileId
      ? (mediaKind === "drawing" ? "Drawing" : "Saved")
      : (att.url ? "Saved" : "Local");

    const rmBtn = document.createElement("button");
    rmBtn.type = "button";
    rmBtn.setAttribute("aria-label", "Remove " + (att.name || (mediaKind === "drawing" ? "drawing" : "image")));
    rmBtn.className = "absolute right-2 top-2 h-8 w-8 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-rose-600 transition-colors";
    rmBtn.innerHTML = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    rmBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openDeleteDriveFileModal(att);
    });

    card.appendChild(img);
    card.appendChild(badge);
    card.appendChild(rmBtn);
    grid.appendChild(card);
  });

  audios.forEach((att) => {
    const row = document.createElement("div");
    row.className = "keep-meta-chip flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5";
    const audioWrap = document.createElement("div");
    audioWrap.className = "flex-1 min-w-0 space-y-1";
    const titleEl = document.createElement("div");
    titleEl.className = "text-[11px] font-semibold truncate opacity-85";
    titleEl.textContent = att.name || "Voice Note";
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "metadata";
    audio.className = "w-full h-8 max-w-full";
    const audioSrc = getAttachmentPermanentSrc(att);
    if (audioSrc) audio.src = audioSrc;
    audioWrap.appendChild(titleEl);
    audioWrap.appendChild(audio);
    const rm = document.createElement("button");
    rm.type = "button";
    rm.setAttribute("aria-label", "Remove " + (att.name || "recording"));
    rm.className = "h-8 w-8 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 hover:text-rose-400 transition-colors shrink-0";
    rm.innerHTML = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    rm.addEventListener("click", () => {
      openDeleteDriveFileModal(att);
    });
    row.appendChild(audioWrap);
    row.appendChild(rm);
    audioList.appendChild(row);
  });
}

async function attachFilesToCurrentNote(fileList, _preferCloud, mediaKind) {
  const files = Array.from(fileList || []).filter(Boolean);
  if (files.length === 0) return;

  const targetKind = mediaKind === "drawing" ? "drawing" : "image";
  const noteId = (document.getElementById("edit-id") && document.getElementById("edit-id").value) || "";
  setUploadStatus(true, "Uploading...");
  try {
    let uploadedCount = 0;
    for (const file of files) {
      const uploaded = await uploadImageFileToServer(file, targetKind, file.name);
      const nextAtt = {
        id: "att_" + (uploaded.fileId || Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7)),
        fileId: uploaded.fileId,
        driveFileId: uploaded.fileId,
        kind: targetKind,
        url: uploaded.url,
        webViewLink: uploaded.viewUrl,
        name: uploaded.name,
        mimeType: uploaded.mimeType || "image/jpeg",
        size: uploaded.sizeBytes,
        uploadedAt: new Date().toISOString()
      };
      if (uploaded.attachments) {
        editAttachments = uploaded.attachments
          .map((a) => (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeAttachment === "function"
            ? window.SheetKeepUtils.normalizeAttachment(a) || a
            : a))
          .filter(Boolean);
      } else {
        editAttachments.push(nextAtt);
      }
      uploadedCount++;
    }
    syncLocalNoteAttachmentsState(noteId, editAttachments);
    const label = targetKind === "drawing"
      ? (uploadedCount === 1 ? "Drawing saved to this note." : "Drawings saved to this note.")
      : (uploadedCount === 1 ? "Image saved to this note." : "Images saved to this note.");
    notify("success", "Saved successfully!", uploadedCount + " " + label.replace(/^[A-Za-z]+\s/, (m) => m.toLowerCase()));
  } catch (err) {
    console.error("[NoteUpload] Failed to attach media:", err);
    notify("error", "Upload Failed", formatUploadErrorForUi(err));
  } finally {
    setUploadStatus(false);
  }
}

let lightboxZoomScale = 1;
const LIGHTBOX_ZOOM_MIN = 1;
const LIGHTBOX_ZOOM_MAX = 3;

function updateLightboxZoomUI() {
  const img = document.getElementById("lightbox-img");
  const label = document.getElementById("lightbox-zoom-label");
  const zoomInBtn = document.getElementById("lightbox-zoom-in-btn");
  const zoomOutBtn = document.getElementById("lightbox-zoom-out-btn");
  if (img) {
    img.style.transform = "scale(" + lightboxZoomScale + ")";
    img.style.transformOrigin = "center center";
    const isZoomed = lightboxZoomScale > LIGHTBOX_ZOOM_MIN + 0.05;
    img.classList.toggle("cursor-zoom-out", isZoomed);
    img.classList.toggle("cursor-zoom-in", !isZoomed);
  }
  if (label) {
    label.textContent = Math.round(lightboxZoomScale * 100) + "%";
  }
  if (zoomOutBtn) {
    zoomOutBtn.disabled = lightboxZoomScale <= LIGHTBOX_ZOOM_MIN + 0.01;
  }
  if (zoomInBtn) {
    zoomInBtn.disabled = lightboxZoomScale >= LIGHTBOX_ZOOM_MAX - 0.01;
  }
}

function setLightboxZoom(actionOrScale) {
  lightboxZoomScale =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.computeNextLightboxZoom === "function"
      ? window.SheetKeepUtils.computeNextLightboxZoom(
          lightboxZoomScale,
          actionOrScale,
          LIGHTBOX_ZOOM_MIN,
          LIGHTBOX_ZOOM_MAX
        )
      : (() => {
          let next = lightboxZoomScale;
          if (actionOrScale === "in") next += 0.5;
          else if (actionOrScale === "out") next -= 0.5;
          else if (actionOrScale === "toggle") next = lightboxZoomScale > 1.05 ? 1 : 2;
          else if (actionOrScale === "reset") next = 1;
          else if (typeof actionOrScale === "number" && Number.isFinite(actionOrScale)) next = actionOrScale;
          return Math.max(LIGHTBOX_ZOOM_MIN, Math.min(LIGHTBOX_ZOOM_MAX, Number(next.toFixed(2))));
        })();
  updateLightboxZoomUI();
}

function closeImageLightbox() {
  const modal = document.getElementById("image-lightbox-modal");
  if (modal) modal.classList.add("hidden");
  setLightboxZoom("reset");
}

function openImageLightbox(att, srcUrl) {
  const modal = document.getElementById("image-lightbox-modal");
  const img = document.getElementById("lightbox-img");
  const cap = document.getElementById("lightbox-caption");
  if (!modal || !img) return;
  const resolvedSrc = getSafeImageSrc(srcUrl || getAttachmentPermanentSrc(att) || "");
  if (!resolvedSrc) return;
  const isProfileAvatar = Boolean(att && att.isProfileAvatar);
  img.referrerPolicy = "no-referrer";
  img.src = resolvedSrc;
  img.alt = (att && att.name) || (isProfileAvatar ? "Profile photo" : "Note attachment preview");
  img.className = isProfileAvatar
    ? "w-[260px] h-[260px] sm:w-[340px] sm:h-[340px] rounded-full object-cover ring-2 ring-white/20 shadow-2xl transition-transform duration-200 ease-out cursor-zoom-in select-none"
    : "max-h-full max-w-full rounded-xl object-contain transition-transform duration-200 ease-out cursor-zoom-in select-none";
  if (cap) cap.textContent = (att && att.name) || (isProfileAvatar ? "Profile photo" : "Attachment");
  setLightboxZoom("reset");
  modal.classList.remove("hidden");
}

function openDeleteDriveFileModal(att) {
  pendingDeleteAttachment = att;
  const modal = document.getElementById("delete-drive-file-modal");
  const title = document.getElementById("delete-drive-file-title");
  const desc = document.getElementById("delete-drive-file-desc");
  const confirmBtn = document.getElementById("delete-drive-forever-btn");
  if (!modal) return;
  const fileId = getAttachmentFileId(att);
  const kind = getAttachmentMediaKind(att);
  const noun = kind === "audio" ? "recording" : kind === "drawing" ? "drawing" : "image";
  if (title) title.textContent = 'Delete "' + (att.name || noun) + '"?';
  if (desc) {
    desc.textContent = fileId
      ? "This will remove this " + noun + " from the note and permanently delete it."
      : "Remove this " + noun + " from the note?";
  }
  if (confirmBtn) {
    confirmBtn.textContent = fileId ? "Delete" : "Remove";
    confirmBtn.classList.remove("hidden");
  }
  modal.classList.remove("hidden");
}

function closeReminderDropdownMenus() {
  editReminderOpenMenu = "";
  ["date", "time", "repeat"].forEach((key) => {
    const menu = document.getElementById("edit-rem-" + key + "-menu");
    const trigger = document.getElementById("edit-rem-" + key + "-trigger");
    if (menu) menu.classList.add("hidden");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  });
}

function setReminderModalView(view) {
  const modal = document.getElementById("edit-reminder-modal");
  const sheetView = document.getElementById("edit-reminder-sheet-view");
  const dialogView = document.getElementById("edit-reminder-dialog-view");
  const confirmView = document.getElementById("edit-reminder-delete-confirm-view");
  if (!modal || !sheetView || !dialogView) return;
  editReminderView =
    view === "delete-confirm" ? "delete-confirm" : view === "dialog" ? "dialog" : "sheet";
  closeReminderDropdownMenus();
  const isCenteredDialog =
    editReminderView === "dialog" || editReminderView === "delete-confirm";
  modal.classList.toggle("is-custom-dialog", isCenteredDialog);
  const labelId =
    editReminderView === "delete-confirm"
      ? "edit-reminder-confirm-title"
      : editReminderView === "dialog"
        ? "edit-reminder-dialog-title"
        : "edit-reminder-sheet-title";
  modal.setAttribute("aria-labelledby", labelId);
  sheetView.classList.toggle("hidden", editReminderView !== "sheet");
  dialogView.classList.toggle("hidden", editReminderView !== "dialog");
  if (confirmView) {
    confirmView.classList.toggle("hidden", editReminderView !== "delete-confirm");
  }
}

function syncReminderDialogDraftUI() {
  const presets = getKeepReminderPresetsSnapshot();
  const dateDisplay = document.getElementById("edit-rem-date-display");
  const timeDisplay = document.getElementById("edit-rem-time-display");
  const repeatDisplay = document.getElementById("edit-rem-repeat-display");
  const dateNative = document.getElementById("edit-rem-date-native");
  const timeNative = document.getElementById("edit-rem-time-native");
  const dateCustomRow = document.getElementById("edit-rem-date-custom-row");
  const timeCustomRow = document.getElementById("edit-rem-time-custom-row");
  const repeatCustomBox = document.getElementById("edit-rem-custom-repeat-box");
  const nextWeekOpt = document.getElementById("edit-rem-date-opt-nextweek");

  if (nextWeekOpt) nextWeekOpt.textContent = presets.nextWeek.label;

  if (dateDisplay) {
    dateDisplay.textContent =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.formatKeepDateDropdownLabel === "function"
        ? window.SheetKeepUtils.formatKeepDateDropdownLabel(editReminderDraftDate, Date.now())
        : editReminderDraftDate || "Select date";
  }
  if (timeDisplay) {
    timeDisplay.textContent =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.formatKeepTimeDropdownLabel === "function"
        ? window.SheetKeepUtils.formatKeepTimeDropdownLabel(editReminderDraftTime)
        : editReminderDraftTime || "Select time";
  }
  if (repeatDisplay) {
    repeatDisplay.textContent = formatRepeatRuleText(editReminderDraftRepeat);
  }
  if (dateNative) dateNative.value = editReminderDraftDate;
  if (timeNative) timeNative.value = editReminderDraftTime;
  if (dateCustomRow) dateCustomRow.classList.toggle("hidden", !editReminderCustomDateVisible);
  if (timeCustomRow) timeCustomRow.classList.toggle("hidden", !editReminderCustomTimeVisible);
  if (repeatCustomBox) repeatCustomBox.classList.toggle("hidden", !editReminderCustomRepeatVisible);
}

function openReminderCustomDialog() {
  const split =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.splitISTDateAndTime === "function"
      ? window.SheetKeepUtils.splitISTDateAndTime(editReminderAt, Date.now())
      : { dateStr: toDateTimeLocalStr(editReminderAt).split("T")[0] || "", timeStr: toDateTimeLocalStr(editReminderAt).split("T")[1] || "21:00" };
  editReminderDraftDate = split.dateStr;
  editReminderDraftTime = split.timeStr;
  editReminderDraftRepeat = editReminderAt ? (editReminderRepeat || "none") : "none";
  editReminderCustomDateVisible = false;
  editReminderCustomTimeVisible = false;
  editReminderCustomRepeatVisible = false;
  syncReminderDialogDraftUI();
  setReminderModalView("dialog");
}

function toggleReminderDropdownMenu(menuKey) {
  const wasSame = editReminderOpenMenu === menuKey;
  closeReminderDropdownMenus();
  if (wasSame) return;
  const menu = document.getElementById("edit-rem-" + menuKey + "-menu");
  const trigger = document.getElementById("edit-rem-" + menuKey + "-trigger");
  if (!menu || !trigger) return;
  editReminderOpenMenu = menuKey;

  if (menuKey === "repeat") {
    const isCustomRule = String(editReminderDraftRepeat || "").startsWith("custom:");
    menu.querySelectorAll("[data-rem-repeat-option]").forEach((optBtn) => {
      const optVal = optBtn.dataset.remRepeatOption;
      const selected = optVal === editReminderDraftRepeat || (optVal === "custom" && isCustomRule);
      optBtn.classList.toggle("is-selected", selected);
    });
  } else if (menuKey === "time") {
    const presetTimes = new Set(["08:00", "13:00", "18:00", "21:00"]);
    menu.querySelectorAll("[data-rem-time-option]").forEach((optBtn) => {
      const optVal = optBtn.dataset.remTimeOption;
      const selected = optVal === editReminderDraftTime || (optVal === "custom" && !presetTimes.has(editReminderDraftTime));
      optBtn.classList.toggle("is-selected", selected);
    });
  } else if (menuKey === "date") {
    const presets = getKeepReminderPresetsSnapshot();
    const getDateOnly = (iso) => {
      if (window.SheetKeepUtils && typeof window.SheetKeepUtils.splitISTDateAndTime === "function") {
        return window.SheetKeepUtils.splitISTDateAndTime(iso, Date.now()).dateStr;
      }
      return "";
    };
    const todayDate = getDateOnly(presets.laterToday.iso);
    const tomorrowDate = getDateOnly(presets.tomorrowMorning.iso);
    const nextWeekDate = getDateOnly(presets.nextWeek.iso);
    menu.querySelectorAll("[data-rem-date-option]").forEach((optBtn) => {
      const opt = optBtn.dataset.remDateOption;
      const matches =
        (opt === "today" && editReminderDraftDate === todayDate) ||
        (opt === "tomorrow" && editReminderDraftDate === tomorrowDate) ||
        (opt === "next_week" && editReminderDraftDate === nextWeekDate);
      optBtn.classList.toggle("is-selected", matches);
    });
  }

  menu.classList.remove("hidden");
  trigger.setAttribute("aria-expanded", "true");
}

function commitReminderSelection(nextIso, nextRepeat) {
  const normIso = nextIso ? getNoteReminderAt({ Reminder_At: nextIso }) : "";
  const cleanRepeat = normIso ? (nextRepeat || "none") : "none";
  if (normIso) requestReminderNotificationPermission();
  editReminderAt = normIso;
  editReminderRepeat = cleanRepeat;
  editReminderSource = normIso ? "custom" : "none";
  syncReminderControls("edit", normIso, false);

  if (selectionModalTarget) {
    closeReminderModal();
    applyReminderToSelectedNotes(normIso, cleanRepeat);
    return;
  }

  const editIdEl = document.getElementById("edit-id");
  const activeNoteId = editIdEl && editIdEl.value ? editIdEl.value : "";
  if (activeNoteId) {
    setNoteMeta(activeNoteId, { reminderRepeat: cleanRepeat });
  }
  closeReminderModal();
}

function openReminderModal(options) {
  const modal = document.getElementById("edit-reminder-modal");
  if (!modal) return;
  const opts = options && typeof options === "object" ? options : {};
  const startInDialog = opts.view === "dialog";
  const hasReminder = Boolean(getNoteReminderAt({ Reminder_At: editReminderAt }));
  const dialogDelBtn = document.getElementById("edit-reminder-dialog-delete-btn");
  if (dialogDelBtn) dialogDelBtn.classList.toggle("hidden", !hasReminder);
  editReminderOpen = true;
  syncReminderControls("edit", editReminderAt, true);
  if (startInDialog) {
    openReminderCustomDialog();
  } else {
    setReminderModalView("sheet");
  }
  modal.classList.remove("hidden");
}

function closeReminderModal() {
  const modal = document.getElementById("edit-reminder-modal");
  editReminderOpen = false;
  closeReminderDropdownMenus();
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("is-custom-dialog");
  }
  if (selectionModalTarget) {
    selectionModalTarget = false;
    return;
  }
  syncEditChipBar();
}

function openLabelsModal() {
  if (editModalIsCollab) return;
  const modal = document.getElementById("edit-labels-modal");
  const input = document.getElementById("edit-labels-input");
  const cat = document.getElementById("edit-category");
  if (!modal || !input) return;
  input.value = cat && cat.value ? cat.value : "";
  modal.classList.remove("hidden");
  window.setTimeout(() => input.focus(), 50);
}

function closeLabelsModal() {
  const modal = document.getElementById("edit-labels-modal");
  if (modal) modal.classList.add("hidden");
  selectionModalTarget = false;
}

function closeFindBar() {
  const bar = document.getElementById("edit-find-bar");
  const input = document.getElementById("edit-find-input");
  const count = document.getElementById("edit-find-count");
  if (bar) bar.classList.add("hidden");
  if (input) input.value = "";
  if (count) count.textContent = "0 / 0";
}

function updateFindCount() {
  const input = document.getElementById("edit-find-input");
  const count = document.getElementById("edit-find-count");
  if (!input || !count) return;
  const q = input.value.trim().toLowerCase();
  if (!q) {
    count.textContent = "0 / 0";
    return;
  }
  const haystack = (
    ((document.getElementById("edit-title") && document.getElementById("edit-title").value) || "") +
    "\n" +
    ((document.getElementById("edit-content") && document.getElementById("edit-content").value) || "")
  ).toLowerCase();
  let hits = 0;
  let idx = 0;
  while ((idx = haystack.indexOf(q, idx)) !== -1) {
    hits++;
    idx += q.length;
  }
  count.textContent = hits > 0 ? hits + " found" : "0 / 0";
}

// Drawing pad controller
let drawColor = "#1E293B";
let isDrawingStroke = false;
function openDrawingModal() {
  const modal = document.getElementById("drawing-modal");
  const canvas = document.getElementById("drawing-canvas");
  if (!modal || !canvas) return;
  modal.classList.remove("hidden");
  window.setTimeout(() => {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.max(300, Math.round(rect.width));
    canvas.height = Math.max(300, Math.round(rect.height));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, 30);
}

// Voice Recording controller
let mediaRecorderRef = null;
let recordChunks = [];
let recordInterval = null;
let recordSeconds = 0;
function openRecordingModal() {
  const modal = document.getElementById("recording-modal");
  const title = document.getElementById("recording-status-title");
  const timer = document.getElementById("recording-timer");
  const btn = document.getElementById("recording-toggle-btn");
  if (!modal) return;
  recordSeconds = 0;
  if (title) title.textContent = "Ready to record";
  if (timer) timer.textContent = "00:00";
  if (btn) btn.textContent = "Start";
  modal.classList.remove("hidden");
}

function stopRecordingCleanup() {
  if (recordInterval) {
    window.clearInterval(recordInterval);
    recordInterval = null;
  }
  if (mediaRecorderRef && mediaRecorderRef.state !== "inactive") {
    try {
      mediaRecorderRef.stop();
    } catch (e) {}
  }
  if (mediaRecorderRef && mediaRecorderRef.stream) {
    mediaRecorderRef.stream.getTracks().forEach((t) => t.stop());
  }
  mediaRecorderRef = null;
}

// Make a Copy of current note
function duplicateCurrentEditNote() {
  if (!session) return;
  if (editChecklistMode) syncChecklistToHiddenInput();
  else syncEditorToHiddenInput();
  const title = (document.getElementById("edit-title").value || "").trim();
  const category = (document.getElementById("edit-category").value || "").trim();
  const content = (document.getElementById("edit-content").value || "").trim();
  const istNow = formatIST(new Date());
  const copyId = "TEMP_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  const normCopyBg = getNormalizedBackgroundKey(editBackground);
  const copyNote = {
    Note_ID: copyId,
    User_ID: session.userId,
    Date_Time: istNow,
    Updated_At: istNow,
    Title: title ? title + " (Copy)" : "",
    Category: category,
    Content: content,
    Color: editColor,
    Background: normCopyBg,
    Status: "Active",
    Trashed_At: "N/A",
    Sort_Order: 0,
    Pinned: false,
    Reminder_At: ""
  };
  notes.forEach((n) => {
    if (n.Status === "Active") n.Sort_Order = Number(n.Sort_Order || 0) + 1;
  });
  notes.unshift(copyNote);
  setNoteMeta(copyId, { background: normCopyBg, attachments: editAttachments.slice() });
  saveCache();
  renderWorkspace();
  notify("success", "Note Copied", 'Created "' + copyNote.Title + '".');
  if (navigator.onLine !== false) {
    syncCreateNoteToServer(copyId, {
      title: copyNote.Title,
      category,
      content,
      color: editColor,
      background: normCopyBg,
      pinned: false,
      reminderAt: "",
      attachments: editAttachments.slice()
    });
  }
}

// Wire all Keep-style buttons & modals
(function wireKeepEditorControls() {
  const addBtn = document.getElementById("edit-add-menu-btn");
  const palBtn = document.getElementById("edit-palette-btn");
  const fmtBtn = document.getElementById("edit-format-toggle-btn");
  const moreBtn = document.getElementById("edit-more-menu-btn");
  const scrim = document.getElementById("edit-sheet-backdrop");

  if (addBtn) addBtn.addEventListener("click", () => openEditSheet("add"));
  if (palBtn) palBtn.addEventListener("click", () => openEditSheet("palette"));
  if (fmtBtn) fmtBtn.addEventListener("click", toggleFormatStrip);
  if (moreBtn) moreBtn.addEventListener("click", () => openEditSheet("more"));
  if (scrim) scrim.addEventListener("click", closeAllEditSheets);

  const gradColor1 = document.getElementById("keep-grad-color1");
  const gradColor2 = document.getElementById("keep-grad-color2");
  const gradSwapBtn = document.getElementById("keep-grad-swap-btn");
  const gradAngleBtn = document.getElementById("keep-grad-angle-btn");
  const applyGradPickerUpdate = (c1, c2, angle, debounceServer) => {
    const cleanAngle = [0, 45, 90, 135, 180, 225, 270, 315].includes(Number(angle)) ? Number(angle) : 135;
    const nextKey = "grad:" + String(c1 || "#6366f1").toLowerCase() + ":" + String(c2 || "#ec4899").toLowerCase() + ":" + cleanAngle;
    lastCustomGradientKey = nextKey;
    editBackground = nextKey;
    customGradientPanelOpen = true;
    applyEditSurface();
    syncNoteBackgroundToCacheAndServer(editBackground, { debounceServer: Boolean(debounceServer) });
    renderKeepPaletteControls();
  };
  if (gradColor1) {
    gradColor1.addEventListener("input", () => {
      const themes = window.SheetKeepThemes;
      const cur = themes && themes.parseCustomGradientKey ? themes.parseCustomGradientKey(editBackground) : null;
      applyGradPickerUpdate(gradColor1.value, (gradColor2 && gradColor2.value) || (cur && cur.color2) || "#ec4899", cur ? cur.angle : 135, true);
    });
    gradColor1.addEventListener("change", () => {
      const themes = window.SheetKeepThemes;
      const cur = themes && themes.parseCustomGradientKey ? themes.parseCustomGradientKey(editBackground) : null;
      applyGradPickerUpdate(gradColor1.value, (gradColor2 && gradColor2.value) || (cur && cur.color2) || "#ec4899", cur ? cur.angle : 135, false);
    });
  }
  if (gradColor2) {
    gradColor2.addEventListener("input", () => {
      const themes = window.SheetKeepThemes;
      const cur = themes && themes.parseCustomGradientKey ? themes.parseCustomGradientKey(editBackground) : null;
      applyGradPickerUpdate((gradColor1 && gradColor1.value) || (cur && cur.color1) || "#6366f1", gradColor2.value, cur ? cur.angle : 135, true);
    });
    gradColor2.addEventListener("change", () => {
      const themes = window.SheetKeepThemes;
      const cur = themes && themes.parseCustomGradientKey ? themes.parseCustomGradientKey(editBackground) : null;
      applyGradPickerUpdate((gradColor1 && gradColor1.value) || (cur && cur.color1) || "#6366f1", gradColor2.value, cur ? cur.angle : 135, false);
    });
  }
  if (gradSwapBtn) {
    gradSwapBtn.addEventListener("click", () => {
      const themes = window.SheetKeepThemes;
      const cur = (themes && themes.parseCustomGradientKey && themes.parseCustomGradientKey(editBackground)) || { color1: "#6366f1", color2: "#ec4899", angle: 135 };
      applyGradPickerUpdate(cur.color2, cur.color1, cur.angle, false);
    });
  }
  if (gradAngleBtn) {
    gradAngleBtn.addEventListener("click", () => {
      const themes = window.SheetKeepThemes;
      const cur = (themes && themes.parseCustomGradientKey && themes.parseCustomGradientKey(editBackground)) || { color1: "#6366f1", color2: "#ec4899", angle: 135 };
      const angles = [135, 180, 225, 270, 315, 0, 45, 90];
      const nextAngle = angles[(angles.indexOf(cur.angle) + 1) % angles.length];
      applyGradPickerUpdate(cur.color1, cur.color2, nextAngle, false);
    });
  }

  const fmtCheckBtn = document.getElementById("edit-fmt-check-btn");
  if (fmtCheckBtn) {
    fmtCheckBtn.addEventListener("click", () => {
      toggleChecklistMode();
      hideFormatStrip();
    });
  }

  const addListBtn = document.getElementById("edit-checklist-add-btn");
  if (addListBtn) {
    addListBtn.addEventListener("click", () => {
      editChecklistItems.push({ checked: false, text: "" });
      renderChecklistItems();
      const wrap = document.getElementById("edit-checklist-items");
      if (wrap) {
        const inputs = wrap.querySelectorAll('input[type="text"]');
        if (inputs.length > 0) inputs[inputs.length - 1].focus();
      }
    });
  }

  // + Add sheet actions
  const camInput = document.getElementById("edit-camera-input");
  const imgInput = document.getElementById("edit-image-input");
  const actCam = document.getElementById("sheet-action-camera");
  const actImg = document.getElementById("sheet-action-image");
  const actRec = document.getElementById("sheet-action-recording");
  const actDraw = document.getElementById("sheet-action-drawing");
  const actCheck = document.getElementById("sheet-action-checkboxes");

  if (actCam && camInput) actCam.addEventListener("click", () => { closeAllEditSheets(); camInput.click(); });
  if (actImg && imgInput) actImg.addEventListener("click", () => { closeAllEditSheets(); imgInput.click(); });
  if (camInput) camInput.addEventListener("change", () => { attachFilesToCurrentNote(camInput.files, true); camInput.value = ""; });
  if (imgInput) imgInput.addEventListener("change", () => { attachFilesToCurrentNote(imgInput.files, true); imgInput.value = ""; });
  if (actRec) actRec.addEventListener("click", () => { closeAllEditSheets(); openRecordingModal(); });
  if (actDraw) actDraw.addEventListener("click", () => { closeAllEditSheets(); openDrawingModal(); });
  if (actCheck) actCheck.addEventListener("click", () => { closeAllEditSheets(); toggleChecklistMode(); });

  // ⋮ More sheet actions
  const actRem = document.getElementById("sheet-action-reminder");
  const actFind = document.getElementById("sheet-action-find");
  const actCopy = document.getElementById("sheet-action-copy");
  const actSend = document.getElementById("sheet-action-send");
  const actLabels = document.getElementById("sheet-action-labels");
  const actDel = document.getElementById("sheet-action-delete");
  const actHelp = document.getElementById("sheet-action-help");

  if (actRem) actRem.addEventListener("click", () => { closeAllEditSheets(); openReminderModal(); });
  if (actFind) actFind.addEventListener("click", () => {
    closeAllEditSheets();
    const bar = document.getElementById("edit-find-bar");
    const input = document.getElementById("edit-find-input");
    if (bar) bar.classList.remove("hidden");
    if (input) window.setTimeout(() => input.focus(), 40);
  });
  if (actCopy) actCopy.addEventListener("click", () => { closeAllEditSheets(); duplicateCurrentEditNote(); });
  if (actSend) actSend.addEventListener("click", () => {
    closeAllEditSheets();
    const noteId = document.getElementById("edit-id").value;
    const found = notes.find((n) => n.Note_ID === noteId);
    if (found) openShareModal(found);
  });
  if (actLabels) actLabels.addEventListener("click", () => { closeAllEditSheets(); openLabelsModal(); });
  if (actDel) actDel.addEventListener("click", () => {
    closeAllEditSheets();
    const noteId = document.getElementById("edit-id").value;
    const found = notes.find((n) => n.Note_ID === noteId);
    if (found) {
      openDeleteNoteModal(found, { closeEditOnConfirm: true });
    }
  });
  if (actHelp) actHelp.addEventListener("click", () => {
    closeAllEditSheets();
    const hm = document.getElementById("help-feedback-modal");
    if (hm) hm.classList.remove("hidden");
  });

  // Reminder chip opens Pick a date & time dialog directly (with Delete / Cancel / Save)
  const remChip = document.getElementById("edit-view-reminder");
  if (remChip) remChip.addEventListener("click", () => openReminderModal({ view: "dialog" }));
  const remModal = document.getElementById("edit-reminder-modal");
  const remCard = document.getElementById("edit-reminder-card");
  const remClose = document.getElementById("edit-reminder-modal-close");
  const remDone = document.getElementById("edit-reminder-done-btn");
  const remClearBtn = document.getElementById("edit-reminder-clear-btn");
  const remDialogDeleteBtn = document.getElementById("edit-reminder-dialog-delete-btn");
  const remConfirmCancelBtn = document.getElementById("edit-rem-confirm-cancel-btn");
  const remConfirmDeleteBtn = document.getElementById("edit-rem-confirm-delete-btn");
  const remPickCustomBtn = document.getElementById("edit-rem-pick-custom-btn");

  if (remModal) {
    remModal.addEventListener("click", (e) => {
      if (e.target === remModal) {
        if (editReminderOpenMenu) {
          closeReminderDropdownMenus();
        } else {
          closeReminderModal();
        }
      }
    });
  }
  if (remCard) {
    remCard.addEventListener("click", (e) => {
      if (editReminderOpenMenu && !e.target.closest("[data-rem-dropdown-wrap]")) {
        closeReminderDropdownMenus();
      }
    });
  }
  document.querySelectorAll("#edit-reminder-sheet-view [data-keep-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const iso = btn.dataset.presetIso || "";
      if (!iso) return;
      commitReminderSelection(iso, "none");
    });
  });
  if (remClearBtn) {
    remClearBtn.addEventListener("click", () => {
      commitReminderSelection("", "none");
    });
  }
  if (remDialogDeleteBtn) {
    remDialogDeleteBtn.addEventListener("click", () => {
      setReminderModalView("delete-confirm");
    });
  }
  if (remConfirmCancelBtn) {
    remConfirmCancelBtn.addEventListener("click", () => {
      setReminderModalView("dialog");
    });
  }
  if (remConfirmDeleteBtn) {
    remConfirmDeleteBtn.addEventListener("click", () => {
      commitReminderSelection("", "none");
    });
  }
  if (remPickCustomBtn) {
    remPickCustomBtn.addEventListener("click", openReminderCustomDialog);
  }
  ["date", "time", "repeat"].forEach((key) => {
    const trig = document.getElementById("edit-rem-" + key + "-trigger");
    if (trig) {
      trig.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleReminderDropdownMenu(key);
      });
    }
  });
  document.querySelectorAll("#edit-rem-date-menu [data-rem-date-option]").forEach((optBtn) => {
    optBtn.addEventListener("click", () => {
      const opt = optBtn.dataset.remDateOption;
      const presets = getKeepReminderPresetsSnapshot();
      const getDatePart = (iso) =>
        window.SheetKeepUtils && typeof window.SheetKeepUtils.splitISTDateAndTime === "function"
          ? window.SheetKeepUtils.splitISTDateAndTime(iso, Date.now()).dateStr
          : "";
      closeReminderDropdownMenus();
      if (opt === "today") {
        editReminderDraftDate = getDatePart(presets.laterToday.iso);
        editReminderCustomDateVisible = false;
        syncReminderDialogDraftUI();
      } else if (opt === "tomorrow") {
        editReminderDraftDate = getDatePart(presets.tomorrowMorning.iso);
        editReminderCustomDateVisible = false;
        syncReminderDialogDraftUI();
      } else if (opt === "next_week") {
        editReminderDraftDate = getDatePart(presets.nextWeek.iso);
        editReminderCustomDateVisible = false;
        syncReminderDialogDraftUI();
      } else if (opt === "custom") {
        editReminderCustomDateVisible = true;
        syncReminderDialogDraftUI();
        const nativeDate = document.getElementById("edit-rem-date-native");
        if (nativeDate) {
          nativeDate.focus();
          if (typeof nativeDate.showPicker === "function") {
            try { nativeDate.showPicker(); } catch (_) {}
          }
        }
      }
    });
  });
  const remDateNative = document.getElementById("edit-rem-date-native");
  if (remDateNative) {
    remDateNative.addEventListener("change", () => {
      if (remDateNative.value) {
        editReminderDraftDate = remDateNative.value;
        editReminderCustomDateVisible = false;
        syncReminderDialogDraftUI();
      }
    });
  }

  document.querySelectorAll("#edit-rem-time-menu [data-rem-time-option]").forEach((optBtn) => {
    optBtn.addEventListener("click", () => {
      const opt = optBtn.dataset.remTimeOption;
      closeReminderDropdownMenus();
      if (opt === "custom") {
        editReminderCustomTimeVisible = true;
        syncReminderDialogDraftUI();
        const nativeTime = document.getElementById("edit-rem-time-native");
        if (nativeTime) {
          nativeTime.focus();
          if (typeof nativeTime.showPicker === "function") {
            try { nativeTime.showPicker(); } catch (_) {}
          }
        }
      } else if (/^\d{2}:\d{2}$/.test(opt)) {
        editReminderDraftTime = opt;
        editReminderCustomTimeVisible = false;
        syncReminderDialogDraftUI();
      }
    });
  });
  const remTimeNative = document.getElementById("edit-rem-time-native");
  if (remTimeNative) {
    remTimeNative.addEventListener("change", () => {
      if (remTimeNative.value) {
        editReminderDraftTime = remTimeNative.value.slice(0, 5);
        editReminderCustomTimeVisible = false;
        syncReminderDialogDraftUI();
      }
    });
  }

  document.querySelectorAll("#edit-rem-repeat-menu [data-rem-repeat-option]").forEach((optBtn) => {
    optBtn.addEventListener("click", () => {
      const opt = optBtn.dataset.remRepeatOption;
      closeReminderDropdownMenus();
      if (opt === "custom") {
        editReminderCustomRepeatVisible = true;
        syncReminderDialogDraftUI();
        const cntInput = document.getElementById("edit-rem-custom-interval");
        if (cntInput) cntInput.focus();
      } else {
        editReminderDraftRepeat = opt || "none";
        editReminderCustomRepeatVisible = false;
        syncReminderDialogDraftUI();
      }
    });
  });
  const remCustomRepeatApply = document.getElementById("edit-rem-custom-repeat-apply");
  if (remCustomRepeatApply) {
    remCustomRepeatApply.addEventListener("click", () => {
      const cntEl = document.getElementById("edit-rem-custom-interval");
      const unitEl = document.getElementById("edit-rem-custom-unit");
      const count = Math.max(1, Math.min(99, parseInt(cntEl && cntEl.value, 10) || 1));
      const unit = (unitEl && unitEl.value) || "days";
      editReminderDraftRepeat = "custom:" + count + ":" + unit;
      editReminderCustomRepeatVisible = false;
      syncReminderDialogDraftUI();
    });
  }

  if (remClose) remClose.addEventListener("click", closeReminderModal);
  if (remDone) remDone.addEventListener("click", () => {
    const nextIso =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.combineISTDateAndTime === "function"
        ? window.SheetKeepUtils.combineISTDateAndTime(editReminderDraftDate, editReminderDraftTime)
        : getNoteReminderAt({ Reminder_At: editReminderDraftDate + "T" + editReminderDraftTime });
    if (!nextIso) {
      notify("error", "Invalid Date or Time", "Please choose a valid reminder date and time.");
      return;
    }
    commitReminderSelection(nextIso, editReminderDraftRepeat);
  });

  // Labels modal
  const labClose = document.getElementById("edit-labels-close-btn");
  const labSave = document.getElementById("edit-labels-save-btn");
  if (labClose) labClose.addEventListener("click", closeLabelsModal);
  if (labSave) labSave.addEventListener("click", () => {
    const input = document.getElementById("edit-labels-input");
    const nextCat = (input && input.value.trim()) || "";
    if (selectionModalTarget) {
      closeLabelsModal();
      applyLabelsToSelectedNotes(nextCat);
      return;
    }
    const cat = document.getElementById("edit-category");
    if (cat && input) {
      cat.value = nextCat;
    }
    closeLabelsModal();
    syncEditChipBar();
  });

  // Find bar
  const findInput = document.getElementById("edit-find-input");
  const findClose = document.getElementById("edit-find-close-btn");
  if (findInput) findInput.addEventListener("input", updateFindCount);
  if (findClose) findClose.addEventListener("click", closeFindBar);

  // Help modal
  const helpClose = document.getElementById("help-feedback-close-btn");
  const helpOk = document.getElementById("help-feedback-ok-btn");
  if (helpClose) helpClose.addEventListener("click", () => document.getElementById("help-feedback-modal").classList.add("hidden"));
  if (helpOk) helpOk.addEventListener("click", () => document.getElementById("help-feedback-modal").classList.add("hidden"));

  // Lightbox modal
  const lbModal = document.getElementById("image-lightbox-modal");
  const lbClose = document.getElementById("lightbox-close-btn");
  const lbZoomIn = document.getElementById("lightbox-zoom-in-btn");
  const lbZoomOut = document.getElementById("lightbox-zoom-out-btn");
  const lbStage = document.getElementById("lightbox-stage");
  const lbImg = document.getElementById("lightbox-img");
  if (lbClose) lbClose.addEventListener("click", closeImageLightbox);
  if (lbZoomIn) lbZoomIn.addEventListener("click", (e) => {
    e.stopPropagation();
    setLightboxZoom("in");
  });
  if (lbZoomOut) lbZoomOut.addEventListener("click", (e) => {
    e.stopPropagation();
    setLightboxZoom("out");
  });
  if (lbImg) lbImg.addEventListener("click", (e) => {
    e.stopPropagation();
    setLightboxZoom("toggle");
  });
  if (lbStage) {
    lbStage.addEventListener("click", (e) => {
      if (e.target === lbStage) closeImageLightbox();
    });
    lbStage.addEventListener("wheel", (e) => {
      if (!lbModal || lbModal.classList.contains("hidden")) return;
      e.preventDefault();
      setLightboxZoom(e.deltaY < 0 ? "in" : "out");
    }, { passive: false });
  }

  // Confirm delete attachment modal
  const delCancel = document.getElementById("delete-drive-cancel-btn");
  const delConfirm = document.getElementById("delete-drive-forever-btn");
  const delModal = document.getElementById("delete-drive-file-modal");
  if (delCancel) delCancel.addEventListener("click", () => { pendingDeleteAttachment = null; delModal.classList.add("hidden"); });
  if (delConfirm) delConfirm.addEventListener("click", async () => {
    const att = pendingDeleteAttachment;
    pendingDeleteAttachment = null;
    delModal.classList.add("hidden");
    if (!att) return;
    const targetFileId = getAttachmentFileId(att);
    const noteId = (document.getElementById("edit-id") && document.getElementById("edit-id").value) || "";
    if (!targetFileId) {
      editAttachments = editAttachments.filter((a) => a && a.id !== att.id);
      syncLocalNoteAttachmentsState(noteId, editAttachments);
      if (noteId && !noteId.startsWith("TEMP_") && session && session.userId && session.sessionToken && navigator.onLine !== false) {
        try {
          await apiPost({
            action: "edit",
            userId: session.userId,
            sessionToken: session.sessionToken,
            noteId: noteId,
            attachments: serializeAttachmentsForServer(editAttachments)
          });
        } catch (err) {
          console.error("[AttachmentRemove] Sync failed:", err);
        }
      }
      notify("info", "Removed", "Attachment removed from this note.");
      return;
    }
    setUploadStatus(true, "Deleting...");
    try {
      const res = await apiPost({
        action: "delete_media",
        userId: session ? session.userId : "",
        sessionToken: session ? session.sessionToken : "",
        noteId: noteId,
        fileId: targetFileId
      });
      if (!res || !res.success) {
        throw new Error((res && res.message) || "Could not delete attachment.");
      }
      if (res.data && Array.isArray(res.data.attachments)) {
        editAttachments = res.data.attachments
          .map((a) => (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeAttachment === "function"
            ? window.SheetKeepUtils.normalizeAttachment(a) || a
            : a))
          .filter(Boolean);
      } else {
        editAttachments = editAttachments.filter((a) => getAttachmentFileId(a) !== targetFileId && a.id !== att.id);
      }
      syncLocalNoteAttachmentsState(noteId, editAttachments);
      notify("success", "Deleted", '"' + (att.name || "Attachment") + '" was permanently deleted.');
    } catch (err) {
      console.error("[AttachmentDelete] Delete failed:", err);
      notify("error", "Delete Failed", (err && err.message) || "Something went wrong. Please try again.");
    } finally {
      setUploadStatus(false);
    }
  });

  function updateDriveUIState(state) {
    const badge = document.getElementById("sheet-drive-badge");
    if (badge) badge.textContent = state && state.connected ? "Connected" : "Photo";
  }

  window.addEventListener("load", () => {
    if (window.SheetKeepDrive && typeof window.SheetKeepDrive.onStateChange === "function") {
      window.SheetKeepDrive.onStateChange(updateDriveUIState);
    }
  });
  if (window.SheetKeepDrive && typeof window.SheetKeepDrive.onStateChange === "function") {
    window.SheetKeepDrive.onStateChange(updateDriveUIState);
  }

  // Drawing canvas events
  const canvas = document.getElementById("drawing-canvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const getPos = (ev) => {
      const r = canvas.getBoundingClientRect();
      const pt = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
      return { x: pt.clientX - r.left, y: pt.clientY - r.top };
    };
    const startDraw = (ev) => {
      ev.preventDefault();
      isDrawingStroke = true;
      const p = getPos(ev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    };
    const moveDraw = (ev) => {
      if (!isDrawingStroke) return;
      ev.preventDefault();
      const p = getPos(ev);
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = drawColor === "#FFFFFF" ? 20 : 3.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    const endDraw = () => { isDrawingStroke = false; };
    canvas.addEventListener("pointerdown", startDraw);
    canvas.addEventListener("pointermove", moveDraw);
    window.addEventListener("pointerup", endDraw);

    document.querySelectorAll(".draw-color-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        drawColor = btn.dataset.drawColor || "#1E293B";
        document.querySelectorAll(".draw-color-btn").forEach((b) => b.classList.remove("ring-2", "ring-indigo-500", "ring-offset-2"));
        btn.classList.add("ring-2", "ring-indigo-500", "ring-offset-2");
      });
    });
    document.getElementById("drawing-clear-btn").addEventListener("click", () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    });
    document.getElementById("drawing-cancel-btn").addEventListener("click", () => {
      document.getElementById("drawing-modal").classList.add("hidden");
    });
    document.getElementById("drawing-save-btn").addEventListener("click", () => {
      canvas.toBlob((blob) => {
        document.getElementById("drawing-modal").classList.add("hidden");
        if (!blob) return;
        const file = new File([blob], "drawing-" + Date.now() + ".png", { type: "image/png" });
        attachFilesToCurrentNote([file], true, "drawing");
      }, "image/png");
    });
  }

  // Recording modal events
  const recToggle = document.getElementById("recording-toggle-btn");
  const recCancel = document.getElementById("recording-cancel-btn");
  if (recCancel) {
    recCancel.addEventListener("click", () => {
      stopRecordingCleanup();
      document.getElementById("recording-modal").classList.add("hidden");
    });
  }
  if (recToggle) {
    recToggle.addEventListener("click", async () => {
      if (mediaRecorderRef && mediaRecorderRef.state === "recording") {
        stopRecordingCleanup();
        return;
      }
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          notify("error", "Unavailable", "Microphone recording is not supported on this browser.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recordChunks = [];
        mediaRecorderRef = new MediaRecorder(stream);
        mediaRecorderRef.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) recordChunks.push(ev.data);
        };
        mediaRecorderRef.onstop = async () => {
          const detectedType = (recordChunks[0] && recordChunks[0].type) || mediaRecorderRef.mimeType || "audio/webm";
          const cleanMime = String(detectedType).split(";")[0].trim().toLowerCase() || "audio/webm";
          const ext = cleanMime.includes("mp4") || cleanMime.includes("m4a")
            ? ".m4a"
            : cleanMime.includes("ogg")
            ? ".ogg"
            : cleanMime.includes("mpeg")
            ? ".mp3"
            : cleanMime.includes("wav")
            ? ".wav"
            : ".webm";
          const blob = new Blob(recordChunks, { type: cleanMime });
          const displayName = "Voice Note " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          const fileName = "voice-note-" + Date.now() + ext;
          const noteId = (document.getElementById("edit-id") && document.getElementById("edit-id").value) || "";
          document.getElementById("recording-modal").classList.add("hidden");
          if (blob.size === 0) return;
          setUploadStatus(true, "Uploading...");
          try {
            const uploaded = await uploadAudioToBackend(blob, fileName, noteId);
            const nextAudioAtt = {
              id: "aud_" + (uploaded.fileId || Date.now().toString(36)),
              fileId: uploaded.fileId,
              driveFileId: uploaded.fileId,
              kind: "audio",
              name: displayName,
              mimeType: uploaded.mimeType || cleanMime,
              url: uploaded.url,
              webViewLink: uploaded.viewUrl,
              size: uploaded.sizeBytes || blob.size,
              uploadedAt: new Date().toISOString()
            };
            if (uploaded.attachments) {
              editAttachments = uploaded.attachments
                .map((a) => (window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeAttachment === "function"
                  ? window.SheetKeepUtils.normalizeAttachment(a) || a
                  : a))
                .filter(Boolean);
            } else {
              editAttachments.push(nextAudioAtt);
            }
            syncLocalNoteAttachmentsState(noteId, editAttachments);
            notify("success", "Recording Saved", "Voice memo saved to this note.");
          } catch (err) {
            console.error("[AudioUpload] Failed to save voice memo:", err);
            notify("error", "Upload Failed", formatUploadErrorForUi(err));
          } finally {
            setUploadStatus(false);
          }
        };
        mediaRecorderRef.start();
        recordSeconds = 0;
        document.getElementById("recording-status-title").textContent = "Recording...";
        recToggle.textContent = "Stop & Save";
        recordInterval = window.setInterval(() => {
          recordSeconds++;
          const m = String(Math.floor(recordSeconds / 60)).padStart(2, "0");
          const s = String(recordSeconds % 60).padStart(2, "0");
          document.getElementById("recording-timer").textContent = m + ":" + s;
        }, 1000);
      } catch (err) {
        notify("error", "Microphone Blocked", "Allow microphone permission to record voice notes.");
      }
    });
  }
})();

// (Note editor is now a full Keep-style page — closed via Back, Save, or Escape)

// Empty Bin Confirmation Modal
function openEmptyBinModal() {
  const count = notes.filter((n) => n.Status === "Trashed").length;
  if (count === 0) return;
  const desc = document.getElementById("empty-bin-modal-desc");
  if (desc) {
    desc.textContent =
      "This will permanently delete " +
      count +
      (count === 1 ? " trashed note" : " trashed notes") +
      ". This action cannot be undone.";
  }
  document.getElementById("empty-bin-modal").classList.remove("hidden");
}
function closeEmptyBinModal() {
  const modal = document.getElementById("empty-bin-modal");
  if (modal) modal.classList.add("hidden");
}
document.getElementById("banner-empty-bin-btn").addEventListener("click", openEmptyBinModal);
document.getElementById("empty-bin-cancel-btn").addEventListener("click", closeEmptyBinModal);
document.getElementById("empty-bin-close-x").addEventListener("click", closeEmptyBinModal);
document.getElementById("empty-bin-confirm-btn").addEventListener("click", emptyRecycleBin);
document.getElementById("empty-bin-modal").addEventListener("click", (e) => {
  if (e.target === document.getElementById("empty-bin-modal")) closeEmptyBinModal();
});

// Unified Stylish Delete Confirmation Modal
let pendingDeleteConfirmAction = null;
function openConfirmDeleteDialog(opts) {
  const cfg = opts && typeof opts === "object" ? opts : {};
  pendingDeleteConfirmAction = typeof cfg.onConfirm === "function" ? cfg.onConfirm : null;
  const titleEl = document.getElementById("delete-note-modal-title");
  const descEl = document.getElementById("delete-note-modal-desc");
  const badgeEl = document.getElementById("delete-note-modal-badge");
  const badgeTextEl = document.getElementById("delete-note-modal-badge-text");
  const confirmBtn = document.getElementById("delete-note-confirm-btn");

  if (titleEl) titleEl.textContent = cfg.title || "Delete Note?";
  if (descEl) descEl.textContent = cfg.message || "Are you sure you want to delete this note? It will be moved to Trash.";
  if (badgeTextEl) badgeTextEl.textContent = cfg.badgeText || (cfg.permanent ? "Permanent Action" : "Move to Trash");
  if (badgeEl) badgeEl.classList.toggle("is-permanent", Boolean(cfg.permanent));
  if (confirmBtn) confirmBtn.textContent = cfg.confirmLabel || "Yes, Delete";

  const modal = document.getElementById("delete-note-modal");
  if (modal) modal.classList.remove("hidden");
}
function openDeleteNoteModal(note, options) {
  if (!note || !note.Note_ID) return;
  const opts = options && typeof options === "object" ? options : {};
  const title = String(note.Title || "").trim();
  openConfirmDeleteDialog({
    title: "Delete Note?",
    badgeText: "Move to Trash",
    permanent: false,
    message: title
      ? 'Are you sure you want to delete "' + title + '"? It will be moved to Trash.'
      : "Are you sure you want to delete this note? It will be moved to Trash.",
    confirmLabel: "Yes, Delete",
    onConfirm: () => {
      if (opts.closeEditOnConfirm) closeEditModal({ skipAutoSave: true });
      trashNote(note.Note_ID);
    }
  });
}
function closeDeleteNoteModal() {
  pendingDeleteConfirmAction = null;
  const modal = document.getElementById("delete-note-modal");
  if (modal) modal.classList.add("hidden");
}
document.getElementById("delete-note-cancel-btn").addEventListener("click", closeDeleteNoteModal);
document.getElementById("delete-note-close-x").addEventListener("click", closeDeleteNoteModal);
document.getElementById("delete-note-confirm-btn").addEventListener("click", () => {
  const action = pendingDeleteConfirmAction;
  closeDeleteNoteModal();
  if (typeof action === "function") action();
});
document.getElementById("delete-note-modal").addEventListener("click", (e) => {
  if (e.target === document.getElementById("delete-note-modal")) closeDeleteNoteModal();
});

// Password visibility helpers
const EYE_OPEN_PATHS = '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>';
const EYE_OFF_PATHS = '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>';

function setPasswordFieldVisibility(inputId, btnId, iconId, show, fieldLabel) {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  const icon = document.getElementById(iconId);
  if (input) input.type = show ? "text" : "password";
  if (btn) btn.setAttribute("aria-label", (show ? "Hide " : "Show ") + fieldLabel);
  if (icon) icon.innerHTML = show ? EYE_OFF_PATHS : EYE_OPEN_PATHS;
}

function updateChangePassStrengthUI(password) {
  const bar = document.getElementById("change-pass-strength-bar");
  const label = document.getElementById("change-pass-strength-label");
  if (!bar || !label) return;
  const result =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.evaluatePasswordStrength === "function"
      ? window.SheetKeepUtils.evaluatePasswordStrength(password)
      : { score: 0, label: "", level: "empty", percent: 0 };

  const colorMap = {
    empty: { bar: "transparent", text: "text-slate-400", label: "Enter a password" },
    weak: { bar: "#f43f5e", text: "text-rose-400", label: "Weak" },
    fair: { bar: "#f59e0b", text: "text-amber-400", label: "Fair" },
    good: { bar: "#38bdf8", text: "text-sky-400", label: "Good" },
    strong: { bar: "#10b981", text: "text-emerald-400", label: "Strong" }
  };
  const theme = colorMap[result.level] || colorMap.empty;
  bar.style.width = result.percent + "%";
  bar.style.backgroundColor = theme.bar;
  label.textContent = result.label || theme.label;
  label.className = "font-semibold " + theme.text;
}

function ensureSessionForProfileModal() {
  if (session && session.userId) return true;
  if (window.SheetKeepAuth && typeof window.SheetKeepAuth.loadPersistedSession === "function") {
    const recovered = window.SheetKeepAuth.loadPersistedSession(safeStorage);
    if (recovered && recovered.userId) {
      session = recovered;
      return true;
    }
  }
  notify("warning", "Sign In Required", "Please sign in again to manage your account settings.");
  return false;
}

function setChangePassError(message) {
  const errEl = document.getElementById("change-pass-error");
  if (!errEl) return;
  const text = String(message || "").trim();
  errEl.textContent = text;
  errEl.classList.toggle("hidden", !text);
}

function openChangePassModal() {
  if (!ensureSessionForProfileModal()) return;
  const panel = document.getElementById("change-pass-modal");
  if (!panel) return;
  const newEl = document.getElementById("change-pass-new");
  const confirmEl = document.getElementById("change-pass-confirm");
  if (newEl) newEl.value = "";
  if (confirmEl) confirmEl.value = "";
  setPasswordFieldVisibility("change-pass-new", "toggle-change-pass-new-btn", "change-pass-new-eye-icon", false, "new password");
  setPasswordFieldVisibility("change-pass-confirm", "toggle-change-pass-confirm-btn", "change-pass-confirm-eye-icon", false, "confirm password");
  updateChangePassStrengthUI("");
  setChangePassError("");
  showProfileSubpage("change-pass-modal");
  if (newEl) {
    try { newEl.focus(); } catch (_) {}
  }
}
function closeChangePassModal() {
  setChangePassError("");
  if (activeProfileSubpage === "change-pass-modal") {
    showProfileSubpage("");
  } else {
    const panel = document.getElementById("change-pass-modal");
    if (panel) panel.classList.add("hidden");
  }
}
const profileChangePassBtnEl = document.getElementById("profile-change-pass-btn");
if (profileChangePassBtnEl) profileChangePassBtnEl.addEventListener("click", openChangePassModal);
const changePassCancelBtnEl = document.getElementById("change-pass-cancel-btn");
if (changePassCancelBtnEl) changePassCancelBtnEl.addEventListener("click", closeChangePassModal);

const changePassNewInput = document.getElementById("change-pass-new");
if (changePassNewInput) {
  changePassNewInput.addEventListener("input", () => {
    setChangePassError("");
    updateChangePassStrengthUI(changePassNewInput.value);
  });
}

const changePassConfirmInput = document.getElementById("change-pass-confirm");
if (changePassConfirmInput) {
  changePassConfirmInput.addEventListener("input", () => setChangePassError(""));
}

const toggleChangePassNewBtn = document.getElementById("toggle-change-pass-new-btn");
if (toggleChangePassNewBtn) {
  toggleChangePassNewBtn.addEventListener("click", () => {
    const inp = document.getElementById("change-pass-new");
    setPasswordFieldVisibility(
      "change-pass-new",
      "toggle-change-pass-new-btn",
      "change-pass-new-eye-icon",
      inp ? inp.type === "password" : false,
      "new password"
    );
  });
}

const toggleChangePassConfirmBtn = document.getElementById("toggle-change-pass-confirm-btn");
if (toggleChangePassConfirmBtn) {
  toggleChangePassConfirmBtn.addEventListener("click", () => {
    const inp = document.getElementById("change-pass-confirm");
    setPasswordFieldVisibility(
      "change-pass-confirm",
      "toggle-change-pass-confirm-btn",
      "change-pass-confirm-eye-icon",
      inp ? inp.type === "password" : false,
      "confirm password"
    );
  });
}

document.getElementById("change-pass-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  setChangePassError("");
  if (!ensureSessionForProfileModal() || !session || !session.userId || !session.sessionToken) {
    setChangePassError("Please sign in again before updating your password.");
    return;
  }
  const newPassword = document.getElementById("change-pass-new").value;
  const confirmEl = document.getElementById("change-pass-confirm");
  const confirmPassword = confirmEl ? confirmEl.value : newPassword;
  if (newPassword.length < 6) {
    const msg = "New password must be at least 6 characters.";
    setChangePassError(msg);
    notify("error", "Weak Password", msg);
    return;
  }
  if (newPassword !== confirmPassword) {
    const msg = "New password and confirm password must match.";
    setChangePassError(msg);
    notify("error", "Password Mismatch", msg);
    return;
  }
  const btn = document.getElementById("change-pass-submit-btn");
  btn.disabled = true;
  btn.textContent = "Updating...";
  try {
    const res = await apiPost({
      action: "update_password",
      userId: session.userId,
      sessionToken: session.sessionToken,
      newPassword
    });
    if (res && res.success) {
      setChangePassError("");
      closeChangePassModal();
      notify("success", "Password Updated", "Password updated. Please sign in with your new password.", 5000);
      logoutUser({ explicit: true, silentToast: true, skipRemoteLogout: true });
    } else {
      const isUnsupported =
        res &&
        (res.code === "UNSUPPORTED_ACTION" ||
          /temporarily unavailable|unsupported/i.test(String(res.message || "")));
      const errMsg = isUnsupported
        ? "Password update is not active on the live backend service yet. Deploy the latest backend script update and try again."
        : (res && res.message) || "Could not update password right now.";
      setChangePassError(errMsg);
      notify("error", "Update Failed", errMsg);
    }
  } catch (err) {
    const connMsg = getReadableBackendErrorMessage(err, "Unable to connect right now. Please try again.");
    setChangePassError(connMsg);
    notify("error", "Connection Error", connMsg);
  } finally {
    btn.disabled = false;
    btn.textContent = "Update Password";
  }
});

// Delete Account Flow (Firebase Auth Re-authentication: Password or Google Popup -> deleteUser)
let deleteAccountInFlight = false;

function clearDeleteAccountInputs() {
  const emailEl = document.getElementById("del-acct-email");
  const passEl = document.getElementById("del-acct-password");
  if (emailEl) emailEl.value = "";
  if (passEl) passEl.value = "";
  setPasswordFieldVisibility("del-acct-password", "toggle-del-acct-password-btn", "del-acct-password-eye-icon", false, "password");
}

function setDeleteAccountBusy(busy, isGoogleMode) {
  deleteAccountInFlight = Boolean(busy);
  const nextBtn = document.getElementById("del-acct-next-btn");
  const googleBtn = document.getElementById("del-acct-google-reauth-btn");
  const cancelBtn = document.getElementById("del-acct-cancel-btn");
  const backBtn = document.getElementById("profile-subpage-back-btn");
  const spinner = document.getElementById("del-acct-spinner");
  const label = document.getElementById("del-acct-confirm-label");
  const googleSpinner = document.getElementById("del-acct-google-spinner");
  const googleLabel = document.getElementById("del-acct-google-label");
  if (nextBtn) nextBtn.disabled = deleteAccountInFlight;
  if (googleBtn) googleBtn.disabled = deleteAccountInFlight;
  if (cancelBtn) cancelBtn.disabled = deleteAccountInFlight;
  if (backBtn) backBtn.disabled = deleteAccountInFlight;
  if (spinner) spinner.classList.toggle("hidden", !deleteAccountInFlight || Boolean(isGoogleMode));
  if (label) label.textContent = deleteAccountInFlight && !isGoogleMode ? "Deleting..." : "Verify & Delete Account";
  if (googleSpinner) googleSpinner.classList.toggle("hidden", !deleteAccountInFlight || !isGoogleMode);
  if (googleLabel) googleLabel.textContent = deleteAccountInFlight && isGoogleMode ? "Verifying & Deleting..." : "Verify with Google & Delete Account";
}

function setDeleteAccountConfirmBusy(busy) {
  setDeleteAccountBusy(busy, false);
}

function syncDeleteAccountProviderUI() {
  const info =
    window.NoteVaultBackend && typeof window.NoteVaultBackend.getCurrentAuthProviderInfo === "function"
      ? window.NoteVaultBackend.getCurrentAuthProviderInfo()
      : { hasFirebaseUser: false, isGoogle: false, hasPassword: false };
  const useGoogle = Boolean(info.hasFirebaseUser && info.isGoogle && !info.hasPassword);

  const emailFields = document.getElementById("del-acct-email-fields");
  const googlePanel = document.getElementById("del-acct-google-reauth-panel");
  const googleEmailEl = document.getElementById("del-acct-google-email");
  const submitBtn = document.getElementById("del-acct-next-btn");
  const googleBtn = document.getElementById("del-acct-google-reauth-btn");

  if (emailFields) emailFields.classList.toggle("hidden", useGoogle);
  if (googlePanel) googlePanel.classList.toggle("hidden", !useGoogle);
  if (googleEmailEl && session) googleEmailEl.textContent = session.email || info.email || "your account";
  if (submitBtn) submitBtn.classList.toggle("hidden", useGoogle);
  if (googleBtn) googleBtn.classList.toggle("hidden", !useGoogle);
  return useGoogle;
}

function openDeleteAccountModal() {
  if (!ensureSessionForProfileModal()) return;
  clearDeleteAccountInputs();
  const useGoogle = syncDeleteAccountProviderUI();
  setDeleteAccountBusy(false, useGoogle);
  showProfileSubpage("delete-account-modal", "Delete Account");
  if (!useGoogle) {
    const emailEl = document.getElementById("del-acct-email");
    if (emailEl) {
      if (session && session.email) emailEl.value = session.email;
      try {
        const passEl = document.getElementById("del-acct-password");
        (emailEl.value && passEl ? passEl : emailEl).focus();
      } catch (_) {}
    }
  }
}

function closeDeleteAccountModals(force) {
  if (deleteAccountInFlight && !force) return;
  const wasDeleteSubpage = activeProfileSubpage === "delete-account-modal";
  setDeleteAccountBusy(false, false);
  clearDeleteAccountInputs();
  if (wasDeleteSubpage) {
    showProfileSubpage("");
  } else {
    const step1 = document.getElementById("delete-account-modal");
    if (step1) step1.classList.add("hidden");
  }
}

const profileDeleteAccountBtn = document.getElementById("profile-delete-account-btn");
if (profileDeleteAccountBtn) profileDeleteAccountBtn.addEventListener("click", openDeleteAccountModal);

const delAcctCancelBtn = document.getElementById("del-acct-cancel-btn");
if (delAcctCancelBtn) delAcctCancelBtn.addEventListener("click", () => closeDeleteAccountModals());

const toggleDelAcctPasswordBtn = document.getElementById("toggle-del-acct-password-btn");
if (toggleDelAcctPasswordBtn) {
  toggleDelAcctPasswordBtn.addEventListener("click", () => {
    const inp = document.getElementById("del-acct-password");
    setPasswordFieldVisibility(
      "del-acct-password",
      "toggle-del-acct-password-btn",
      "del-acct-password-eye-icon",
      inp ? inp.type === "password" : false,
      "password"
    );
  });
}

async function performVerifiedAccountDeletion(opts) {
  if (!session || deleteAccountInFlight) return;
  const options = opts || {};
  const useGoogle = options.method === "google";
  const activeUserId = session.userId;
  const activeToken = session.sessionToken;

  setDeleteAccountBusy(true, useGoogle);
  try {
    const backend =
      window.NoteVaultBackend && typeof window.NoteVaultBackend.reauthenticateAndDeleteAccount === "function"
        ? window.NoteVaultBackend
        : await ensureFirestoreBackend();

    const prevPrefsForDelete = loadProfilePrefs(activeUserId);
    const avatarDriveFileId = getAvatarDriveFileIdCandidate(
      session.avatarUrl || prevPrefsForDelete.avatarUrl || "",
      session.avatarDriveFileId || prevPrefsForDelete.avatarDriveFileId || ""
    );

    const res = await backend.reauthenticateAndDeleteAccount({
      userId: activeUserId,
      sessionToken: activeToken,
      email: options.email || session.email || "",
      password: options.password || "",
      method: useGoogle ? "google" : "password",
      avatarDriveFileId
    });

    if (res && res.success) {
      safeStorage.remove("sheetkeep_cache_" + activeUserId);
      safeStorage.remove("sheetkeep_pins_" + activeUserId);
      safeStorage.remove("sheetkeep_reminders_" + activeUserId);
      safeStorage.remove("sheetkeep_fired_reminders_" + activeUserId);
      closeDeleteAccountModals(true);
      await logoutUser({ explicit: true, silentToast: true, skipRemoteLogout: true });
      notify("success", "Account Deleted", "Your account and all saved data have been permanently deleted.", 6000);
    } else if (res && res.code === "UNAUTHORIZED") {
      closeDeleteAccountModals(true);
      await logoutUser({ explicit: true, silentToast: true, skipRemoteLogout: true });
      notify("error", "Session Expired", "Please sign in again before deleting your account.", 5000);
    } else {
      setDeleteAccountBusy(false, useGoogle);
      if (!useGoogle) {
        const passEl = document.getElementById("del-acct-password");
        if (passEl) {
          passEl.value = "";
          passEl.focus();
        }
      }
      notify("error", "Verification Failed", (res && res.message) || "Could not verify your identity to delete this account.", 5000);
    }
  } catch (err) {
    setDeleteAccountBusy(false, useGoogle);
    notify("error", "Account Deletion Error", getReadableBackendErrorMessage(err, "Unable to connect right now. Please try again."));
  }
}

const deleteAccountForm = document.getElementById("delete-account-form");
if (deleteAccountForm) {
  deleteAccountForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!session || deleteAccountInFlight) return;
    const email = (document.getElementById("del-acct-email")?.value || "").trim();
    const password = document.getElementById("del-acct-password")?.value || "";

    if (!email) {
      notify("error", "Required Field", "Enter your email or username.");
      document.getElementById("del-acct-email")?.focus();
      return;
    }
    const idMatches =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.matchesSignedInIdentifier === "function"
        ? window.SheetKeepUtils.matchesSignedInIdentifier(session, email)
        : email.toLowerCase() === String(session.email || "").trim().toLowerCase();
    if (!idMatches) {
      notify("error", "Account Mismatch", "Email or username does not match your signed-in account.");
      document.getElementById("del-acct-email")?.focus();
      return;
    }
    if (!password) {
      notify("error", "Required Field", "Enter your current password.");
      document.getElementById("del-acct-password")?.focus();
      return;
    }

    await performVerifiedAccountDeletion({ email, password, method: "password" });
  });
}

const delAcctGoogleReauthBtn = document.getElementById("del-acct-google-reauth-btn");
if (delAcctGoogleReauthBtn) {
  delAcctGoogleReauthBtn.addEventListener("click", async () => {
    await performVerifiedAccountDeletion({ method: "google" });
  });
}

// Profile Quick-Action Copy Email/Username Button
let profileCopyResetTimer = null;
const profileCopyEmailBtn = document.getElementById("profile-copy-email-btn");
if (profileCopyEmailBtn) {
  profileCopyEmailBtn.addEventListener("click", async () => {
    const emailInput = document.getElementById("profile-field-email");
    const valueToCopy = ((emailInput && emailInput.value) || (session && session.email) || "").trim();
    if (!valueToCopy) {
      notify("error", "Nothing to Copy", "No email address or username is available.");
      return;
    }
    const ok = await copyTextFallback(valueToCopy);
    const labelEl = document.getElementById("profile-copy-email-label");
    const iconEl = document.getElementById("profile-copy-email-icon");
    if (ok) {
      profileCopyEmailBtn.dataset.copied = "true";
      if (labelEl) labelEl.textContent = "Copied";
      if (iconEl) {
        iconEl.innerHTML = '<polyline points="20 6 9 17 4 12"/>';
      }
      if (profileCopyResetTimer) clearTimeout(profileCopyResetTimer);
      profileCopyResetTimer = setTimeout(() => {
        profileCopyEmailBtn.dataset.copied = "false";
        if (labelEl) labelEl.textContent = "Copy";
        if (iconEl) {
          iconEl.innerHTML = '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
        }
        profileCopyResetTimer = null;
      }, 2000);
      notify("success", "Copied", "Email address or username copied to clipboard.", 2400);
    } else {
      notify("error", "Copy Failed", "Could not copy right now. Please select and copy manually.");
    }
  });
}

// Inline Sub-Page Back Button, Avatar Upload & Account Forms

const profileSubpageBackBtn = document.getElementById("profile-subpage-back-btn");
if (profileSubpageBackBtn) {
  profileSubpageBackBtn.addEventListener("click", () => {
    closeAllProfileSubpages();
  });
}

const profileAvatarBtn = document.getElementById("profile-avatar-btn");
const profileAvatarInput = document.getElementById("profile-avatar-input");
const profileAvatarCameraInput = document.getElementById("profile-avatar-camera-input");
const profileAvatarSheet = document.getElementById("profile-avatar-sheet");
const avatarSheetCloseBtn = document.getElementById("avatar-sheet-close-btn");
const avatarSheetDeleteBtn = document.getElementById("avatar-sheet-delete-btn");
const avatarSheetCameraBtn = document.getElementById("avatar-sheet-camera-btn");
const avatarSheetGalleryBtn = document.getElementById("avatar-sheet-gallery-btn");

function hasCurrentProfileAvatar() {
  if (!session || !session.userId) return false;
  if (session.avatarRemoved === true) return false;
  if (typeof session.avatarUrl === "string") {
    return Boolean(getSafeImageSrc(session.avatarUrl));
  }
  const prefs = loadProfilePrefs(session.userId);
  if (prefs.avatarRemoved === true) return false;
  return Boolean(getSafeImageSrc(prefs.avatarUrl || prefs.avatarDataUrl || ""));
}

function openProfileAvatarSheet() {
  if (!ensureSessionForProfileModal() || !profileAvatarSheet) return;
  if (avatarSheetDeleteBtn) {
    avatarSheetDeleteBtn.disabled = !hasCurrentProfileAvatar();
    avatarSheetDeleteBtn.title = avatarSheetDeleteBtn.disabled ? "No profile photo" : "Remove profile picture";
  }
  profileAvatarSheet.classList.remove("hidden");
  if (avatarSheetCloseBtn) {
    try { avatarSheetCloseBtn.focus(); } catch (_) {}
  }
}

function closeProfileAvatarSheet() {
  if (profileAvatarSheet) profileAvatarSheet.classList.add("hidden");
}

const avatarCropModal = document.getElementById("avatar-crop-modal");
const avatarCropStage = document.getElementById("avatar-crop-stage");
const avatarCropCircle = document.getElementById("avatar-crop-circle");
const avatarCropImg = document.getElementById("avatar-crop-img");
const avatarCropCloseBtn = document.getElementById("avatar-crop-close-btn");
const avatarCropCancelBtn = document.getElementById("avatar-crop-cancel-btn");
const avatarCropSaveBtn = document.getElementById("avatar-crop-save-btn");
const avatarCropZoomSlider = document.getElementById("avatar-crop-zoom-slider");
const avatarCropZoomOutBtn = document.getElementById("avatar-crop-zoom-out");
const avatarCropZoomInBtn = document.getElementById("avatar-crop-zoom-in");

const AVATAR_CROP_OUTPUT_SIZE = 300;
const AVATAR_CROP_MIN_ZOOM = 1;
const AVATAR_CROP_MAX_ZOOM = 3;

const avatarCropState = {
  objectUrl: "",
  fileName: "profile-photo.jpg",
  naturalWidth: 0,
  naturalHeight: 0,
  frameSize: 260,
  baseScale: 1,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  uploading: false,
  pointers: new Map(),
  lastPanPoint: null,
  lastPinchDist: 0
};

function getAvatarCropFrameSize() {
  if (avatarCropCircle) {
    const rect = avatarCropCircle.getBoundingClientRect();
    if (rect && rect.width > 20) return rect.width;
  }
  if (avatarCropStage) {
    const rect = avatarCropStage.getBoundingClientRect();
    if (rect && rect.width > 20) return rect.width * 0.84;
  }
  return 260;
}

function getAvatarCropHelpers() {
  const utils = window.SheetKeepUtils || {};
  return {
    coverScale:
      typeof utils.computeAvatarCoverScale === "function"
        ? utils.computeAvatarCoverScale
        : (w, h, f) => f / Math.max(1, Math.min(w, h)),
    clampOffset:
      typeof utils.clampAvatarCropOffset === "function"
        ? utils.clampAvatarCropOffset
        : (x, y, w, h, s, f) => {
            const mx = Math.max(0, (w * s - f) / 2);
            const my = Math.max(0, (h * s - f) / 2);
            return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
          },
    sourceRect:
      typeof utils.computeAvatarCropSourceRect === "function"
        ? utils.computeAvatarCropSourceRect
        : (w, h, s, x, y, f) => {
            const side = Math.min(w, h, f / Math.max(0.0001, s));
            const cx = w / 2 - x / s;
            const cy = h / 2 - y / s;
            return {
              sx: Math.max(0, Math.min(w - side, cx - side / 2)),
              sy: Math.max(0, Math.min(h - side, cy - side / 2)),
              sw: side,
              sh: side
            };
          },
    pinchZoom:
      typeof utils.computeAvatarPinchZoom === "function"
        ? utils.computeAvatarPinchZoom
        : (cur, p, n, lo, hi) => Math.max(lo, Math.min(hi, p > 0 ? cur * (n / p) : cur))
  };
}

function updateAvatarCropTransform() {
  if (!avatarCropImg || !avatarCropState.naturalWidth || !avatarCropState.naturalHeight) return;
  const helpers = getAvatarCropHelpers();
  avatarCropState.frameSize = getAvatarCropFrameSize();
  avatarCropState.baseScale = helpers.coverScale(
    avatarCropState.naturalWidth,
    avatarCropState.naturalHeight,
    avatarCropState.frameSize
  );
  const scale = avatarCropState.baseScale * avatarCropState.zoom;
  const clamped = helpers.clampOffset(
    avatarCropState.offsetX,
    avatarCropState.offsetY,
    avatarCropState.naturalWidth,
    avatarCropState.naturalHeight,
    scale,
    avatarCropState.frameSize
  );
  avatarCropState.offsetX = clamped.x;
  avatarCropState.offsetY = clamped.y;

  avatarCropImg.style.width = avatarCropState.naturalWidth + "px";
  avatarCropImg.style.height = avatarCropState.naturalHeight + "px";
  avatarCropImg.style.transform =
    "translate(-50%, -50%) translate3d(" +
    clamped.x.toFixed(2) +
    "px, " +
    clamped.y.toFixed(2) +
    "px, 0) scale(" +
    scale.toFixed(5) +
    ")";

  if (avatarCropZoomSlider) {
    avatarCropZoomSlider.value = String(avatarCropState.zoom.toFixed(2));
  }
  if (avatarCropZoomOutBtn) {
    avatarCropZoomOutBtn.disabled = avatarCropState.uploading || avatarCropState.zoom <= AVATAR_CROP_MIN_ZOOM + 0.005;
  }
  if (avatarCropZoomInBtn) {
    avatarCropZoomInBtn.disabled = avatarCropState.uploading || avatarCropState.zoom >= AVATAR_CROP_MAX_ZOOM - 0.005;
  }
}

function setAvatarCropZoom(nextZoom) {
  const clampedZoom = Math.max(AVATAR_CROP_MIN_ZOOM, Math.min(AVATAR_CROP_MAX_ZOOM, Number(nextZoom) || 1));
  avatarCropState.zoom = clampedZoom;
  updateAvatarCropTransform();
}

function setAvatarCropBusy(busy) {
  avatarCropState.uploading = Boolean(busy);
  if (avatarCropSaveBtn) {
    avatarCropSaveBtn.disabled = avatarCropState.uploading;
    avatarCropSaveBtn.textContent = avatarCropState.uploading ? "Saving..." : "Save Photo";
  }
  if (avatarCropCancelBtn) avatarCropCancelBtn.disabled = avatarCropState.uploading;
  if (avatarCropCloseBtn) avatarCropCloseBtn.disabled = avatarCropState.uploading;
  if (avatarCropZoomSlider) avatarCropZoomSlider.disabled = avatarCropState.uploading;
  if (avatarCropZoomOutBtn) {
    avatarCropZoomOutBtn.disabled = avatarCropState.uploading || avatarCropState.zoom <= AVATAR_CROP_MIN_ZOOM + 0.005;
  }
  if (avatarCropZoomInBtn) {
    avatarCropZoomInBtn.disabled = avatarCropState.uploading || avatarCropState.zoom >= AVATAR_CROP_MAX_ZOOM - 0.005;
  }
}

function closeAvatarCropModal(force) {
  if (avatarCropState.uploading && !force) return;
  if (avatarCropModal) avatarCropModal.classList.add("hidden");
  avatarCropState.pointers.clear();
  avatarCropState.lastPanPoint = null;
  avatarCropState.lastPinchDist = 0;
  if (avatarCropImg) {
    avatarCropImg.removeAttribute("src");
    avatarCropImg.style.transform = "";
  }
  if (avatarCropState.objectUrl) {
    try { URL.revokeObjectURL(avatarCropState.objectUrl); } catch (_) {}
    avatarCropState.objectUrl = "";
  }
  avatarCropState.naturalWidth = 0;
  avatarCropState.naturalHeight = 0;
  avatarCropState.zoom = 1;
  avatarCropState.offsetX = 0;
  avatarCropState.offsetY = 0;
  setAvatarCropBusy(false);
}

function openAvatarCropModal(file) {
  if (!avatarCropModal || !avatarCropImg || !file) return;
  closeAvatarCropModal(true);

  const rawName = String(file.name || "profile-photo").replace(/\.[^.]+$/, "");
  avatarCropState.fileName = (rawName || "profile-photo") + ".jpg";
  avatarCropState.zoom = 1;
  avatarCropState.offsetX = 0;
  avatarCropState.offsetY = 0;

  let nextUrl = "";
  try {
    nextUrl = URL.createObjectURL(file);
  } catch (err) {
    notify("error", "Invalid Image", "Unable to open the selected image.");
    return;
  }
  avatarCropState.objectUrl = nextUrl;

  avatarCropImg.onload = () => {
    if (avatarCropState.objectUrl !== nextUrl) return;
    avatarCropState.naturalWidth = avatarCropImg.naturalWidth || 0;
    avatarCropState.naturalHeight = avatarCropImg.naturalHeight || 0;
    if (!avatarCropState.naturalWidth || !avatarCropState.naturalHeight) {
      closeAvatarCropModal(true);
      notify("error", "Invalid Image", "Please select a valid image file.");
      return;
    }
    avatarCropModal.classList.remove("hidden");
    setAvatarCropBusy(false);
    updateAvatarCropTransform();
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(updateAvatarCropTransform);
    }
    if (avatarCropCloseBtn) {
      try { avatarCropCloseBtn.focus(); } catch (_) {}
    }
  };

  avatarCropImg.onerror = () => {
    if (avatarCropState.objectUrl !== nextUrl) return;
    closeAvatarCropModal(true);
    notify("error", "Invalid Image", "Could not load that image. Please try another photo.");
  };

  avatarCropImg.src = nextUrl;
}

function buildCroppedAvatarPayload() {
  if (!avatarCropImg || !avatarCropState.naturalWidth || !avatarCropState.naturalHeight) {
    throw new Error("Image is not ready yet.");
  }
  const helpers = getAvatarCropHelpers();
  const frameSize = getAvatarCropFrameSize();
  const baseScale = helpers.coverScale(avatarCropState.naturalWidth, avatarCropState.naturalHeight, frameSize);
  const scale = baseScale * avatarCropState.zoom;
  const rect = helpers.sourceRect(
    avatarCropState.naturalWidth,
    avatarCropState.naturalHeight,
    scale,
    avatarCropState.offsetX,
    avatarCropState.offsetY,
    frameSize
  );

  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_CROP_OUTPUT_SIZE;
  canvas.height = AVATAR_CROP_OUTPUT_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to crop image on this browser.");

  ctx.fillStyle = isLightMode() ? "#FFFFFF" : "#151B2B";
  ctx.fillRect(0, 0, AVATAR_CROP_OUTPUT_SIZE, AVATAR_CROP_OUTPUT_SIZE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    avatarCropImg,
    rect.sx,
    rect.sy,
    rect.sw,
    rect.sh,
    0,
    0,
    AVATAR_CROP_OUTPUT_SIZE,
    AVATAR_CROP_OUTPUT_SIZE
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not process this image."));
          return;
        }
        resolve({
          blob,
          name: avatarCropState.fileName || "profile-photo.jpg",
          width: AVATAR_CROP_OUTPUT_SIZE,
          height: AVATAR_CROP_OUTPUT_SIZE,
          mimeType: blob.type || "image/jpeg"
        });
      },
      "image/jpeg",
      0.9
    );
  });
}

async function saveCroppedAvatar() {
  if (!session || avatarCropState.uploading) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    notify("error", "You're Offline", "Reconnect to the internet to save your profile photo.");
    return;
  }
  if (!window.SheetKeepDrive || typeof window.SheetKeepDrive.uploadFileToDrive !== "function") {
    notify("error", "Upload Unavailable", "Photo storage module is not ready yet. Please reload and try again.");
    return;
  }
  setAvatarCropBusy(true);
  if (profileAvatarBtn) profileAvatarBtn.disabled = true;
  notify("info", "Uploading...", "Uploading your profile photo.", 3000);
  try {
    const startAvatarEpoch = avatarMutationEpoch;
    const prevSessionAvatarUrl = session.avatarUrl || "";
    const prevSessionDriveFileId = session.avatarDriveFileId || "";
    const prevSessionAvatarRemoved = session.avatarRemoved === true;
    const prevPrefs = loadProfilePrefs(session.userId);
    const prevDriveFileId = getAvatarDriveFileIdCandidate(
      prevSessionAvatarUrl || prevPrefs.avatarUrl || "",
      prevSessionDriveFileId || prevPrefs.avatarDriveFileId || ""
    );
    const cropped = await buildCroppedAvatarPayload();
    const driveUploaded = await window.SheetKeepDrive.uploadFileToDrive(cropped.blob, {
      userId: session.userId,
      sessionToken: session.sessionToken,
      name: "profile-" + (session.userId || "user") + "-" + Date.now() + ".jpg",
      mimeType: cropped.mimeType || "image/jpeg"
    });
    const nextDriveFileId = String((driveUploaded && (driveUploaded.fileId || driveUploaded.driveFileId)) || "").trim();
    if (!nextDriveFileId) {
      throw new Error("Could not save profile photo to cloud storage.");
    }

    // Abort commit if user deleted or replaced avatar while this upload was in flight
    if (avatarMutationEpoch !== startAvatarEpoch) {
      if (typeof window.SheetKeepDrive.deleteDriveFile === "function") {
        window.SheetKeepDrive.deleteDriveFile(nextDriveFileId, {
          userId: session.userId,
          sessionToken: session.sessionToken,
          keepTombstoneOnError: true
        }).catch(() => {});
      }
      setAvatarCropBusy(false);
      return;
    }

    const avatarUrl =
      (driveUploaded && typeof driveUploaded.url === "string" && driveUploaded.url.trim()) ||
      `https://lh3.googleusercontent.com/d/${encodeURIComponent(nextDriveFileId)}`;

    // Commit immediately to UI using cached blob object URL so there is zero loading delay or flicker
    const commitEpoch = avatarMutationEpoch + 1;
    avatarMutationEpoch = commitEpoch;
    if (
      prevDriveFileId &&
      prevDriveFileId !== nextDriveFileId &&
      typeof window.SheetKeepDrive.markFileDeleted === "function"
    ) {
      window.SheetKeepDrive.markFileDeleted(prevDriveFileId);
    }
    session.avatarUrl = avatarUrl;
    session.avatarDriveFileId = nextDriveFileId;
    session.avatarRemoved = false;
    persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
    persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
    const nextPrefs = Object.assign({}, prevPrefs, { avatarUrl, avatarDriveFileId: nextDriveFileId });
    delete nextPrefs.avatarRemoved;
    delete nextPrefs.avatarDataUrl;
    saveProfilePrefs(session.userId, nextPrefs);
    syncProfileIdentityUI();
    closeAvatarCropModal(true);

    const saveRes = await apiPost({
      action: "set_avatar",
      userId: session.userId,
      sessionToken: session.sessionToken,
      avatarUrl,
      avatarDriveFileId: nextDriveFileId
    });
    if (!saveRes || !saveRes.success) {
      if (avatarMutationEpoch === commitEpoch && session) {
        session.avatarUrl = prevSessionAvatarUrl;
        session.avatarDriveFileId = prevSessionDriveFileId;
        session.avatarRemoved = prevSessionAvatarRemoved;
        if (prevDriveFileId && typeof window.SheetKeepDrive.clearDeletedMarker === "function") {
          window.SheetKeepDrive.clearDeletedMarker(prevDriveFileId);
        }
        if (typeof window.SheetKeepDrive.revokeCachedObjectUrl === "function") {
          window.SheetKeepDrive.revokeCachedObjectUrl(nextDriveFileId);
        }
        saveProfilePrefs(session.userId, prevPrefs);
        persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
        persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
        syncProfileIdentityUI();
      }
      if (typeof window.SheetKeepDrive.deleteDriveFile === "function") {
        window.SheetKeepDrive.deleteDriveFile(nextDriveFileId, {
          userId: session.userId,
          sessionToken: session.sessionToken,
          keepTombstoneOnError: true
        }).catch(() => {});
      }
      throw new Error((saveRes && saveRes.message) || "Could not update profile photo.");
    }

    if (
      prevDriveFileId &&
      prevDriveFileId !== nextDriveFileId &&
      typeof window.SheetKeepDrive.deleteDriveFile === "function"
    ) {
      window.SheetKeepDrive.deleteDriveFile(prevDriveFileId, {
        userId: session.userId,
        sessionToken: session.sessionToken,
        keepTombstoneOnError: true
      }).catch((driveErr) => {
        console.warn("[AvatarUpload] Old cloud avatar cleanup skipped:", driveErr);
      });
    }
    notify("success", "Saved successfully!", "Your profile photo has been uploaded and updated.");
  } catch (err) {
    setAvatarCropBusy(false);
    console.error("[AvatarUpload] Failed to upload avatar:", err);
    notify("error", "Upload Failed", formatUploadErrorForUi(err));
  } finally {
    if (profileAvatarBtn) profileAvatarBtn.disabled = false;
  }
}

function getPointerDistance(p1, p2) {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

if (avatarCropStage) {
  avatarCropStage.addEventListener("pointerdown", (e) => {
    if (avatarCropState.uploading) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    try { avatarCropStage.setPointerCapture(e.pointerId); } catch (_) {}
    avatarCropState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (avatarCropState.pointers.size === 1) {
      avatarCropState.lastPanPoint = { x: e.clientX, y: e.clientY };
      avatarCropState.lastPinchDist = 0;
    } else if (avatarCropState.pointers.size === 2) {
      const pts = Array.from(avatarCropState.pointers.values());
      avatarCropState.lastPinchDist = getPointerDistance(pts[0], pts[1]);
      avatarCropState.lastPanPoint = null;
    }
  });

  avatarCropStage.addEventListener("pointermove", (e) => {
    if (!avatarCropState.pointers.has(e.pointerId) || avatarCropState.uploading) return;
    avatarCropState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (avatarCropState.pointers.size === 2) {
      const pts = Array.from(avatarCropState.pointers.values());
      const dist = getPointerDistance(pts[0], pts[1]);
      if (avatarCropState.lastPinchDist > 0 && dist > 0) {
        const helpers = getAvatarCropHelpers();
        avatarCropState.zoom = helpers.pinchZoom(
          avatarCropState.zoom,
          avatarCropState.lastPinchDist,
          dist,
          AVATAR_CROP_MIN_ZOOM,
          AVATAR_CROP_MAX_ZOOM
        );
        updateAvatarCropTransform();
      }
      avatarCropState.lastPinchDist = dist;
    } else if (avatarCropState.pointers.size === 1 && avatarCropState.lastPanPoint) {
      const dx = e.clientX - avatarCropState.lastPanPoint.x;
      const dy = e.clientY - avatarCropState.lastPanPoint.y;
      avatarCropState.offsetX += dx;
      avatarCropState.offsetY += dy;
      avatarCropState.lastPanPoint = { x: e.clientX, y: e.clientY };
      updateAvatarCropTransform();
    }
  });

  const endCropPointer = (e) => {
    avatarCropState.pointers.delete(e.pointerId);
    if (avatarCropState.pointers.size === 1) {
      const remaining = Array.from(avatarCropState.pointers.values())[0];
      avatarCropState.lastPanPoint = { x: remaining.x, y: remaining.y };
      avatarCropState.lastPinchDist = 0;
    } else if (avatarCropState.pointers.size === 0) {
      avatarCropState.lastPanPoint = null;
      avatarCropState.lastPinchDist = 0;
    }
  };
  avatarCropStage.addEventListener("pointerup", endCropPointer);
  avatarCropStage.addEventListener("pointercancel", endCropPointer);

  avatarCropStage.addEventListener("wheel", (e) => {
    if (avatarCropState.uploading) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setAvatarCropZoom(avatarCropState.zoom + delta);
  }, { passive: false });

  avatarCropStage.addEventListener("dblclick", () => {
    if (avatarCropState.uploading) return;
    setAvatarCropZoom(avatarCropState.zoom > 1.25 ? 1 : 1.75);
  });
}

if (avatarCropZoomSlider) {
  avatarCropZoomSlider.addEventListener("input", () => {
    if (avatarCropState.uploading) return;
    setAvatarCropZoom(avatarCropZoomSlider.value);
  });
}
if (avatarCropZoomOutBtn) {
  avatarCropZoomOutBtn.addEventListener("click", () => {
    if (avatarCropState.uploading) return;
    setAvatarCropZoom(avatarCropState.zoom - 0.15);
  });
}
if (avatarCropZoomInBtn) {
  avatarCropZoomInBtn.addEventListener("click", () => {
    if (avatarCropState.uploading) return;
    setAvatarCropZoom(avatarCropState.zoom + 0.15);
  });
}
if (avatarCropCloseBtn) {
  avatarCropCloseBtn.addEventListener("click", () => closeAvatarCropModal(false));
}
if (avatarCropCancelBtn) {
  avatarCropCancelBtn.addEventListener("click", () => closeAvatarCropModal(false));
}
if (avatarCropSaveBtn) {
  avatarCropSaveBtn.addEventListener("click", saveCroppedAvatar);
}
if (avatarCropModal) {
  avatarCropModal.addEventListener("click", (e) => {
    if (e.target === avatarCropModal) closeAvatarCropModal(false);
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && avatarCropModal && !avatarCropModal.classList.contains("hidden")) {
    closeAvatarCropModal(false);
  }
});
window.addEventListener("resize", () => {
  if (avatarCropModal && !avatarCropModal.classList.contains("hidden")) {
    updateAvatarCropTransform();
  }
});

function handleAvatarFileSelected(file) {
  if (!session || !file) return;
  if (!file.type || !file.type.startsWith("image/")) {
    notify("error", "Invalid Image", "Please select a valid image file.");
    return;
  }
  openAvatarCropModal(file);
}

async function handleRemoveProfileAvatar() {
  if (!ensureSessionForProfileModal()) return;
  if (!hasCurrentProfileAvatar()) {
    closeProfileAvatarSheet();
    return;
  }
  const prevSessionAvatarUrl = session.avatarUrl || "";
  const prevSessionDriveFileId = session.avatarDriveFileId || "";
  const prevSessionAvatarRemoved = session.avatarRemoved === true;
  const prevPrefs = loadProfilePrefs(session.userId);
  const localDriveFileId =
    getAvatarDriveFileIdCandidate(prevSessionAvatarUrl, prevSessionDriveFileId || prevPrefs.avatarDriveFileId) ||
    getAvatarDriveFileIdCandidate(prevPrefs.avatarUrl || prevPrefs.avatarDataUrl || "", "");
  const nextPrefs = Object.assign({}, prevPrefs, { avatarRemoved: true });
  delete nextPrefs.avatarUrl;
  delete nextPrefs.avatarDataUrl;
  delete nextPrefs.avatarDriveFileId;

  const prevAvatarEpoch = avatarMutationEpoch;
  const myAvatarEpoch = prevAvatarEpoch + 1;
  avatarMutationEpoch = myAvatarEpoch;

  if (avatarSheetDeleteBtn) avatarSheetDeleteBtn.disabled = true;
  closeProfileAvatarSheet();

  // Immediately invalidate cached blob & block in-flight fetches for the removed photo
  if (
    localDriveFileId &&
    window.SheetKeepDrive &&
    typeof window.SheetKeepDrive.markFileDeleted === "function"
  ) {
    window.SheetKeepDrive.markFileDeleted(localDriveFileId);
  }

  // Optimistically clear immediately so UI, cookie, and in-flight syncs stay cleared
  session.avatarUrl = "";
  session.avatarDriveFileId = "";
  session.avatarRemoved = true;
  saveProfilePrefs(session.userId, nextPrefs);
  persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
  persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
  syncProfileIdentityUI();

  const restorePreviousAvatarIfCurrent = () => {
    if (avatarMutationEpoch !== myAvatarEpoch || !session) return;
    avatarMutationEpoch = prevAvatarEpoch;
    if (
      localDriveFileId &&
      window.SheetKeepDrive &&
      typeof window.SheetKeepDrive.clearDeletedMarker === "function"
    ) {
      window.SheetKeepDrive.clearDeletedMarker(localDriveFileId);
    }
    session.avatarUrl = prevSessionAvatarUrl;
    session.avatarDriveFileId = prevSessionDriveFileId;
    session.avatarRemoved = prevSessionAvatarRemoved;
    saveProfilePrefs(session.userId, prevPrefs);
    persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
    persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
    syncProfileIdentityUI();
  };

  try {
    let driveDeleteWarning = "";
    if (
      localDriveFileId &&
      window.SheetKeepDrive &&
      typeof window.SheetKeepDrive.deleteDriveFile === "function"
    ) {
      try {
        // Call server /api/delete while Firestore still holds sessionToken & avatarDriveFileId for ownership check
        await window.SheetKeepDrive.deleteDriveFile(localDriveFileId, {
          userId: session.userId,
          sessionToken: session.sessionToken,
          keepTombstoneOnError: true
        });
      } catch (driveErr) {
        driveDeleteWarning = (driveErr && driveErr.message) || "Stored file could not be deleted right now.";
        console.warn("[AvatarRemove] Server storage delete skipped:", driveDeleteWarning);
      }
    }

    const res = await apiPost({
      action: "remove_avatar",
      userId: session.userId,
      sessionToken: session.sessionToken,
      fileId: localDriveFileId,
      avatarDriveFileId: localDriveFileId
    });
    if (!res || !res.success) {
      restorePreviousAvatarIfCurrent();
      console.error("[AvatarRemove] Failed:", res && res.message);
      notify("error", "Remove Failed", "Could not remove photo. Please try again.");
      return;
    }

    if (avatarMutationEpoch !== myAvatarEpoch || !session) {
      return;
    }
    session.avatarUrl = "";
    session.avatarDriveFileId = "";
    session.avatarRemoved = true;
    persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
    persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
    saveProfilePrefs(session.userId, nextPrefs);
    syncProfileIdentityUI();

    const targetDriveFileId =
      (res.data && typeof res.data.removedDriveFileId === "string" && res.data.removedDriveFileId.trim()) ||
      "";
    if (targetDriveFileId && targetDriveFileId !== localDriveFileId) {
      if (window.SheetKeepDrive && typeof window.SheetKeepDrive.markFileDeleted === "function") {
        window.SheetKeepDrive.markFileDeleted(targetDriveFileId);
      }
      if (window.SheetKeepDrive && typeof window.SheetKeepDrive.deleteDriveFile === "function") {
        try {
          await window.SheetKeepDrive.deleteDriveFile(targetDriveFileId, {
            userId: session.userId,
            sessionToken: session.sessionToken,
            keepTombstoneOnError: true
          });
          driveDeleteWarning = "";
        } catch (driveErr) {
          driveDeleteWarning = (driveErr && driveErr.message) || "Stored file could not be deleted right now.";
        }
      }
    }

    if (driveDeleteWarning) {
      notify("warning", "Photo Cleared", "Removed from your profile, but the stored copy could not be deleted right now.");
    } else {
      notify("success", "Removed", "Profile photo permanently deleted.");
    }
  } catch (err) {
    console.error("[AvatarRemove] Request error:", err);
    restorePreviousAvatarIfCurrent();
    notify("error", "Remove Failed", "Something went wrong. Please try again.");
  } finally {
    if (avatarSheetDeleteBtn) {
      avatarSheetDeleteBtn.disabled = !hasCurrentProfileAvatar();
    }
  }
}

if (profileAvatarBtn) {
  profileAvatarBtn.addEventListener("click", () => {
    openProfileAvatarSheet();
  });
}
if (avatarSheetCloseBtn) {
  avatarSheetCloseBtn.addEventListener("click", closeProfileAvatarSheet);
}
if (profileAvatarSheet) {
  profileAvatarSheet.addEventListener("click", (e) => {
    if (e.target === profileAvatarSheet) closeProfileAvatarSheet();
  });
}
if (avatarSheetCameraBtn) {
  avatarSheetCameraBtn.addEventListener("click", () => {
    if (!ensureSessionForProfileModal()) return;
    closeProfileAvatarSheet();
    if (profileAvatarCameraInput) profileAvatarCameraInput.click();
    else if (profileAvatarInput) profileAvatarInput.click();
  });
}
if (avatarSheetGalleryBtn) {
  avatarSheetGalleryBtn.addEventListener("click", () => {
    if (!ensureSessionForProfileModal()) return;
    closeProfileAvatarSheet();
    if (profileAvatarInput) profileAvatarInput.click();
  });
}
if (avatarSheetDeleteBtn) {
  avatarSheetDeleteBtn.addEventListener("click", handleRemoveProfileAvatar);
}
if (profileAvatarInput) {
  profileAvatarInput.addEventListener("change", () => {
    const file = profileAvatarInput.files && profileAvatarInput.files[0];
    profileAvatarInput.value = "";
    if (file) handleAvatarFileSelected(file);
  });
}
if (profileAvatarCameraInput) {
  profileAvatarCameraInput.addEventListener("change", () => {
    const file = profileAvatarCameraInput.files && profileAvatarCameraInput.files[0];
    profileAvatarCameraInput.value = "";
    if (file) handleAvatarFileSelected(file);
  });
}

function openProfileDetailsModal() {
  if (!ensureSessionForProfileModal()) return;
  syncProfileIdentityUI();
  setProfileEditMode(true);
}
const profileEditBtnEl = document.getElementById("profile-edit-btn");
if (profileEditBtnEl) profileEditBtnEl.addEventListener("click", openProfileDetailsModal);

const changeUsernameModal = document.getElementById("change-username-modal");
const changeUsernameInput = document.getElementById("change-username-input");
const changeUsernameForm = document.getElementById("change-username-form");
function openChangeUsernameModal() {
  if (!ensureSessionForProfileModal() || !changeUsernameModal) return;
  if (changeUsernameInput) changeUsernameInput.value = session.username || "";
  showProfileSubpage("change-username-modal");
  if (changeUsernameInput) {
    try {
      changeUsernameInput.focus();
      changeUsernameInput.select();
    } catch (_) {}
  }
}
function closeChangeUsernameModal() {
  if (activeProfileSubpage === "change-username-modal") {
    showProfileSubpage("");
  } else if (changeUsernameModal) {
    changeUsernameModal.classList.add("hidden");
  }
}
const profileChangeUsernameBtn = document.getElementById("profile-change-username-btn");
if (profileChangeUsernameBtn) profileChangeUsernameBtn.addEventListener("click", openChangeUsernameModal);

function renderProfileArchive() {
  const listEl = document.getElementById("profile-archive-list");
  const emptyEl = document.getElementById("profile-archive-empty");
  if (!listEl || !emptyEl) return;

  const query = typeof getSearchQuery === "function" ? getSearchQuery() : "";
  const archived = notes
    .filter((n) => n.Status === "Archived")
    .filter((n) => {
      if (!query) return true;
      return (
        String(n.Title || "").toLowerCase().includes(query) ||
        String(n.Content || "").toLowerCase().includes(query) ||
        String(n.Category || "").toLowerCase().includes(query)
      );
    })
    .sort((a, b) => Number(a.Sort_Order || 0) - Number(b.Sort_Order || 0));

  listEl.innerHTML = "";
  if (archived.length === 0) {
    emptyEl.classList.remove("hidden");
    listEl.classList.add("hidden");
    return;
  }

  emptyEl.classList.add("hidden");
  listEl.classList.remove("hidden");

  archived.forEach((note) => {
    const col = getColorTheme(getColorObj(note.Color));
    const card = document.createElement("article");
    card.dataset.noteId = note.Note_ID;
    card.style.backgroundColor = col.bg;
    card.style.backgroundImage = col.surface;
    card.style.backgroundRepeat = "no-repeat";
    card.style.borderColor = col.border;
    card.className = "note-card rounded-2xl border flex flex-col justify-between overflow-hidden " +
      (isLightMode() ? "shadow-sm shadow-slate-900/5" : "shadow-lg shadow-black/25");

    const topBar = document.createElement("div");
    topBar.setAttribute("aria-hidden", "true");
    topBar.className = "h-[3px] w-full shrink-0";
    topBar.style.backgroundColor = col.accent;
    card.appendChild(topBar);

    const inner = document.createElement("div");
    inner.className = "p-3.5 sm:p-4 flex flex-col justify-between flex-1 min-h-0 overflow-hidden gap-3 cursor-pointer";
    inner.addEventListener("click", (e) => {
      if (e.target && e.target.closest("button, a, input, textarea, select")) return;
      if (window.getSelection && String(window.getSelection()).trim().length > 0) return;
      openEditModal(note, { mode: "edit" });
    });

    const top = document.createElement("div");
    top.className = "min-h-0 flex-1 overflow-hidden";
    const cleanProfArchTitle = String(note.Title || "").trim();
    if (cleanProfArchTitle) {
      const titleEl = document.createElement("h3");
      titleEl.className = "note-card-title-clamp font-display text-[13px] sm:text-[15px] font-bold text-white break-words leading-snug";
      titleEl.textContent = cleanProfArchTitle;
      top.appendChild(titleEl);
    }

    const cardMeta = getNoteMeta(note.Note_ID);
    const cardImgAtts = getMergedCardAttachments(note, cardMeta).filter((a) => {
      if (!a) return false;
      return getAttachmentMediaKind(a) !== "audio" && Boolean(getAttachmentPermanentSrc(a));
    });
    const cardThumbSrc = cardImgAtts.length > 0 ? getAttachmentPermanentSrc(cardImgAtts[0]) : "";
    if (cardThumbSrc) {
      const thumbWrap = document.createElement("div");
      thumbWrap.className = "mt-2 rounded-xl overflow-hidden border border-white/10 max-h-36 bg-black/20";
      const thumbImg = document.createElement("img");
      thumbImg.referrerPolicy = "no-referrer";
      thumbImg.src = cardThumbSrc;
      thumbImg.alt = cardImgAtts[0].name || "Attached image";
      thumbImg.className = "w-full h-28 object-cover block";
      thumbImg.onerror = () => { thumbWrap.remove(); };
      thumbWrap.appendChild(thumbImg);
      top.appendChild(thumbWrap);
    }

    if (note.Content) {
      const bodyEl = document.createElement("div");
      bodyEl.className =
        "note-body-formatted note-card-body-clamp mt-2 text-xs sm:text-[13px] text-slate-300/90 whitespace-pre-wrap break-words leading-relaxed" +
        (cardThumbSrc ? " has-thumb" : "");
      renderFormattedContent(bodyEl, note.Content);
      top.appendChild(bodyEl);
    }

    const actionsRow = document.createElement("div");
    actionsRow.className = "shrink-0 grid grid-cols-2 gap-1.5 sm:gap-2 pt-2.5 border-t border-white/[0.07]";

    const unarchiveBtn = document.createElement("button");
    unarchiveBtn.type = "button";
    unarchiveBtn.setAttribute("aria-label", "Unarchive " + (note.Title || "note"));
    unarchiveBtn.className = "archive-unarchive-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/25 bg-indigo-500/15 px-2.5 py-2 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition-colors whitespace-nowrap min-h-[34px]";
    unarchiveBtn.innerHTML = '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M12 17v-6"/><path d="m9 14 3-3 3 3"/></svg><span>Unarchive</span>';
    unarchiveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      unarchiveNoteSnapshot([{ id: note.Note_ID, pinned: false }]);
    });

    const trashBtn = document.createElement("button");
    trashBtn.type = "button";
    trashBtn.setAttribute("aria-label", "Delete " + (note.Title || "note"));
    trashBtn.className = "archive-trash-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-400/25 bg-red-500/15 px-2.5 py-2 text-[11px] font-semibold text-red-300 hover:bg-red-500/25 transition-colors whitespace-nowrap min-h-[34px]";
    trashBtn.innerHTML = '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg><span>Delete</span>';
    trashBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openDeleteNoteModal(note);
    });

    actionsRow.appendChild(unarchiveBtn);
    actionsRow.appendChild(trashBtn);
    inner.appendChild(top);
    inner.appendChild(actionsRow);
    card.appendChild(inner);
    listEl.appendChild(card);
  });
}

function openProfileArchivePanel() {
  if (!ensureSessionForProfileModal()) return;
  showProfileSubpage("profile-archive-panel", "Archive");
}
const profileArchiveBtn = document.getElementById("profile-archive-btn");
if (profileArchiveBtn) profileArchiveBtn.addEventListener("click", openProfileArchivePanel);
const changeUsernameCancelBtn = document.getElementById("change-username-cancel-btn");
if (changeUsernameCancelBtn) changeUsernameCancelBtn.addEventListener("click", closeChangeUsernameModal);
if (changeUsernameForm) {
  changeUsernameForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!session) return;
    const raw = changeUsernameInput ? changeUsernameInput.value : "";
    const nextUsername = String(raw || "").trim().replace(/^@+/, "").toLowerCase();
    if (!nextUsername) {
      notify("error", "Invalid Username", "Username is required.");
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(nextUsername)) {
      notify("error", "Invalid Username", "Username must be 3-30 characters (letters, numbers, ., _, or - only).");
      return;
    }
    const submitBtn = document.getElementById("change-username-submit-btn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Saving...";
    }
    try {
      const res = await apiPost({
        action: "update_profile",
        userId: session.userId,
        sessionToken: session.sessionToken,
        fullName: session.fullName || "User",
        email: session.email || "",
        username: nextUsername
      });
      if (res && res.success) {
        session.username = (res.data && res.data.username) ? String(res.data.username).toLowerCase() : nextUsername;
        if (res.data && res.data.fullName) {
          session.fullName = String(res.data.fullName).trim();
        }
        persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
        persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
        syncProfileIdentityUI({ preserveInputs: activeProfileSubpage === "profile-details-modal" });
        closeChangeUsernameModal();
        notify("success", "Username Updated", "Your username is now @" + session.username + ".");
      } else {
        notify("error", "Update Failed", (res && res.message) || "Could not update username right now.");
      }
    } catch (err) {
      notify("error", "Connection Error", "Unable to update username right now. Please try again.");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Save Username";
      }
    }
  });
}

window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const selColorSheet = document.getElementById("note-selection-color-sheet");
  if (selColorSheet && !selColorSheet.classList.contains("hidden")) {
    closeSelectionColorSheet();
    return;
  }
  const selMenu = document.getElementById("note-selection-menu");
  if (selMenu && !selMenu.classList.contains("hidden")) {
    closeSelectionMenu();
    return;
  }
  if (selectedNoteIds.size > 0 && !selectionModalTarget) {
    clearNoteSelection();
    return;
  }
  if (profileAvatarSheet && !profileAvatarSheet.classList.contains("hidden")) {
    closeProfileAvatarSheet();
    return;
  }
  if (activeProfileSubpage) {
    closeAllProfileSubpages();
  }
});

const profileEmailFieldEl = document.getElementById("profile-field-email");
if (profileEmailFieldEl) {
  profileEmailFieldEl.addEventListener("input", () => {
    if (profileEmailFieldEl.value.trim().length >= 3) {
      profileEmailFieldEl.removeAttribute("aria-invalid");
    }
  });
}

function formatProfilePhoneValue(raw) {
  if (window.SheetKeepUtils && typeof window.SheetKeepUtils.formatIndianMobileInput === "function") {
    return window.SheetKeepUtils.formatIndianMobileInput(raw);
  }
  const s = String(raw || "").trim();
  if (!s || s === "+" || s === "+9" || s === "+91") return "+91 ";
  const d = s.indexOf("+91") === 0 ? s.slice(3).replace(/\D+/g, "") : s.replace(/\D+/g, "");
  return "+91 " + d.slice(0, 10);
}

const profilePhoneFieldEl = document.getElementById("profile-field-phone");
if (profilePhoneFieldEl) {
  const PREFIX_LEN = 4; // "+91 "
  const clampCaretToSuffix = () => {
    try {
      const start = profilePhoneFieldEl.selectionStart;
      const end = profilePhoneFieldEl.selectionEnd;
      if (typeof start === "number" && typeof end === "number" && start < PREFIX_LEN) {
        if (start === 0 && end === profilePhoneFieldEl.value.length) return;
        profilePhoneFieldEl.setSelectionRange(Math.max(PREFIX_LEN, start), Math.max(PREFIX_LEN, end));
      }
    } catch (_err) {}
  };

  if (!String(profilePhoneFieldEl.value || "").startsWith("+91 ")) {
    profilePhoneFieldEl.value = formatProfilePhoneValue(profilePhoneFieldEl.value);
  }

  profilePhoneFieldEl.addEventListener("focus", () => {
    profilePhoneFieldEl.value = formatProfilePhoneValue(profilePhoneFieldEl.value);
    setTimeout(() => {
      try {
        const len = profilePhoneFieldEl.value.length;
        const pos = profilePhoneFieldEl.selectionStart;
        if (typeof pos !== "number" || pos < PREFIX_LEN) {
          profilePhoneFieldEl.setSelectionRange(len, len);
        }
      } catch (_err) {}
    }, 0);
  });

  profilePhoneFieldEl.addEventListener("click", clampCaretToSuffix);
  profilePhoneFieldEl.addEventListener("mouseup", clampCaretToSuffix);

  profilePhoneFieldEl.addEventListener("keydown", (e) => {
    const start = profilePhoneFieldEl.selectionStart;
    const end = profilePhoneFieldEl.selectionEnd;
    if (typeof start !== "number" || typeof end !== "number") return;
    const isSelectAll = start === 0 && end === profilePhoneFieldEl.value.length;

    if (e.key === "Backspace" && start <= PREFIX_LEN && end <= PREFIX_LEN) {
      e.preventDefault();
      profilePhoneFieldEl.setSelectionRange(PREFIX_LEN, PREFIX_LEN);
      return;
    }
    if (e.key === "Delete" && start < PREFIX_LEN && end <= PREFIX_LEN) {
      e.preventDefault();
      profilePhoneFieldEl.setSelectionRange(PREFIX_LEN, PREFIX_LEN);
      return;
    }
    if (e.key === "Home" && !e.shiftKey) {
      e.preventDefault();
      profilePhoneFieldEl.setSelectionRange(PREFIX_LEN, PREFIX_LEN);
      return;
    }
    if (e.key === "ArrowLeft" && start <= PREFIX_LEN && !e.shiftKey) {
      e.preventDefault();
      profilePhoneFieldEl.setSelectionRange(PREFIX_LEN, PREFIX_LEN);
      return;
    }
    if (
      !isSelectAll &&
      start < PREFIX_LEN &&
      e.key &&
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      const targetPos = Math.max(PREFIX_LEN, end);
      profilePhoneFieldEl.setSelectionRange(targetPos, targetPos);
    }
  });

  profilePhoneFieldEl.addEventListener("beforeinput", (e) => {
    const start = profilePhoneFieldEl.selectionStart;
    const end = profilePhoneFieldEl.selectionEnd;
    if (typeof start !== "number" || typeof end !== "number") return;
    const isSelectAll = start === 0 && end === profilePhoneFieldEl.value.length;
    if (
      !isSelectAll &&
      (e.inputType === "deleteContentBackward" || e.inputType === "deleteContentForward") &&
      ((e.inputType === "deleteContentBackward" && start <= PREFIX_LEN && end <= PREFIX_LEN) ||
        (e.inputType === "deleteContentForward" && start < PREFIX_LEN && end <= PREFIX_LEN))
    ) {
      e.preventDefault();
      try {
        profilePhoneFieldEl.setSelectionRange(PREFIX_LEN, PREFIX_LEN);
      } catch (_err) {}
    }
  });

  profilePhoneFieldEl.addEventListener("input", () => {
    const rawBefore = profilePhoneFieldEl.value;
    const prevPos = profilePhoneFieldEl.selectionStart;
    const formatted = formatProfilePhoneValue(rawBefore);
    if (rawBefore !== formatted) {
      profilePhoneFieldEl.value = formatted;
      try {
        const hadPrefix = rawBefore.indexOf("+91 ") === 0;
        const nextPos = hadPrefix && typeof prevPos === "number"
          ? Math.max(PREFIX_LEN, Math.min(prevPos, formatted.length))
          : formatted.length;
        profilePhoneFieldEl.setSelectionRange(nextPos, nextPos);
      } catch (_err) {}
    }
    const digitsLen = formatted.slice(PREFIX_LEN).replace(/\D+/g, "").length;
    if (digitsLen === 0 || digitsLen === 10) {
      profilePhoneFieldEl.removeAttribute("aria-invalid");
    }
  });

  profilePhoneFieldEl.addEventListener("blur", () => {
    profilePhoneFieldEl.value = formatProfilePhoneValue(profilePhoneFieldEl.value);
  });
}

function resetProfileEmailChangeNotice() {
  const notice = document.getElementById("profile-email-link-notice");
  const target = document.getElementById("profile-email-link-target");
  if (notice) notice.classList.add("hidden");
  if (target) target.textContent = "";
}

async function requestProfileEmailChangeLink(newEmail) {
  if (!session) return false;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    notify("error", "Offline", "Connect to the internet to change your email address.");
    return false;
  }

  try {
    const backend =
      window.NoteVaultBackend && typeof window.NoteVaultBackend.requestProfileEmailChange === "function"
        ? window.NoteVaultBackend
        : await ensureFirestoreBackend();
    const res = await backend.requestProfileEmailChange(newEmail);
    if (res && res.success) {
      const notice = document.getElementById("profile-email-link-notice");
      const target = document.getElementById("profile-email-link-target");
      if (target) target.textContent = newEmail;
      if (notice) notice.classList.remove("hidden");
      notify(
        "success",
        "Confirmation Link Sent",
        res.message || `Confirmation link sent to ${newEmail}. Check your inbox and spam folder.`
      );
      return true;
    }
    notify("error", "Could Not Update Email", (res && res.message) || "Unable to send email confirmation link right now.");
    return false;
  } catch (err) {
    notify("error", "Email Change Error", getReadableBackendErrorMessage(err, "Unable to send confirmation link right now. Please try again."));
    return false;
  }
}

document.getElementById("profile-edit-save-btn").addEventListener("click", async () => {
  if (!session) return;
  const saveBtn = document.getElementById("profile-edit-save-btn");
  const newName = document.getElementById("profile-field-name").value.trim();
  const emailField = document.getElementById("profile-field-email");
  const rawEmail = emailField ? emailField.value.trim() : String(session.email || "").trim();
  const newEmail = rawEmail.toLowerCase();
  const phoneField = document.getElementById("profile-field-phone");
  const rawPhoneVal = phoneField ? phoneField.value : "";
  const phoneCheck =
    window.SheetKeepUtils && typeof window.SheetKeepUtils.normalizeIndianMobileForSave === "function"
      ? window.SheetKeepUtils.normalizeIndianMobileForSave(rawPhoneVal)
      : (() => {
          const digits = formatProfilePhoneValue(rawPhoneVal).slice(4).replace(/\D+/g, "");
          if (!digits) return { valid: true, value: "", digits: "" };
          if (digits.length !== 10) return { valid: false, value: "+91 " + digits, digits };
          return { valid: true, value: "+91 " + digits, digits };
        })();
  const newPhone = phoneCheck.value;

  if (newName.length < 2) {
    notify("error", "Invalid Name", "Full name must be at least 2 characters.");
    return;
  }
  if (!rawEmail || newEmail.length < 3) {
    if (emailField) {
      emailField.setAttribute("aria-invalid", "true");
      emailField.focus();
    }
    notify("error", "Email Address Required", "Email Address is required and must be at least 3 characters.");
    return;
  }
  if (emailField) emailField.removeAttribute("aria-invalid");
  if (!phoneCheck.valid) {
    if (phoneField) {
      phoneField.setAttribute("aria-invalid", "true");
      phoneField.focus();
    }
    notify("error", "Invalid Mobile Number", "Please enter a 10-digit mobile number after +91 or leave it blank.");
    return;
  }
  if (phoneField) phoneField.removeAttribute("aria-invalid");

  const oldName = String(session.fullName || "").trim();
  const oldEmail = String(session.email || "").trim().toLowerCase();
  const emailChanged = newEmail !== oldEmail;

  if (emailChanged) {
    const validEmailFmt =
      window.SheetKeepUtils && typeof window.SheetKeepUtils.isValidEmailAddress === "function"
        ? window.SheetKeepUtils.isValidEmailAddress(newEmail)
        : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail);
    if (!validEmailFmt) {
      if (emailField) {
        emailField.setAttribute("aria-invalid", "true");
        emailField.focus();
      }
      notify("error", "Invalid Email Address", "Please enter a valid email address.");
      return;
    }
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Sending Link...";
    }
    try {
      const sent = await requestProfileEmailChangeLink(newEmail);
      if (sent && newName !== oldName) {
        const nameRes = await apiPost({
          action: "update_profile",
          userId: session.userId,
          sessionToken: session.sessionToken,
          fullName: newName,
          email: oldEmail
        });
        if (nameRes && nameRes.success) {
          session.fullName = (nameRes.data && nameRes.data.fullName) ? String(nameRes.data.fullName).trim() : newName;
          const prevPrefs = loadProfilePrefs(session.userId);
          saveProfilePrefs(session.userId, Object.assign({}, prevPrefs, { fullName: session.fullName, phone: newPhone }));
          persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
          persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
          syncProfileIdentityUI();
        }
      }
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Profile";
      }
    }
    return;
  }

  // Name / Mobile Number only change -> save directly
  let finalName = newName;
  const finalEmail = oldEmail || newEmail;
  const needsServerNameSync = newName !== oldName || Boolean(session._profileNameUnsynced);

  if (needsServerNameSync) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      notify("error", "You're Offline", "Connect to the internet to save your name across devices.");
      return;
    }
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
    }
    try {
      const res = await apiPost({
        action: "update_profile",
        userId: session.userId,
        sessionToken: session.sessionToken,
        fullName: newName,
        email: finalEmail
      });
      if (isUnauthorizedSessionResponse(res)) {
        handleRemoteSessionInvalidated(res);
        return;
      }
      if (res && res.success) {
        if (res.data && res.data.fullName) finalName = String(res.data.fullName).trim();
        delete session._profileNameUnsynced;
      } else {
        notify("error", "Update Failed", (res && res.message) || "Could not update your name right now. Please try again.");
        return;
      }
    } catch (_) {
      notify("error", "Connection Error", "Unable to save your name to the server. Please check your connection and try again.");
      return;
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Profile";
      }
    }
  }

  const prevPrefs = loadProfilePrefs(session.userId);
  saveProfilePrefs(session.userId, Object.assign({}, prevPrefs, { fullName: finalName, phone: newPhone }));
  session.fullName = finalName;
  session.email = finalEmail;
  persistLocalSession(Object.assign({}, session, { theme: currentTheme }));
  persistSessionCookie(Object.assign({}, session, { theme: currentTheme }));
  syncProfileIdentityUI();
  setProfileEditMode(false);
  notify("success", "Profile Updated", "Your personal details have been saved.");
});

function applyLoggedOutWhiteTheme() {
  const root = document.documentElement;
  root.classList.remove("dark");
  root.classList.add("light-mode", "auth-white");
  root.dataset.theme = "light";

  root.style.setProperty("--bg-canvas", "#FFFFFF");
  const body = document.getElementById("app-body");
  if (body) body.style.backgroundColor = "#FFFFFF";

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute("content", "#FFFFFF");
}

// Theme Mode: "system" (follows device), "light", or "dark"
function applyTheme(mode) {
  const normalized = normalizeThemeMode(mode);
  currentTheme = normalized;
  const effective = resolveEffectiveTheme(currentTheme);
  const isDark = effective === "dark";
  ensureSystemThemeListener();

  const root = document.documentElement;
  root.classList.remove("auth-white");
  root.classList.toggle("dark", isDark);
  root.classList.toggle("light-mode", !isDark);
  root.dataset.theme = effective;
  root.dataset.themeMode = currentTheme;

  const bg = isDark ? "#0B0F17" : "#F8FAFC";
  root.style.setProperty("--bg-canvas", bg);
  const body = document.getElementById("app-body");
  if (body) body.style.backgroundColor = bg;

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute("content", isDark ? "#0B0F17" : "#FFFFFF");

  const stateLabel = document.getElementById("theme-toggle-state");
  if (stateLabel) {
    stateLabel.textContent =
      currentTheme === "system"
        ? "System (" + (isDark ? "Dark" : "Light") + ")"
        : isDark
          ? "Dark"
          : "Light";
  }

  document.querySelectorAll("[data-theme-option]").forEach((optBtn) => {
    const optMode = optBtn.getAttribute("data-theme-option");
    const isActive = optMode === currentTheme;
    optBtn.classList.toggle("is-active", isActive);
    optBtn.setAttribute("aria-pressed", String(isActive));
  });

  safeStorage.set("sheetkeep_theme", currentTheme);

  if (typeof pickComposerColor === "function") {
    renderColorPicker("composer-colors", selectedColor, pickComposerColor);
  }
  applyComposerSurface();
  applyEditSurface();
  if (session) renderWorkspace();
}

async function syncThemeToSheets(themeMode) {
  if (!session) return { synced: false };
  try {
    const res = await apiPost({
      action: "set_theme",
      userId: session.userId,
      sessionToken: session.sessionToken,
      theme: themeMode
    });
    return { synced: Boolean(res && res.success) };
  } catch (e) {
    return { synced: false };
  }
}

document.querySelectorAll("[data-theme-option]").forEach((optBtn) => {
  optBtn.addEventListener("click", () => {
    const next = normalizeThemeMode(optBtn.getAttribute("data-theme-option"));
    applyTheme(next);
    if (session) {
      session.theme = next;
      const updatedSession = Object.assign({}, session, { theme: next });
      persistLocalSession(updatedSession);
      persistSessionCookie(updatedSession);
      syncThemeToSheets(next);
    }
    const toastTitle =
      next === "system"
        ? "System Theme On"
        : next === "dark"
          ? "Dark Mode On"
          : "Light Mode On";
    notify("success", toastTitle, "Theme preference saved.");
  });
});

// Export Notes (CSV & JSON)
function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const exportCsvBtn = document.getElementById("export-csv-btn");
if (exportCsvBtn) {
  exportCsvBtn.addEventListener("click", () => {
    if (!notes.length) {
      notify("info", "Nothing to Export", "Create at least one note before exporting.");
      return;
    }
    const csv = window.SheetKeepUtils ? window.SheetKeepUtils.buildNotesCsv(notes) : "";
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload("notevault-notes-" + stamp + ".csv", csv, "text/csv;charset=utf-8;");
    notify("success", "CSV Exported", "Downloaded " + notes.length + " note(s) as CSV.");
  });
}

const exportJsonBtn = document.getElementById("export-json-btn");
if (exportJsonBtn) {
  exportJsonBtn.addEventListener("click", () => {
    if (!notes.length) {
      notify("info", "Nothing to Export", "Create at least one note before exporting.");
      return;
    }
    const json = window.SheetKeepUtils
      ? window.SheetKeepUtils.buildNotesJson(notes, { userId: session ? session.userId : "" })
      : JSON.stringify(notes, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload("notevault-notes-" + stamp + ".json", json, "application/json;charset=utf-8;");
    notify("success", "JSON Exported", "Downloaded " + notes.length + " note(s) as JSON.");
  });
}

// Share Modal Listeners
const shareCloseX = document.getElementById("share-close-x");
const shareDoneBtn = document.getElementById("share-done-btn");
const shareModalEl = document.getElementById("share-modal");
if (shareCloseX) shareCloseX.addEventListener("click", closeShareModal);
if (shareDoneBtn) shareDoneBtn.addEventListener("click", closeShareModal);
if (shareModalEl) {
  shareModalEl.addEventListener("click", (e) => {
    if (e.target === shareModalEl) closeShareModal();
  });
}

const sharePublicToggle = document.getElementById("share-public-toggle");
if (sharePublicToggle) {
  sharePublicToggle.addEventListener("click", () => {
    if (!shareModalNote) return;
    const nextEnabled = !(shareModalData && shareModalData.publicEnabled);
    const currentPerm = (shareModalData && shareModalData.publicPermission) || "view";
    saveShareSettingsUpdate(
      { publicEnabled: nextEnabled, publicPermission: currentPerm },
      nextEnabled ? "Public Link Active" : "Public Link Invalidated",
      nextEnabled
        ? "This note link is now active."
        : "The previous link is now invalid. Turning this back on will generate a new link."
    );
  });
}

const sharePermView = document.getElementById("share-perm-view");
const sharePermEdit = document.getElementById("share-perm-edit");
if (sharePermView) {
  sharePermView.addEventListener("click", () => {
    if (!shareModalNote) return;
    saveShareSettingsUpdate(
      { publicEnabled: true, publicPermission: "view" },
      "Permission Updated",
      "Public link set to View only."
    );
  });
}
if (sharePermEdit) {
  sharePermEdit.addEventListener("click", () => {
    if (!shareModalNote) return;
    saveShareSettingsUpdate(
      { publicEnabled: true, publicPermission: "edit" },
      "Permission Updated",
      "Public link set to Editor."
    );
  });
}

const shareCopyLinkBtn = document.getElementById("share-copy-link-btn");
if (shareCopyLinkBtn) {
  shareCopyLinkBtn.addEventListener("click", async () => {
    const linkInput = document.getElementById("share-link-input");
    const copyLbl = document.getElementById("share-copy-link-label");
    const url = linkInput ? linkInput.value.trim() : "";
    if (!url) return;
    if (linkInput) linkInput.select();
    const ok = await copyTextFallback(url);
    if (ok) {
      if (copyLbl) copyLbl.textContent = "Copied";
      if (shareCopyResetTimer) clearTimeout(shareCopyResetTimer);
      shareCopyResetTimer = setTimeout(() => {
        if (copyLbl) copyLbl.textContent = "Copy link";
      }, 2000);
      notify("success", "Link Copied", "Share link copied to clipboard.", 2400);
    } else {
      notify("error", "Copy Failed", "Could not copy the link. Please select and copy it manually.");
    }
  });
}

const shareResetLinkBtn = document.getElementById("share-reset-link-btn");
if (shareResetLinkBtn) {
  shareResetLinkBtn.addEventListener("click", () => {
    if (!shareModalNote) return;
    saveShareSettingsUpdate(
      { publicEnabled: true, rotateToken: true },
      "Link Reset",
      "Generated a new link. Previous links no longer work."
    );
  });
}

const sharePreviewLink = document.getElementById("share-open-preview-link");
if (sharePreviewLink) {
  sharePreviewLink.addEventListener("click", (e) => {
    const token = shareModalData && shareModalData.publicEnabled ? shareModalData.publicToken : "";
    if (!token) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    const url = buildPublicShareUrl(token);
    closeShareModal();
    try {
      if (window.history && typeof window.history.pushState === "function") {
        window.history.pushState({}, "", url);
      }
    } catch (_) {}
    openPublicShareScreen(token);
  });
}

const shareCopyTextBtn = document.getElementById("share-copy-text-btn");
if (shareCopyTextBtn) {
  shareCopyTextBtn.addEventListener("click", () => {
    if (shareModalNote) shareNoteText(shareModalNote);
  });
}

const shareCollabEmailInput = document.getElementById("share-collab-email");
if (shareCollabEmailInput) {
  shareCollabEmailInput.addEventListener("input", () => {
    setShareCollabError("");
  });
}

const shareCollabForm = document.getElementById("share-collab-form");
if (shareCollabForm) {
  shareCollabForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!session || !shareModalNote) return;
    const emailInp = document.getElementById("share-collab-email");
    const roleSel = document.getElementById("share-collab-role");
    const btn = document.getElementById("share-collab-invite-btn");
    const rawValue = emailInp ? String(emailInp.value || "").trim() : "";
    const cleaned = rawValue.replace(/^@+/, "").trim().toLowerCase();
    const permission = roleSel ? roleSel.value : "view";

    const showCollabValidationError = (title, message) => {
      setShareCollabError(message);
      if (emailInp) emailInp.focus();
      notify("error", title, message);
    };

    if (!cleaned) {
      showCollabValidationError("Invalid Recipient", "Enter a user email address or username.");
      return;
    }
    if (/\s/.test(cleaned)) {
      showCollabValidationError("Invalid Recipient", "Email or username cannot contain spaces.");
      return;
    }
    const isEmailFormat = cleaned.includes("@");
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
    const validUsername = /^[a-z0-9._-]{3,30}$/.test(cleaned);
    if (isEmailFormat ? !validEmail : !validUsername) {
      showCollabValidationError(
        "Invalid Recipient",
        isEmailFormat
          ? "Enter a valid email address (for example, name@example.com)."
          : "Usernames must be 3–30 characters using letters, numbers, dots, underscores, or hyphens."
      );
      return;
    }

    const myEmail = String(session.email || "").trim().toLowerCase();
    const myUsername = String(session.username || "").trim().replace(/^@+/, "").toLowerCase();
    if ((myEmail && cleaned === myEmail) || (myUsername && cleaned === myUsername)) {
      showCollabValidationError("Cannot Invite Yourself", "You already own this note.");
      return;
    }

    if (navigator.onLine === false) {
      showCollabValidationError("You're Offline", "Reconnect to the internet to invite a collaborator.");
      return;
    }

    setShareCollabError("");
    if (btn) { btn.disabled = true; btn.textContent = "Inviting..."; }
    try {
      const res = await apiPost({
        action: "add_collaborator",
        userId: session.userId,
        sessionToken: session.sessionToken,
        noteId: shareModalNote.Note_ID,
        ownerName: session.fullName || "",
        ownerEmail: session.email || "",
        email: cleaned,
        permission: permission,
        title: shareModalNote.Title || "Untitled Note",
        content: shareModalNote.Content || "",
        color: shareModalNote.Color || "white",
        updatedAt: shareModalNote.Updated_At || formatIST(new Date())
      });
      if (res && res.success && res.data) {
        shareModalData = res.data;
        ownedSharesMap.set(shareModalNote.Note_ID, res.data);
        if (emailInp) emailInp.value = "";
        setShareCollabError("");
        renderShareModalState();
        renderWorkspace();
        const targetLabel = res.resolvedEmail || cleaned;
        const permLabel = permission === "edit" ? "edit this note." : "view this note.";
        notify(
          "success",
          res.updated ? "Permission Updated" : "Collaborator Added",
          targetLabel + " can now " + permLabel,
          2800
        );
      } else {
        showCollabValidationError("Invite Failed", (res && res.message) || "Could not add collaborator.");
      }
    } catch (err) {
      showCollabValidationError("Connection Error", "Unable to invite collaborator right now.");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Invite"; }
    }
  });
}

// Public Shared Note Screen Listeners
const sharedBackBtn = document.getElementById("shared-back-btn");
const sharedErrorHomeBtn = document.getElementById("shared-error-home-btn");
if (sharedBackBtn) sharedBackBtn.addEventListener("click", exitPublicShareScreen);
if (sharedErrorHomeBtn) sharedErrorHomeBtn.addEventListener("click", exitPublicShareScreen);

const sharedCopyTextBtn = document.getElementById("shared-copy-text-btn");
if (sharedCopyTextBtn) {
  sharedCopyTextBtn.addEventListener("click", () => {
    if (publicShareData && publicShareData.note) {
      shareNoteText(publicShareData.note);
    }
  });
}

const sharedEditForm = document.getElementById("shared-edit-form");
if (sharedEditForm) {
  sharedEditForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!publicShareToken) return;
    const title = (document.getElementById("shared-edit-title").value || "").trim();
    const content = (document.getElementById("shared-edit-content").value || "").trim();
    if (!title && !content) {
      notify("error", "Empty Note", "Note must have a title or content.");
      return;
    }
    const btn = document.getElementById("shared-edit-save-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
    try {
      const res = await apiPost({
        action: "edit_public_share",
        token: publicShareToken,
        title: title,
        content,
        updatedAt: formatIST(new Date()),
        editorName: (session && session.fullName) || "Shared link editor"
      });
      if (res && res.success && res.data) {
        publicShareData = res.data;
        renderPublicSharedNote();
        notify("success", "Note Saved", "Saved successfully.");
      } else {
        notify("error", "Unable to Save", (res && res.message) || "You do not have edit permission for this note.");
      }
    } catch (err) {
      notify("error", "Connection Error", "Unable to save changes right now.");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Save Changes"; }
    }
  });
}

const BACK_GUARD_MODAL_IDS = [
  "image-lightbox-modal",
  "avatar-crop-modal",
  "profile-avatar-sheet",
  "delete-drive-file-modal",
  "edit-reminder-modal",
  "edit-labels-modal",
  "drawing-modal",
  "recording-modal",
  "help-feedback-modal",
  "install-modal",
  "empty-bin-modal",
  "delete-note-modal",
  "share-modal",
  "note-selection-color-sheet",
  "note-selection-menu",
  "mob-create-menu-modal",
  "edit-modal"
];

function isAppOverlayVisible(id) {
  const el = document.getElementById(id);
  return Boolean(el && !el.classList.contains("hidden"));
}

function getActiveSearchQueryValue() {
  const desk = document.getElementById("search-input");
  const mob = document.getElementById("mobile-search-input");
  return String((desk && desk.value) || (mob && mob.value) || "").trim();
}

function hasRemainingAppBackLayers() {
  if (typeof deleteAccountInFlight !== "undefined" && deleteAccountInFlight) return true;
  if (BACK_GUARD_MODAL_IDS.some(isAppOverlayVisible)) return true;
  if (typeof editActiveSheet !== "undefined" && editActiveSheet) return true;
  if (typeof selectedNoteIds !== "undefined" && selectedNoteIds.size > 0) return true;
  if (typeof isComposerExpanded !== "undefined" && isComposerExpanded) return true;
  if (session) {
    if (activeProfileSubpage) return true;
    if (activeTab && activeTab !== "notes") return true;
    if (getActiveSearchQueryValue()) return true;
  } else if (activeAuthTab && activeAuthTab !== "login") {
    return true;
  }
  return false;
}

function syncAppBackHistoryGuard() {
  if (typeof window === "undefined" || !window.history || typeof window.history.pushState !== "function") return;
  if (publicShareToken) return;
  if (!hasRemainingAppBackLayers()) return;
  try {
    const st = window.history.state;
    if (st && st.noteVaultNavGuard) return;
    window.history.pushState({ noteVaultNavGuard: true }, "");
  } catch (_) {}
}

function handleAppBackStep() {
  if (typeof deleteAccountInFlight !== "undefined" && deleteAccountInFlight) {
    return true;
  }
  if (isAppOverlayVisible("image-lightbox-modal")) {
    closeImageLightbox();
    return true;
  }
  if (isAppOverlayVisible("avatar-crop-modal")) {
    closeAvatarCropModal(false);
    return true;
  }
  if (isAppOverlayVisible("profile-avatar-sheet")) {
    closeProfileAvatarSheet();
    return true;
  }
  if (isAppOverlayVisible("delete-drive-file-modal")) {
    document.getElementById("delete-drive-file-modal").classList.add("hidden");
    return true;
  }
  if (isAppOverlayVisible("edit-reminder-modal")) {
    if (editReminderOpenMenu) {
      closeReminderDropdownMenus();
    } else if (editReminderView === "delete-confirm") {
      setReminderModalView("dialog");
    } else {
      closeReminderModal();
    }
    return true;
  }
  if (isAppOverlayVisible("edit-labels-modal")) {
    document.getElementById("edit-labels-modal").classList.add("hidden");
    return true;
  }
  if (isAppOverlayVisible("drawing-modal")) {
    document.getElementById("drawing-modal").classList.add("hidden");
    return true;
  }
  if (isAppOverlayVisible("recording-modal")) {
    stopRecordingCleanup();
    document.getElementById("recording-modal").classList.add("hidden");
    return true;
  }
  if (isAppOverlayVisible("help-feedback-modal")) {
    document.getElementById("help-feedback-modal").classList.add("hidden");
    return true;
  }
  if (isAppOverlayVisible("install-modal")) {
    document.getElementById("install-modal").classList.add("hidden");
    return true;
  }
  if (isAppOverlayVisible("empty-bin-modal")) {
    closeEmptyBinModal();
    return true;
  }
  if (isAppOverlayVisible("delete-note-modal")) {
    closeDeleteNoteModal();
    return true;
  }
  if (isAppOverlayVisible("share-modal")) {
    closeShareModal();
    return true;
  }
  if (isAppOverlayVisible("note-selection-color-sheet")) {
    closeSelectionColorSheet();
    return true;
  }
  if (isAppOverlayVisible("note-selection-menu")) {
    closeSelectionMenu();
    return true;
  }
  if (isAppOverlayVisible("mob-create-menu-modal")) {
    closeMobCreateMenu();
    return true;
  }
  if (editActiveSheet) {
    closeAllEditSheets();
    return true;
  }
  if (isAppOverlayVisible("edit-modal")) {
    closeEditModal({ fromPopstate: true });
    return true;
  }
  if (typeof selectedNoteIds !== "undefined" && selectedNoteIds.size > 0) {
    clearNoteSelection();
    return true;
  }
  if (isComposerExpanded) {
    setComposerExpanded(false);
    return true;
  }
  if (session && activeProfileSubpage) {
    closeAllProfileSubpages();
    return true;
  }
  if (session && activeTab && activeTab !== "notes") {
    let prevTab = workspaceTabHistory.length > 0 ? workspaceTabHistory.pop() : "notes";
    while (prevTab === activeTab && workspaceTabHistory.length > 0) {
      prevTab = workspaceTabHistory.pop();
    }
    if (!prevTab || prevTab === activeTab) prevTab = "notes";
    setWorkspaceTab(prevTab, { fromBack: true });
    return true;
  }
  if (session && getActiveSearchQueryValue()) {
    syncSearchInputs("");
    renderWorkspace();
    return true;
  }
  if (!session && activeAuthTab && activeAuthTab !== "login") {
    switchAuthTab("login", { fromBack: true });
    return true;
  }
  return false;
}

(function wireAppBackHistoryGuard() {
  if (typeof window !== "undefined" && window.history && typeof window.history.replaceState === "function") {
    try {
      if (!window.history.state) {
        window.history.replaceState({ noteVaultNavRoot: true }, "");
      }
    } catch (_) {}
  }
  if (typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(() => {
      syncAppBackHistoryGuard();
    });
    BACK_GUARD_MODAL_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el, { attributes: true, attributeFilter: ["class"] });
    });
  }
})();

window.addEventListener("popstate", () => {
  const token = getPublicShareTokenFromLocation();
  if (token) {
    openPublicShareScreen(token);
    return;
  }
  if (publicShareToken) {
    publicShareToken = "";
    publicShareData = null;
    const sharedScreen = document.getElementById("shared-note-screen");
    if (sharedScreen) sharedScreen.classList.add("hidden");
    if (session) enterWorkspace(session, 0, { skipPersist: true, initialTab: "notes" });
    else restoreSessionOnLoad();
    return;
  }
  const handled = handleAppBackStep();
  if (handled && hasRemainingAppBackLayers()) {
    syncAppBackHistoryGuard();
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const mobCreateEl = document.getElementById("mob-create-menu-modal");
    if (mobCreateEl && !mobCreateEl.classList.contains("hidden")) {
      closeMobCreateMenu();
      return;
    }
    if (editActiveSheet) {
      closeAllEditSheets();
      return;
    }
    const remModalEl = document.getElementById("edit-reminder-modal");
    if (remModalEl && !remModalEl.classList.contains("hidden")) {
      if (editReminderOpenMenu) {
        closeReminderDropdownMenus();
      } else if (editReminderView === "delete-confirm") {
        setReminderModalView("dialog");
      } else {
        closeReminderModal();
      }
      return;
    }
    const openSubModal = ["edit-labels-modal", "delete-drive-file-modal", "image-lightbox-modal", "help-feedback-modal", "drawing-modal", "recording-modal"].find((id) => {
      const el = document.getElementById(id);
      return el && !el.classList.contains("hidden");
    });
    if (openSubModal) {
      if (openSubModal === "recording-modal") stopRecordingCleanup();
      if (openSubModal === "image-lightbox-modal") {
        closeImageLightbox();
      } else {
        document.getElementById(openSubModal).classList.add("hidden");
      }
      return;
    }
    closeEditModal();
    closeShareModal();
    closeEmptyBinModal();
    closeDeleteNoteModal();
    closeAllProfileSubpages();
  }
});

async function persistCurrentEditNote(options) {
  if (editModalMode === "view" || editModalIsTrash) return;
  const opts = options && typeof options === "object" ? options : {};
  let noteId = document.getElementById("edit-id").value;
  const sharedOwnerId = (document.getElementById("edit-shared-owner") && document.getElementById("edit-shared-owner").value) || "";
  if (editChecklistMode) syncChecklistToHiddenInput();
  else syncEditorToHiddenInput();
  const title = document.getElementById("edit-title").value.trim();
  const category = document.getElementById("edit-category").value.trim();
  const content = document.getElementById("edit-content").value.trim();
  const nextPinned = Boolean(editPinned);
  if (!title && !content && editAttachments.length === 0) {
    if (!opts.silentClose) {
      notify("error", "Empty Note", "Note must have a title, content, or attachment.");
    }
    return;
  }
  const istNow = formatIST(new Date());

  // Collaborator editing a shared note
  if (sharedOwnerId) {
    const saveBtn = document.getElementById("edit-save-btn");
    if (saveBtn) saveBtn.disabled = true;
    try {
      const res = await apiPost({
        action: "edit_collaborator_note",
        userId: session.userId,
        sessionToken: session.sessionToken,
        ownerId: sharedOwnerId,
        noteId: noteId,
        title: title,
        content,
        updatedAt: istNow
      });
      if (res && res.success && res.data) {
        sharedWithMe = sharedWithMe.map((item) =>
          item.ownerId === sharedOwnerId && item.noteId === noteId
            ? Object.assign({}, item, { note: res.data.note, version: res.data.version, lastEditedBy: res.data.lastEditedBy })
            : item
        );
        if (!opts.silentClose) closeEditModal({ skipAutoSave: true });
        renderWorkspace();
        notify("success", "Note Saved", "Saved successfully.");
      } else {
        notify("error", "Update Failed", (res && res.message) || "Could not update shared note.");
      }
    } catch (err) {
      notify("error", "Update Failed", "Unable to save changes right now.");
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
    return;
  }

  // Owner editing their own note
  if (!session || !session.userId || !session.sessionToken) {
    notify("error", "Session Expired", "Please sign in again before saving notes.");
    return;
  }
  mutationEpoch++;
  const nextReminderAt = getNoteReminderAt({ Reminder_At: editReminderAt });
  const editSnapshot = {
    Title: title,
    Category: category,
    Content: content,
    Color: editColor,
    Background: editBackground,
    Pinned: nextPinned,
    Reminder_At: nextReminderAt,
    Attachments: editAttachments.slice(),
    Updated_At: istNow
  };
  setNoteMeta(noteId, {
    background: editBackground,
    attachments: editAttachments,
    fontSize: editFontSize,
    reminderRepeat: nextReminderAt ? (editReminderRepeat || "none") : "none"
  });
  setPinOverride(noteId, nextPinned);
  setReminderOverride(noteId, nextReminderAt);
  const existingNote = notes.find((n) => n.Note_ID === noteId);
  if (!existingNote && noteId.startsWith("TEMP_")) {
    const newNoteObj = Object.assign(
      {
        Note_ID: noteId,
        User_ID: session.userId,
        Date_Time: istNow,
        Status: "Active",
        Trashed_At: "N/A",
        Sort_Order: 0
      },
      editSnapshot,
      {
        _localEdited: true,
        _localPinDirty: true,
        _localReminderDirty: true
      }
    );
    notes.forEach((n) => {
      if (n.Status === "Active") n.Sort_Order = Number(n.Sort_Order || 0) + 1;
    });
    notes.unshift(newNoteObj);
    if (pendingNewFabNoteId === noteId) pendingNewFabNoteId = "";
    saveCache();
    renderWorkspace();
    if (!opts.silentClose) {
      closeEditModal({ skipAutoSave: true });
      notify(
        "success",
        "Note Saved",
        nextReminderAt
          ? "Saved with reminder for " + formatReminderLabelText(nextReminderAt).replace(/^Due · /, "") + "."
          : "Saved successfully."
      );
    }
    if (navigator.onLine !== false) {
      syncCreateNoteToServer(noteId, {
        title: editSnapshot.Title,
        category: editSnapshot.Category,
        content: editSnapshot.Content,
        color: editSnapshot.Color,
        background: getNormalizedBackgroundKey(editSnapshot.Background),
        pinned: nextPinned,
        reminderAt: nextReminderAt,
        attachments: editAttachments.slice()
      });
    }
    return;
  }
  notes = notes.map((n) =>
    n.Note_ID === noteId
      ? Object.assign({}, n, editSnapshot, {
          _localEdited: n.Note_ID.startsWith("TEMP_") ? true : n._localEdited,
          _localPinDirty: n.Note_ID.startsWith("TEMP_") ? true : n._localPinDirty,
          _localReminderDirty: n.Note_ID.startsWith("TEMP_") ? true : n._localReminderDirty
        })
      : n
  );
  saveCache();
  renderWorkspace();
  if (!opts.silentClose) {
    closeEditModal({ skipAutoSave: true });
    notify(
      "success",
      "Note Saved",
      nextReminderAt
        ? "Saved with reminder for " + formatReminderLabelText(nextReminderAt).replace(/^Due · /, "") + "."
        : "Saved successfully."
    );
  }
  syncServerEditNote(noteId, editSnapshot, nextPinned, nextReminderAt, istNow);
}

document.getElementById("edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (editModalMode !== "edit") return;
  await persistCurrentEditNote({ silentClose: false });
});

async function toggleArchiveCurrentEditNote() {
  if (editModalMode !== "edit") return;
  if (editModalIsCollab) {
    await persistCurrentEditNote({ silentClose: false });
    return;
  }
  if (!session || !session.userId || !session.sessionToken) {
    notify("error", "Session Expired", "Please sign in again before archiving notes.");
    return;
  }
  const noteIdEl = document.getElementById("edit-id");
  const noteId = noteIdEl ? String(noteIdEl.value || "") : "";
  if (!noteId) return;

  if (editChecklistMode) syncChecklistToHiddenInput();
  else syncEditorToHiddenInput();
  const titleVal = ((document.getElementById("edit-title") && document.getElementById("edit-title").value) || "").trim();
  const contentVal = ((document.getElementById("edit-content") && document.getElementById("edit-content").value) || "").trim();
  let existing = notes.find((n) => n.Note_ID === noteId);

  if (!existing && noteId.startsWith("TEMP_")) {
    if (!titleVal && !contentVal && editAttachments.length === 0) {
      closeEditModal({ skipAutoSave: true });
      notify("info", "Empty Note Discarded", "Add a title, text, or attachment to save or archive a note.", 2400);
      return;
    }
    await persistCurrentEditNote({ silentClose: true });
    existing = notes.find((n) => n.Note_ID === noteId);
    if (!existing) return;
  } else if (existing) {
    const currentSnap = getEditNoteSnapshotKey();
    if (editInitialSnapshot && currentSnap !== editInitialSnapshot) {
      await persistCurrentEditNote({ silentClose: true });
      existing = notes.find((n) => n.Note_ID === noteId) || existing;
    }
  }

  if (!existing) return;

  if (existing.Status === "Archived") {
    const wasPinned = Boolean(editPinned);
    closeEditModal({ skipAutoSave: true });
    await unarchiveNoteSnapshot([{ id: noteId, pinned: wasPinned }]);
    return;
  }

  const prevPinned = isNotePinned(existing) || Boolean(editPinned);
  const istNow = formatIST(new Date());
  mutationEpoch++;
  setPinOverride(noteId, false);
  notes = notes.map((n) =>
    n.Note_ID === noteId
      ? Object.assign({}, n, { Status: "Archived", Pinned: false, Updated_At: istNow })
      : n
  );
  saveCache();
  renderWorkspace();
  closeEditModal({ skipAutoSave: true });

  notify("info", "Note Archived", "Moved out of your active notes.", 5200, {
    actions: [
      {
        label: "Undo",
        onClick: () => unarchiveNoteSnapshot([{ id: noteId, pinned: prevPinned }])
      }
    ]
  });

  if (navigator.onLine === false) return;
  const targetId = await resolveServerNoteId(noteId);
  if (!targetId || targetId.startsWith("TEMP_")) return;
  try {
    await apiPost({
      action: "archive",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      archived: "true"
    });
  } catch (err) {
    // Silent background retry on next sync
  }
}

const editTopArchiveBtn = document.getElementById("edit-save-btn");
if (editTopArchiveBtn) {
  editTopArchiveBtn.addEventListener("click", () => {
    toggleArchiveCurrentEditNote();
  });
}

async function syncServerEditNote(noteId, editSnapshot, nextPinned, nextReminderAt, istNow) {

  const resolvedId = await resolveServerNoteId(noteId);
  if (!resolvedId || resolvedId.startsWith("TEMP_")) {
    return;
  }
  noteId = resolvedId;

  if (navigator.onLine === false) return;
  try {
    const subId = nextReminderAt
      ? await waitForOneSignalSubscriptionId(2500)
      : getOneSignalSubscriptionId();
    const res = await apiPost({
      action: "edit",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId,
      title: editSnapshot.Title,
      category: editSnapshot.Category,
      content: editSnapshot.Content,
      color: editSnapshot.Color,
      background: getNormalizedBackgroundKey(editSnapshot.Background),
      pinned: String(nextPinned),
      reminderAt: nextReminderAt,
      subscriptionId: subId,
      attachments: serializeAttachmentsForServer(editSnapshot.Attachments)
    });
    if (res.success && res.data) {
      if (typeof res.data.Pinned === "boolean") {
        clearPinOverride(noteId);
      }
      if (Object.prototype.hasOwnProperty.call(res.data, "Reminder_At")) {
        clearReminderOverride(noteId);
      }
      const mergedServerBg =
        Object.prototype.hasOwnProperty.call(res.data, "Background")
          ? getNormalizedBackgroundKey(res.data.Background)
          : getNormalizedBackgroundKey(editSnapshot.Background);
      setNoteMeta(noteId, { background: mergedServerBg });
      const updated = Object.assign({}, res.data, {
        Background: mergedServerBg,
        Pinned: typeof res.data.Pinned === "boolean" ? res.data.Pinned : nextPinned,
        Reminder_At: Object.prototype.hasOwnProperty.call(res.data, "Reminder_At")
          ? getNoteReminderAt(res.data)
          : nextReminderAt
      });
      // Only overwrite if user hasn't made another newer local edit while in flight
      notes = notes.map((n) =>
        n.Note_ID === noteId && n.Updated_At === istNow ? updated : n
      );
      saveCache(); renderWorkspace();
      if (nextReminderAt) {
        const targetSubId = updated.Subscription_ID || (session && (session.lastDeviceId || session.latestDeviceId)) || subId;
        scheduleOneSignalReminderPush({
          subscriptionId: targetSubId,
          title: updated.Title || editSnapshot.Title || "NoteVault Reminder",
          message: updated.Content || editSnapshot.Content || "You have a scheduled note reminder.",
          sendAfter: nextReminderAt
        });
      }
    } else {
      notify("error", "Update Failed", (res && res.message) || "Could not update note.");
    }
  } catch (err) {
    notify("error", "Update Failed", (err && err.message) ? err.message : "Unable to save changes right now.");
  }
}

// PWA Install Prompt, Offline Banner, Standalone Auto-Hide & Auto-Updating Service Worker
const pwaController = window.SheetKeepPWA
  ? window.SheetKeepPWA.initPWA({
      onNotify: notify,
      isSignedIn: false,
      onOffline: () => {},
      onOnline: () => {
        notify("success", "Back Online", "Connection restored.", 3000);
        if (session) {
          persistSessionCookie(Object.assign({}, session, { theme: currentTheme })).finally(() => {
            syncFromSheets(true, false);
            refreshSharingState();
          });
        }
      }
    })
  : null;

// OneSignal Web Push Notifications (v16 SDK) Helpers & UI Wiring
const ONESIGNAL_SUB_ID_STORAGE_KEY = "sheetkeep_onesignal_sub_id";

function getCachedOneSignalSubId() {
  if (typeof window !== "undefined" && typeof window.__sheetKeepOneSignalSubId === "string") {
    const mem = window.__sheetKeepOneSignalSubId.trim();
    if (mem) return mem;
  }
  const stored = safeStorage.get(ONESIGNAL_SUB_ID_STORAGE_KEY);
  return typeof stored === "string" ? stored.trim() : "";
}

function persistOneSignalSubId(subId) {
  const clean = typeof subId === "string" ? subId.trim() : "";
  if (!clean) return "";
  if (typeof window !== "undefined") {
    window.__sheetKeepOneSignalSubId = clean;
  }
  safeStorage.set(ONESIGNAL_SUB_ID_STORAGE_KEY, clean);
  return clean;
}

function clearPersistedOneSignalSubId() {
  if (typeof window !== "undefined") {
    window.__sheetKeepOneSignalSubId = "";
  }
  safeStorage.remove(ONESIGNAL_SUB_ID_STORAGE_KEY);
}

function getOneSignalSubscriptionId() {
  const os = typeof window !== "undefined" ? window.OneSignal : null;
  const cached =
    typeof Notification !== "undefined" && Notification.permission === "denied"
      ? ""
      : getCachedOneSignalSubId();

  let subId = "";
  if (
    window.SheetKeepUtils &&
    typeof window.SheetKeepUtils.getSafeOneSignalSubscriptionId === "function"
  ) {
    subId = window.SheetKeepUtils.getSafeOneSignalSubscriptionId(os, cached);
  } else {
    try {
      const pushSub = os && os.User && os.User.PushSubscription;
      const live = pushSub && typeof pushSub.id === "string" ? pushSub.id.trim() : "";
      if (live) {
        subId = live;
      } else if (!(pushSub && pushSub.optedIn === false)) {
        subId = cached;
      }
    } catch (_err) {
      subId = cached;
    }
  }
  if (subId && subId !== getCachedOneSignalSubId()) {
    persistOneSignalSubId(subId);
  }
  return subId;
}

function extractSubIdFromEvent(event, OneSignal) {
  if (
    window.SheetKeepUtils &&
    typeof window.SheetKeepUtils.extractSubscriptionIdFromChangeEvent === "function"
  ) {
    return window.SheetKeepUtils.extractSubscriptionIdFromChangeEvent(event, OneSignal);
  }
  try {
    const evId = event && event.current && typeof event.current.id === "string" ? event.current.id.trim() : "";
    if (evId) return evId;
    const live = OneSignal && OneSignal.User && OneSignal.User.PushSubscription && OneSignal.User.PushSubscription.id;
    return typeof live === "string" ? live.trim() : "";
  } catch (_err) {
    return "";
  }
}

function waitForOneSignalSubscriptionId(timeoutMs) {
  const immediate = getOneSignalSubscriptionId();
  if (immediate) return Promise.resolve(immediate);

  const waitMs = typeof timeoutMs === "number" && timeoutMs > 0 ? timeoutMs : 3000;
  const host = typeof window !== "undefined" && window.location ? String(window.location.hostname || "").toLowerCase() : "";
  const protocol = typeof window !== "undefined" && window.location ? String(window.location.protocol || "").toLowerCase() : "";
  const hasOneSignal = typeof window !== "undefined" && Boolean(window.OneSignal || window.__sheetKeepOneSignalReady);
  const isTargetHost =
    protocol === "https:" ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    (typeof window !== "undefined" && window.__forceOneSignalInit === true);

  if (!hasOneSignal && !isTargetHost) return Promise.resolve("");
  if (typeof Notification !== "undefined" && Notification.permission === "denied") {
    return Promise.resolve("");
  }

  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    let cleanup = null;

    const finish = (rawId) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (typeof cleanup === "function") {
        try { cleanup(); } catch (_e) {}
      }
      const clean = typeof rawId === "string" ? rawId.trim() : "";
      if (clean) persistOneSignalSubId(clean);
      resolve(clean);
    };

    timer = setTimeout(() => {
      finish(getOneSignalSubscriptionId());
    }, waitMs);

    const runWithOneSignal = (OneSignal) => {
      if (settled || !OneSignal) return;
      const directId = extractSubIdFromEvent(null, OneSignal);
      if (directId) {
        finish(directId);
        return;
      }
      try {
        const pushSub = OneSignal.User && OneSignal.User.PushSubscription;
        if (pushSub && typeof pushSub.addEventListener === "function") {
          const handler = (event) => {
            const nextId = extractSubIdFromEvent(event, OneSignal);
            if (nextId) {
              finish(nextId);
            }
          };
          pushSub.addEventListener("change", handler);
          cleanup = () => {
            if (typeof pushSub.removeEventListener === "function") {
              pushSub.removeEventListener("change", handler);
            }
          };
        }
      } catch (_err) {}
    };

    if (typeof window !== "undefined" && window.__sheetKeepOneSignalReady && window.OneSignal) {
      runWithOneSignal(window.OneSignal);
    } else if (typeof window !== "undefined") {
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(runWithOneSignal);
    }
  });
}

function isOneSignalSubscribed() {
  try {
    const os = typeof window !== "undefined" ? window.OneSignal : null;
    if (os && os.User && os.User.PushSubscription) {
      const optedIn = Boolean(os.User.PushSubscription.optedIn);
      const hasId = Boolean(getOneSignalSubscriptionId());
      if (optedIn && hasId) return true;
      if (os.Notifications && os.Notifications.permission === true && hasId) return true;
    }
  } catch (_err) {}
  return false;
}

function syncNotificationButtonsUI() {
  const subscribed = isOneSignalSubscribed();
  const browserPerm =
    typeof Notification !== "undefined" ? Notification.permission : "unsupported";
  const isAllowed =
    window.SheetKeepUtils &&
    typeof window.SheetKeepUtils.shouldHideNotificationPrompt === "function"
      ? window.SheetKeepUtils.shouldHideNotificationPrompt({ subscribed, permission: browserPerm })
      : subscribed || browserPerm === "granted";
  const denied = !subscribed && browserPerm === "denied";

  const headerBtn = document.getElementById("header-notifications-btn");
  const headerLbl = document.getElementById("header-notifications-label");
  const headerOff = document.getElementById("header-notifications-icon-off");
  const headerOn = document.getElementById("header-notifications-icon-on");

  if (headerBtn) {
    const label = isAllowed
      ? "Notifications Enabled"
      : denied
        ? "Notifications Blocked"
        : "Enable Notifications";
    headerBtn.classList.toggle("hidden", isAllowed);
    headerBtn.classList.toggle("inline-flex", !isAllowed);
    headerBtn.setAttribute("aria-hidden", String(isAllowed));
    headerBtn.setAttribute("aria-pressed", String(subscribed));
    headerBtn.setAttribute("aria-label", label);
    headerBtn.title = label;
    headerBtn.classList.toggle("notif-btn-enabled", subscribed);
    headerBtn.classList.toggle("notif-btn-blocked", denied);
    headerBtn.disabled = isAllowed;
    if (headerLbl) headerLbl.textContent = label;
    if (headerOff) headerOff.classList.toggle("hidden", subscribed);
    if (headerOn) headerOn.classList.toggle("hidden", !subscribed);
  }

  const profSection = document.getElementById("profile-notifications-section");
  if (profSection) {
    profSection.classList.toggle("hidden", isAllowed);
    profSection.classList.toggle("flex", !isAllowed);
    profSection.setAttribute("aria-hidden", String(isAllowed));
  }

  const profBtn = document.getElementById("profile-notifications-btn");
  const profLbl = document.getElementById("profile-notifications-label");
  const profOff = document.getElementById("profile-notifications-icon-off");
  const profOn = document.getElementById("profile-notifications-icon-on");
  const profStatus = document.getElementById("profile-notifications-status");

  if (profBtn) {
    const label = isAllowed
      ? "Enabled"
      : denied
        ? "Blocked"
        : "Enable";
    profBtn.setAttribute("aria-pressed", String(isAllowed));
    profBtn.classList.toggle("notif-btn-enabled", isAllowed);
    profBtn.classList.toggle("notif-btn-blocked", denied);
    profBtn.disabled = isAllowed;
    if (profLbl) profLbl.textContent = label;
    if (profOff) profOff.classList.toggle("hidden", isAllowed);
    if (profOn) profOn.classList.toggle("hidden", !isAllowed);
  }

  if (profStatus) {
    const subId = getOneSignalSubscriptionId();
    const initErr = typeof window !== "undefined" && window.__sheetKeepOneSignalInitError
      ? String(window.__sheetKeepOneSignalInitError)
      : "";
    if (subscribed) {
      profStatus.textContent = subId
        ? "Notifications are enabled on this device."
        : "Notifications are enabled on this device. Finishing setup...";
    } else if (initErr) {
      if (typeof window !== "undefined" && window.__lastLoggedNotifInitErr !== initErr) {
        window.__lastLoggedNotifInitErr = initErr;
        if (typeof console !== "undefined" && typeof console.debug === "function") {
          console.debug("[Notifications] Init notice:", initErr);
        }
      }
      profStatus.textContent = "Notifications are temporarily unavailable.";
    } else if (denied) {
      profStatus.textContent =
        "Notifications are blocked in your browser settings. Allow notifications for this site to receive reminder alerts.";
    } else if (browserPerm === "unsupported") {
      profStatus.textContent =
        "Push notifications are not supported in this browser. On iPhone/iPad, install NoteVault to your Home Screen first.";
    } else if (browserPerm === "granted" && subId) {
      profStatus.textContent = "Notifications are enabled on this device.";
    } else {
      profStatus.textContent =
        "Receive real-time alerts on your mobile and desktop browsers for scheduled note reminders.";
    }
  }
}

let lastSyncedOneSignalSubId = "";
let subscriptionSyncInFlight = false;
async function syncSubscriptionIdToServer(force) {
  const subId = getOneSignalSubscriptionId();
  if (!subId || !session || !session.userId || !session.sessionToken) return;
  if (navigator.onLine === false || subscriptionSyncInFlight) return;
  if (!force && subId === lastSyncedOneSignalSubId) return;
  subscriptionSyncInFlight = true;
  try {
    const res = await apiPost({
      action: "sync_subscription",
      userId: session.userId,
      sessionToken: session.sessionToken,
      last_device_id: subId,
      lastDeviceId: subId,
      latestDeviceId: subId,
      subscriptionId: subId
    });
    if (res && res.success) {
      lastSyncedOneSignalSubId = subId;
      if (session && (session.lastDeviceId !== subId || session.latestDeviceId !== subId)) {
        session = Object.assign({}, session, { lastDeviceId: subId, latestDeviceId: subId });
        persistLocalSession(session);
        persistSessionCookie(session);
      }
      if (res.data && res.data.updatedCount > 0) {
        notes = notes.map((n) => {
          if (!n || n.Status !== "Active" || !getNoteReminderAt(n)) return n;
          const prevErr = getCleanReminderError(n);
          const clearErr =
            prevErr.indexOf("Missing Subscription_ID") !== -1 ||
            prevErr.indexOf("Missing LatestDeviceID") !== -1 ||
            n.Reminder_Sent === "Failed";
          return Object.assign({}, n, {
            Subscription_ID: subId,
            Reminder_Sent: n.Reminder_Sent === "Failed" ? "No" : n.Reminder_Sent,
            Reminder_Error: clearErr ? "" : n.Reminder_Error
          });
        });
        saveCache();
        renderWorkspace();
      }
    } else if (res && res.message) {
      console.warn("[NoteVault] Failed to sync LatestDeviceID:", res.message);
    }
  } catch (err) {
    console.warn("[NoteVault] Failed to sync LatestDeviceID:", err && err.message ? err.message : err);
  } finally {
    subscriptionSyncInFlight = false;
  }
}

async function handleEnableNotificationsClick() {
  if (isOneSignalSubscribed()) {
    syncNotificationButtonsUI();
    syncSubscriptionIdToServer(false);
    return;
  }

  if (typeof Notification === "undefined") {
    notify(
      "info",
      "Not Supported",
      "This browser does not support push notifications. On iOS, add NoteVault to your Home Screen first."
    );
    return;
  }

  if (Notification.permission === "denied") {
    notify(
      "warning",
      "Notifications Blocked",
      "Please allow notifications for this site in your browser settings and try again."
    );
    syncNotificationButtonsUI();
    return;
  }

  const headerBtn = document.getElementById("header-notifications-btn");
  const profBtn = document.getElementById("profile-notifications-btn");
  if (headerBtn) headerBtn.disabled = true;
  if (profBtn) profBtn.disabled = true;

  try {
    if (window.__sheetKeepOneSignalReady && window.OneSignal && window.OneSignal.Notifications) {
      if (typeof window.OneSignal.Notifications.requestPermission === "function") {
        await window.OneSignal.Notifications.requestPermission();
      }
      if (
        window.OneSignal.User &&
        window.OneSignal.User.PushSubscription &&
        Notification.permission === "granted" &&
        !window.OneSignal.User.PushSubscription.optedIn &&
        typeof window.OneSignal.User.PushSubscription.optIn === "function"
      ) {
        await window.OneSignal.User.PushSubscription.optIn();
      }

      // Wait for OneSignal v16 to finish generating PushSubscription.id (via immediate read or 'change' event)
      let capturedSubId = "";
      if (Notification.permission === "granted") {
        capturedSubId = await waitForOneSignalSubscriptionId(4500);
      }

      syncNotificationButtonsUI();
      if (capturedSubId) {
        syncSubscriptionIdToServer(true);
        notify("success", "Notifications Enabled", "Alerts are active for your scheduled reminders.");
      } else if (Notification.permission === "denied") {
        notify("warning", "Permission Denied", "Notifications were blocked in your browser.");
      } else if (Notification.permission === "granted") {
        notify(
          "info",
          "Almost Ready",
          "Notifications enabled! Finishing setup in the background."
        );
      } else {
        notify("info", "Almost Ready", "Complete the browser prompt to enable notifications.");
      }
    } else {
      const initErr = typeof window !== "undefined" && window.__sheetKeepOneSignalInitError
        ? String(window.__sheetKeepOneSignalInitError)
        : "";
      if (initErr) {
        console.error("[Notifications] Init error on click:", initErr);
        notify("error", "Notifications Unavailable", initErr.slice(0, 320));
      } else {
        notify("info", "Setting Up", "Notifications are still starting up. Please try again in a moment.");
      }
    }
  } catch (err) {
    console.error("[Notifications] Enable failed:", err);
    notify("error", "Notifications Unavailable", "Something went wrong. Please try again.");
  } finally {
    if (headerBtn && !isOneSignalSubscribed()) headerBtn.disabled = false;
    if (profBtn && !isOneSignalSubscribed()) profBtn.disabled = false;
    syncNotificationButtonsUI();
  }
}

const oneSignalListenerTargets = typeof WeakSet !== "undefined" ? new WeakSet() : null;
function attachOneSignalListeners(OneSignal) {
  const onSubChange = (event) => {
    const nextId = extractSubIdFromEvent(event, OneSignal);
    if (nextId) {
      persistOneSignalSubId(nextId);
    } else if (event && event.current && event.current.optedIn === false) {
      clearPersistedOneSignalSubId();
    }
    syncNotificationButtonsUI();
    syncSubscriptionIdToServer(false);
  };
  try {
    const pushSub = OneSignal && OneSignal.User && OneSignal.User.PushSubscription;
    if (
      pushSub &&
      typeof pushSub.addEventListener === "function" &&
      (!oneSignalListenerTargets || !oneSignalListenerTargets.has(pushSub))
    ) {
      if (oneSignalListenerTargets) oneSignalListenerTargets.add(pushSub);
      pushSub.addEventListener("change", onSubChange);
    }
    const notifs = OneSignal && OneSignal.Notifications;
    if (
      notifs &&
      typeof notifs.addEventListener === "function" &&
      (!oneSignalListenerTargets || !oneSignalListenerTargets.has(notifs))
    ) {
      if (oneSignalListenerTargets) oneSignalListenerTargets.add(notifs);
      notifs.addEventListener("permissionChange", () => onSubChange(null));
    }
  } catch (_err) {}
  onSubChange(null);
}

(function initOneSignalNotificationsUI() {
  const headerBtn = document.getElementById("header-notifications-btn");
  const profBtn = document.getElementById("profile-notifications-btn");
  if (headerBtn) headerBtn.addEventListener("click", handleEnableNotificationsClick);
  if (profBtn) profBtn.addEventListener("click", handleEnableNotificationsClick);

  window.__onSheetKeepSubscriptionChange = (nextId) => {
    if (nextId) {
      persistOneSignalSubId(nextId);
    }
    syncNotificationButtonsUI();
    syncSubscriptionIdToServer(false);
  };
  window.__onSheetKeepOneSignalReady = attachOneSignalListeners;

  if (window.__sheetKeepOneSignalReady && window.OneSignal) {
    attachOneSignalListeners(window.OneSignal);
  } else {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(function (OneSignal) {
      if (window.__sheetKeepOneSignalReady) {
        attachOneSignalListeners(OneSignal);
      }
    });
  }
  if (typeof window !== "undefined") {
    window.addEventListener("focus", syncNotificationButtonsUI);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") {
        syncNotificationButtonsUI();
      }
    });
  }
  if (typeof navigator !== "undefined" && navigator.permissions && typeof navigator.permissions.query === "function") {
    try {
      navigator.permissions.query({ name: "notifications" }).then((permStatus) => {
        if (permStatus && typeof permStatus.addEventListener === "function") {
          permStatus.addEventListener("change", syncNotificationButtonsUI);
        }
      }).catch(() => {});
    } catch (_err) {}
  }
  syncNotificationButtonsUI();
})();

// Horizontal scrolling via mouse wheel up/down or mouse drag
function enableHorizontalWheelAndDragScroll(el) {
  if (!el) return;

  el.addEventListener(
    "wheel",
    (e) => {
      if (el.scrollWidth <= el.clientWidth) return;
      const delta =
        window.SheetKeepUtils &&
        typeof window.SheetKeepUtils.computeHorizontalWheelDelta === "function"
          ? window.SheetKeepUtils.computeHorizontalWheelDelta(e, el.clientWidth)
          : e.deltaY && Math.abs(e.deltaY) >= Math.abs(e.deltaX || 0)
            ? e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? Math.max(100, el.clientWidth) : 1)
            : 0;
      if (delta !== 0) {
        e.preventDefault();
        el.scrollLeft += delta;
      }
    },
    { passive: false }
  );

  let isDragging = false;
  let dragMoved = false;
  let startX = 0;
  let startScrollLeft = 0;

  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (el.scrollWidth <= el.clientWidth) return;
    isDragging = true;
    dragMoved = false;
    startX = e.clientX;
    startScrollLeft = el.scrollLeft;
  });

  window.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 5) {
      dragMoved = true;
      el.classList.add("cursor-grabbing");
      el.scrollLeft = startScrollLeft - dx;
    }
  });

  window.addEventListener("pointerup", () => {
    if (!isDragging) return;
    isDragging = false;
    el.classList.remove("cursor-grabbing");
    if (dragMoved) {
      setTimeout(() => {
        dragMoved = false;
      }, 0);
    }
  });

  el.addEventListener(
    "click",
    (e) => {
      if (dragMoved) {
        e.preventDefault();
        e.stopPropagation();
        dragMoved = false;
      }
    },
    true
  );
}

["category-filters", "keep-color-row", "keep-bg-row", "sel-bg-row", "keep-custom-gradient-presets"].forEach((id) => {
  enableHorizontalWheelAndDragScroll(document.getElementById(id));
});

// Init
const pickComposerColor = (k) => {
  selectedColor = k;
  renderColorPicker("composer-colors", selectedColor, pickComposerColor);
  applyComposerSurface();
};
const initialLocalSession =
  window.SheetKeepAuth && typeof window.SheetKeepAuth.loadPersistedSession === "function"
    ? window.SheetKeepAuth.loadPersistedSession(safeStorage)
    : null;
if (initialLocalSession) {
  const storedBootTheme = safeStorage.get("sheetkeep_theme");
  const hasStoredBootTheme = storedBootTheme === "light" || storedBootTheme === "dark" || storedBootTheme === "system";
  applyTheme(hasStoredBootTheme ? storedBootTheme : (initialLocalSession.theme || "system"));
} else {
  currentTheme = normalizeThemeMode(safeStorage.get("sheetkeep_theme"));
  ensureSystemThemeListener();
  if (getPublicShareTokenFromLocation()) {
    applyTheme(currentTheme);
  } else {
    applyLoggedOutWhiteTheme();
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    checkDueReminders();
    if (session && Date.now() - lastBackgroundSyncAt >= AUTO_SYNC_INTERVAL_MS) {
      runBackgroundDataSync();
    } else {
      verifyActiveSessionNow(false);
    }
  }
});
window.addEventListener("focus", () => {
  verifyActiveSessionNow(false);
});
window.addEventListener("online", () => {
  verifyActiveSessionNow(true);
  runBackgroundDataSync();
});

// =========================================================================
// LONG-PRESS CONTEXTUAL MULTI-SELECT BAR & BATCH ACTIONS
// =========================================================================
function cancelSelectionLongPress() {
  if (selectionLongPressTimer) {
    window.clearTimeout(selectionLongPressTimer);
    selectionLongPressTimer = null;
  }
  selectionLongPressStart = null;
}

function getSelectedActiveNotes() {
  if (selectedNoteIds.size === 0) return [];
  return notes.filter((n) => n && n.Status === "Active" && selectedNoteIds.has(n.Note_ID));
}

function openSelectionMenu() {
  const menu = document.getElementById("note-selection-menu");
  const trigger = document.getElementById("sel-bar-more-btn");
  if (!menu) return;
  menu.classList.remove("hidden");
  if (trigger) trigger.setAttribute("aria-expanded", "true");
}

function closeSelectionMenu() {
  const menu = document.getElementById("note-selection-menu");
  const trigger = document.getElementById("sel-bar-more-btn");
  if (menu) menu.classList.add("hidden");
  if (trigger) trigger.setAttribute("aria-expanded", "false");
}

function toggleSelectionMenu() {
  const menu = document.getElementById("note-selection-menu");
  if (!menu) return;
  if (menu.classList.contains("hidden")) openSelectionMenu();
  else closeSelectionMenu();
}

function renderSelectionUI() {
  const bar = document.getElementById("note-selection-bar");
  const countEl = document.getElementById("sel-bar-count");
  const pinBtn = document.getElementById("sel-bar-pin-btn");
  const selected = getSelectedActiveNotes();
  const count = selected.length;
  const active = count > 0 && activeTab !== "trash" && activeTab !== "profile" && activeTab !== "shared" && activeTab !== "archive";

  if (bar) {
    bar.classList.toggle("hidden", !active);
  }
  document.body.classList.toggle("note-selection-active", active);
  if (!active) {
    closeSelectionMenu();
    closeSelectionColorSheet();
  }
  if (countEl) {
    countEl.textContent = String(count);
  }
  if (pinBtn && active) {
    const allPinned = selected.every((n) => isNotePinned(n));
    pinBtn.setAttribute("aria-pressed", String(allPinned));
    pinBtn.title = allPinned ? "Unpin" : "Pin";
    pinBtn.setAttribute("aria-label", allPinned ? "Unpin selected notes" : "Pin selected notes");
  }

  document.querySelectorAll("#notes-grid .note-card[data-note-id]").forEach((card) => {
    const id = card.dataset.noteId;
    const isSel = active && selectedNoteIds.has(id);
    card.classList.toggle("note-card-selected", isSel);
    card.setAttribute("aria-selected", String(isSel));
  });
}

function syncSelectionStateWithNotes() {
  if (selectedNoteIds.size > 0) {
    const validIds = new Set(notes.filter((n) => n && n.Status === "Active").map((n) => n.Note_ID));
    Array.from(selectedNoteIds).forEach((id) => {
      if (!validIds.has(id)) selectedNoteIds.delete(id);
    });
  }
  renderSelectionUI();
}

function clearNoteSelection(options) {
  cancelSelectionLongPress();
  selectionAutoAddedNoteId = "";
  selectedNoteIds.clear();
  closeSelectionMenu();
  closeSelectionColorSheet();
  renderSelectionUI();
  if (!(options && options.skipRender)) {
    const query = ((document.getElementById("search-input") && document.getElementById("search-input").value) || "").trim();
    const showDragHandle = activeTab === "notes" && !query && selectedTags.length === 0 && notes.filter((n) => n.Status === "Active").length > 1;
    setupSortable(showDragHandle);
  }
}

function toggleNoteSelection(noteId) {
  if (!noteId) return;
  if (selectedNoteIds.has(noteId)) {
    selectedNoteIds.delete(noteId);
  } else {
    selectedNoteIds.add(noteId);
  }
  renderSelectionUI();
  if (selectedNoteIds.size === 0) {
    clearNoteSelection();
  } else {
    setupSortable(false);
  }
}

function bindNoteCardSelectionGestures(card, noteId) {
  if (!card || !noteId || card.dataset.selBound === "1") return;
  card.dataset.selBound = "1";

  const finalizeSelectionGesture = () => {
    cancelSelectionLongPress();
    if (!isNoteDragging && selectionAutoAddedNoteId) {
      selectionAutoAddedNoteId = "";
      if (selectedNoteIds.size > 0) {
        setupSortable(false);
      }
    }
  };

  card.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (activeTab !== "notes") return;
    if (isNoteDragging) return;
    if (e.target && e.target.closest("button, a, input, textarea, select, .drag-handle")) return;
    cancelSelectionLongPress();
    selectionAutoAddedNoteId = "";
    const isTouchGesture = e.pointerType === "touch" || e.pointerType === "pen";
    selectionLongPressStart = { x: e.clientX, y: e.clientY, noteId, pointerId: e.pointerId, isTouchGesture };
    selectionLongPressTimer = window.setTimeout(() => {
      selectionLongPressTimer = null;
      if (!selectionLongPressStart || isNoteDragging) return;
      const targetId = selectionLongPressStart.noteId;
      const deferDisableSortable = selectionLongPressStart.isTouchGesture && sortableWholeCardMode;
      selectionLongPressStart = null;
      selectionSuppressClickUntil = Date.now() + 650;
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try { navigator.vibrate(15); } catch (err) {}
      }
      if (window.getSelection) {
        try { window.getSelection().removeAllRanges(); } catch (err) {}
      }
      const wasAlreadySelected = selectedNoteIds.has(targetId);
      selectedNoteIds.add(targetId);
      if (!wasAlreadySelected) {
        selectionAutoAddedNoteId = targetId;
      }
      renderSelectionUI();
      if (!deferDisableSortable) {
        setupSortable(false);
      }
    }, 480);
  });

  card.addEventListener("pointermove", (e) => {
    if (isNoteDragging) {
      cancelSelectionLongPress();
      return;
    }
    if (!selectionLongPressStart || !selectionLongPressTimer) return;
    const dx = e.clientX - selectionLongPressStart.x;
    const dy = e.clientY - selectionLongPressStart.y;
    if (Math.hypot(dx, dy) > 8) {
      cancelSelectionLongPress();
    }
  });

  card.addEventListener("pointerup", finalizeSelectionGesture);
  card.addEventListener("pointercancel", finalizeSelectionGesture);
  card.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") cancelSelectionLongPress();
  });

  card.addEventListener("contextmenu", (e) => {
    if (
      isNoteDragging ||
      selectionLongPressTimer ||
      selectedNoteIds.size > 0 ||
      Date.now() < selectionSuppressClickUntil ||
      isMobileWholeCardDrag()
    ) {
      e.preventDefault();
    }
  });

  // In active selection mode, tapping anywhere on a card toggles its selection
  // rather than triggering nested pin/edit/share/delete/tag buttons.
  card.addEventListener("click", (e) => {
    if (isNoteDragging || Date.now() < selectionSuppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (selectedNoteIds.size > 0) {
      e.preventDefault();
      e.stopPropagation();
      toggleNoteSelection(noteId);
    }
  }, true);
}

async function togglePinSelectedNotes() {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const nextPinned = !selected.every((n) => isNotePinned(n));
  const ids = new Set(selected.map((n) => n.Note_ID));
  const istNow = formatIST(new Date());
  mutationEpoch++;

  notes = notes.map((n) =>
    ids.has(n.Note_ID)
      ? Object.assign({}, n, {
          Pinned: nextPinned,
          Updated_At: istNow,
          _localPinDirty: n.Note_ID.startsWith("TEMP_") ? true : n._localPinDirty
        })
      : n
  );
  selected.forEach((n) => setPinOverride(n.Note_ID, nextPinned));
  saveCache();
  renderWorkspace();
  notify(
    "success",
    nextPinned ? (selected.length > 1 ? selected.length + " Notes Pinned" : "Pinned to Top") : (selected.length > 1 ? selected.length + " Notes Unpinned" : "Unpinned"),
    nextPinned ? "Selected note(s) pinned to top." : "Selected note(s) unpinned.",
    2600
  );

  if (navigator.onLine === false) return;
  for (const item of selected) {
    const targetId = await resolveServerNoteId(item.Note_ID);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "pin",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      pinned: String(nextPinned)
    }).then((res) => {
      if (res && res.success) clearPinOverride(targetId);
    }).catch(() => {});
  }
}

function openSelectionReminderModal() {
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const modal = document.getElementById("edit-reminder-modal");
  if (!modal) return;
  selectionModalTarget = true;
  editReminderOpen = true;
  editReminderAt = selected.length === 1 ? getNoteReminderAt(selected[0]) : "";
  editReminderRepeat = selected.length === 1 && editReminderAt ? (getNoteMeta(selected[0].Note_ID).reminderRepeat || "none") : "none";
  editReminderSource = editReminderAt ? "custom" : "none";
  syncReminderControls("edit", editReminderAt, true);
  setReminderModalView("sheet");
  modal.classList.remove("hidden");
}

async function applyReminderToSelectedNotes(nextReminderAt, nextRepeat) {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const normRem = nextReminderAt ? getNoteReminderAt({ Reminder_At: nextReminderAt }) : "";
  const cleanRepeat = normRem ? (nextRepeat || "none") : "none";
  const ids = new Set(selected.map((n) => n.Note_ID));
  const istNow = formatIST(new Date());
  mutationEpoch++;

  notes = notes.map((n) =>
    ids.has(n.Note_ID)
      ? Object.assign({}, n, {
          Reminder_At: normRem,
          Reminder_Sent: "No",
          Reminder_Error: "",
          Updated_At: istNow
        })
      : n
  );
  selected.forEach((n) => {
    setReminderOverride(n.Note_ID, normRem);
    setNoteMeta(n.Note_ID, { reminderRepeat: cleanRepeat });
  });
  clearNoteSelection({ skipRender: true });
  saveCache();
  renderWorkspace();
  notify(
    normRem ? "success" : "info",
    normRem ? "Reminder Set" : "Reminder Cleared",
    normRem
      ? "Scheduled for " + formatReminderLabelText(normRem).replace(/^Due · /, "") + "."
      : "Removed reminder from selected note(s).",
    3000
  );

  if (navigator.onLine === false) return;
  const subId = normRem
    ? await waitForOneSignalSubscriptionId(2500)
    : getOneSignalSubscriptionId();
  for (const item of selected) {
    const targetId = await resolveServerNoteId(item.Note_ID);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "reminder",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      reminderAt: normRem,
      subscriptionId: subId
    }).then((res) => {
      if (res && res.success && res.data && Object.prototype.hasOwnProperty.call(res.data, "Reminder_At")) {
        clearReminderOverride(targetId);
        if (normRem) {
          const targetSubId = res.data.Subscription_ID || (session && (session.lastDeviceId || session.latestDeviceId)) || subId;
          scheduleOneSignalReminderPush({
            subscriptionId: targetSubId,
            title: res.data.Title || item.Title || "NoteVault Reminder",
            message: res.data.Content || item.Content || "You have a scheduled note reminder.",
            sendAfter: normRem
          });
        }
      }
    }).catch((err) => {
      console.error("[Reminders] Batch reminder update error:", err);
    });
  }
}

function openSelectionColorSheet() {
  const sheet = document.getElementById("note-selection-color-sheet");
  if (!sheet) return;
  closeSelectionMenu();
  renderSelectionColorControls();
  sheet.classList.remove("hidden");
}

function closeSelectionColorSheet() {
  const sheet = document.getElementById("note-selection-color-sheet");
  if (sheet) sheet.classList.add("hidden");
}

function renderSelectionColorControls() {
  const themes = window.SheetKeepThemes;
  const colorRow = document.getElementById("sel-color-row");
  const bgRow = document.getElementById("sel-bg-row");
  const selected = getSelectedActiveNotes();
  if (!themes || selected.length === 0) return;

  const firstColor = selected[0].Color || "white";
  const sharedColor = selected.every((n) => (n.Color || "white") === firstColor) ? firstColor : "";
  const firstMeta = getNoteMeta(selected[0].Note_ID);
  const firstBg = (firstMeta && firstMeta.background) || "none";
  const sharedBg = selected.every((n) => ((getNoteMeta(n.Note_ID) || {}).background || "none") === firstBg) ? firstBg : "";
  const light = isLightMode();

  if (colorRow) {
    colorRow.textContent = "";
    themes.SHEET_COLORS.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = sharedColor === c.key;
      btn.className = "keep-swatch-btn shrink-0 " + (active ? "is-active" : "");
      btn.title = c.label;
      btn.setAttribute("aria-label", "Color " + c.label);
      btn.setAttribute("aria-pressed", String(active));
      btn.style.backgroundColor = light ? c.swatchLight : c.swatchDark;
      btn.style.border = light ? "1.5px solid rgba(15,23,42,0.18)" : "1.5px solid rgba(255,255,255,0.22)";
      if (c.isNone) {
        btn.innerHTML =
          '<svg class="h-5 w-5" style="color:' + (light ? "#1f2937" : "#e2e8f0") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/><line x1="4" y1="4" x2="20" y2="20"/></svg>';
      }
      if (active) {
        const badge = document.createElement("span");
        badge.className = "keep-check-badge";
        badge.innerHTML = '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>';
        btn.appendChild(badge);
      }
      btn.addEventListener("click", () => {
        applyColorToSelectedNotes(c.key);
        renderSelectionColorControls();
      });
      colorRow.appendChild(btn);
    });
  }

  if (bgRow) {
    bgRow.textContent = "";
    const parsedSharedGrad =
      typeof themes.parseCustomGradientKey === "function"
        ? themes.parseCustomGradientKey(sharedBg)
        : null;
    themes.BACKGROUNDS.forEach((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = b.isCustomPreset ? Boolean(parsedSharedGrad) : sharedBg === b.key;
      btn.className = "keep-bg-btn shrink-0 " + (active ? "is-active" : "");
      btn.title = b.label;
      btn.setAttribute("aria-label", "Background " + b.label);
      btn.setAttribute("aria-pressed", String(active));
      btn.style.border = light ? "1.5px solid rgba(15,23,42,0.16)" : "1.5px solid rgba(255,255,255,0.22)";

      const thumb = document.createElement("span");
      thumb.className = "keep-bg-thumb";
      if (b.isNone) {
        thumb.style.backgroundColor = light ? "#ffffff" : "#1f2937";
        thumb.innerHTML =
          '<svg class="h-6 w-6 opacity-70 relative z-[1]" style="color:' + (light ? "#334155" : "#e2e8f0") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="4" y1="20" x2="20" y2="4"/></svg>';
      } else if (b.isCustomPreset && parsedSharedGrad) {
        thumb.style.backgroundImage =
          "linear-gradient(" + parsedSharedGrad.angle + "deg, " + parsedSharedGrad.color1 + ", " + parsedSharedGrad.color2 + ")";
      } else {
        thumb.style.backgroundImage = 'url("' + b.thumbUrl + '")';
      }
      btn.appendChild(thumb);

      if (active) {
        const badge = document.createElement("span");
        badge.className = "keep-check-badge";
        badge.innerHTML = '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>';
        btn.appendChild(badge);
      }
      btn.addEventListener("click", () => {
        const targetBg = b.isCustomPreset ? (lastCustomGradientKey || "grad:#6366f1:#ec4899:135") : b.key;
        applyBackgroundToSelectedNotes(targetBg);
        renderSelectionColorControls();
      });
      bgRow.appendChild(btn);
    });
  }
}

async function applyColorToSelectedNotes(colorKey) {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const ids = new Set(selected.map((n) => n.Note_ID));
  const istNow = formatIST(new Date());
  mutationEpoch++;
  notes = notes.map((n) =>
    ids.has(n.Note_ID) ? Object.assign({}, n, { Color: colorKey, Updated_At: istNow }) : n
  );
  saveCache();
  renderWorkspace();

  if (navigator.onLine === false) return;
  for (const item of selected) {
    const targetId = await resolveServerNoteId(item.Note_ID);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "edit",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      color: colorKey
    }).catch(() => {});
  }
}

async function applyBackgroundToSelectedNotes(bgKey) {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const normBg = getNormalizedBackgroundKey(bgKey);
  const ids = new Set(selected.map((n) => n.Note_ID));
  const istNow = formatIST(new Date());
  mutationEpoch++;
  selected.forEach((item) => {
    setNoteMeta(item.Note_ID, { background: normBg });
  });
  notes = notes.map((n) =>
    ids.has(n.Note_ID) ? Object.assign({}, n, { Background: normBg, Updated_At: istNow }) : n
  );
  saveCache();
  renderWorkspace();

  if (navigator.onLine === false) return;
  for (const item of selected) {
    const targetId = await resolveServerNoteId(item.Note_ID);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "edit",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      background: normBg
    }).catch(() => {});
  }
}

function openSelectionLabelsModal() {
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const modal = document.getElementById("edit-labels-modal");
  const input = document.getElementById("edit-labels-input");
  if (!modal || !input) return;
  selectionModalTarget = true;
  const firstCat = String(selected[0].Category || "").trim();
  const allSame = selected.every((n) => String(n.Category || "").trim() === firstCat);
  input.value = allSame ? firstCat : "";
  modal.classList.remove("hidden");
  window.setTimeout(() => input.focus(), 50);
}

async function applyLabelsToSelectedNotes(nextCategory) {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const cleanCat = String(nextCategory || "").trim();
  const ids = new Set(selected.map((n) => n.Note_ID));
  const istNow = formatIST(new Date());
  mutationEpoch++;

  notes = notes.map((n) =>
    ids.has(n.Note_ID) ? Object.assign({}, n, { Category: cleanCat, Updated_At: istNow }) : n
  );
  clearNoteSelection({ skipRender: true });
  saveCache();
  renderWorkspace();
  notify("success", "Labels Updated", "Updated labels for " + (selected.length > 1 ? selected.length + " notes." : "selected note."), 2400);

  if (navigator.onLine === false) return;
  for (const item of selected) {
    const targetId = await resolveServerNoteId(item.Note_ID);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "edit",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      category: cleanCat
    }).catch(() => {});
  }
}

async function archiveSelectedNotes() {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const snapshot = selected.map((n) => ({ id: n.Note_ID, pinned: isNotePinned(n) }));
  const ids = new Set(snapshot.map((s) => s.id));
  const istNow = formatIST(new Date());
  mutationEpoch++;

  notes = notes.map((n) =>
    ids.has(n.Note_ID)
      ? Object.assign({}, n, { Status: "Archived", Pinned: false, Updated_At: istNow })
      : n
  );
  clearNoteSelection({ skipRender: true });
  saveCache();
  renderWorkspace();

  notify(
    "info",
    snapshot.length > 1 ? snapshot.length + " Notes Archived" : "Note Archived",
    "Moved out of your active notes.",
    5200,
    {
      actions: [
        {
          label: "Undo",
          onClick: () => unarchiveNoteSnapshot(snapshot)
        }
      ]
    }
  );

  if (navigator.onLine === false) return;
  for (const item of snapshot) {
    const targetId = await resolveServerNoteId(item.id);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "archive",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      archived: "true"
    }).catch(() => {});
  }
}

async function unarchiveNoteSnapshot(snapshot) {
  if (!session || !Array.isArray(snapshot) || snapshot.length === 0) return;
  const mapById = new Map(snapshot.map((s) => [s.id, s]));
  const istNow = formatIST(new Date());
  mutationEpoch++;

  notes = notes.map((n) => {
    const entry = mapById.get(n.Note_ID);
    if (!entry) return n;
    return Object.assign({}, n, { Status: "Active", Pinned: Boolean(entry.pinned), Updated_At: istNow });
  });
  saveCache();
  renderWorkspace();
  notify("success", "Restored", snapshot.length > 1 ? snapshot.length + " notes returned to Active Notes." : "Note returned to Active Notes.", 2400);

  if (navigator.onLine === false) return;
  for (const item of snapshot) {
    const targetId = await resolveServerNoteId(item.id);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "archive",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId,
      archived: "false"
    }).catch(() => {});
  }
}

async function deleteSelectedNotes() {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const ids = new Set(selected.map((n) => n.Note_ID));
  const istNow = formatIST(new Date());
  mutationEpoch++;
  selected.forEach((n) => {
    clearPinOverride(n.Note_ID);
    clearReminderOverride(n.Note_ID);
  });
  notes = notes.map((n) =>
    ids.has(n.Note_ID)
      ? Object.assign({}, n, { Status: "Trashed", Pinned: false, Reminder_At: "", Trashed_At: istNow, Updated_At: istNow })
      : n
  );
  clearNoteSelection({ skipRender: true });
  saveCache();
  renderWorkspace();
  notify("info", "Moved to Trash", selected.length > 1 ? selected.length + " notes moved to Trash (auto-deletes in 7 days)." : "Moved to Trash (auto-deletes in 7 days).");

  if (navigator.onLine === false) return;
  for (const item of selected) {
    const targetId = await resolveServerNoteId(item.Note_ID);
    if (!targetId || targetId.startsWith("TEMP_")) continue;
    apiPost({
      action: "trash",
      userId: session.userId,
      sessionToken: session.sessionToken,
      noteId: targetId
    }).catch(() => {});
  }
}

function copySelectedNotes() {
  if (!session) return;
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  const istNow = formatIST(new Date());
  const createdCopies = [];

  notes.forEach((n) => {
    if (n.Status === "Active") n.Sort_Order = Number(n.Sort_Order || 0) + selected.length;
  });

  selected.forEach((orig, idx) => {
    const copyId = "TEMP_" + Date.now() + "_" + idx + "_" + Math.random().toString(36).slice(2, 6);
    const cleanOrigTitle = String(orig.Title || "").trim();
    const title = cleanOrigTitle ? cleanOrigTitle + " (Copy)" : "";
    const category = String(orig.Category || "").trim();
    const content = String(orig.Content || "").trim();
    const color = orig.Color || "white";
    const origMeta = getNoteMeta(orig.Note_ID);
    const origBg = getNoteBackgroundKey(orig, origMeta);
    const copyNote = {
      Note_ID: copyId,
      User_ID: session.userId,
      Date_Time: istNow,
      Updated_At: istNow,
      Title: title,
      Category: category,
      Content: content,
      Color: color,
      Background: origBg,
      Status: "Active",
      Trashed_At: "N/A",
      Sort_Order: idx,
      Pinned: false,
      Reminder_At: ""
    };
    setNoteMeta(copyId, {
      background: origBg,
      attachments: Array.isArray(origMeta.attachments) ? origMeta.attachments.slice() : []
    });
    createdCopies.push(copyNote);
  });

  notes = createdCopies.concat(notes);
  clearNoteSelection({ skipRender: true });
  saveCache();
  renderWorkspace();
  notify(
    "success",
    createdCopies.length > 1 ? createdCopies.length + " Notes Copied" : "Note Copied",
    createdCopies.length === 1 ? 'Created "' + createdCopies[0].Title + '".' : "Copies added to your active notes."
  );

  if (navigator.onLine !== false) {
    createdCopies.forEach((copy) => {
      syncCreateNoteToServer(copy.Note_ID, {
        title: copy.Title,
        category: copy.Category,
        content: copy.Content,
        color: copy.Color,
        background: copy.Background || "none",
        pinned: false,
        reminderAt: ""
      });
    });
  }
}

async function sendSelectedNotes() {
  const selected = getSelectedActiveNotes();
  if (selected.length === 0) return;
  closeSelectionMenu();
  if (selected.length === 1) {
    const note = selected[0];
    clearNoteSelection();
    await shareNoteText(note);
    return;
  }
  const combined = selected
    .map((n) => {
      const t = String(n.Title || "").trim() || "Untitled Note";
      const c = String(n.Content || "").trim();
      return c ? t + "\n" + c : t;
    })
    .join("\n\n---\n\n");
  clearNoteSelection();
  await shareNoteText({ Title: selected.length + " Notes", Content: combined });
}

(function wireNoteSelectionBar() {
  const closeBtn = document.getElementById("sel-bar-close-btn");
  const pinBtn = document.getElementById("sel-bar-pin-btn");
  const remBtn = document.getElementById("sel-bar-reminder-btn");
  const colBtn = document.getElementById("sel-bar-color-btn");
  const labBtn = document.getElementById("sel-bar-labels-btn");
  const moreBtn = document.getElementById("sel-bar-more-btn");

  const menuArchive = document.getElementById("sel-menu-archive-btn");
  const menuDelete = document.getElementById("sel-menu-delete-btn");
  const menuCopy = document.getElementById("sel-menu-copy-btn");
  const menuSend = document.getElementById("sel-menu-send-btn");

  const colorSheet = document.getElementById("note-selection-color-sheet");
  const colorClose = document.getElementById("sel-color-sheet-close-btn");

  if (closeBtn) closeBtn.addEventListener("click", () => clearNoteSelection());
  if (pinBtn) pinBtn.addEventListener("click", () => { closeSelectionMenu(); togglePinSelectedNotes(); });
  if (remBtn) remBtn.addEventListener("click", () => { closeSelectionMenu(); openSelectionReminderModal(); });
  if (colBtn) colBtn.addEventListener("click", openSelectionColorSheet);
  if (labBtn) labBtn.addEventListener("click", () => { closeSelectionMenu(); openSelectionLabelsModal(); });
  if (moreBtn) moreBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleSelectionMenu(); });

  if (menuArchive) menuArchive.addEventListener("click", () => { closeSelectionMenu(); archiveSelectedNotes(); });
  if (menuDelete) menuDelete.addEventListener("click", () => {
    closeSelectionMenu();
    const selected = getSelectedActiveNotes();
    if (selected.length === 0) return;
    const count = selected.length;
    openConfirmDeleteDialog({
      title: count === 1 ? "Delete Note?" : "Delete " + count + " Notes?",
      badgeText: "Move to Trash",
      permanent: false,
      message: count === 1
        ? "Are you sure you want to delete this note? It will be moved to Trash."
        : "Are you sure you want to delete these " + count + " selected notes? They will be moved to Trash.",
      confirmLabel: "Yes, Delete",
      onConfirm: () => deleteSelectedNotes()
    });
  });
  if (menuCopy) menuCopy.addEventListener("click", () => { closeSelectionMenu(); copySelectedNotes(); });
  if (menuSend) menuSend.addEventListener("click", () => { sendSelectedNotes(); });

  if (colorClose) colorClose.addEventListener("click", closeSelectionColorSheet);
  if (colorSheet) {
    colorSheet.addEventListener("click", (e) => {
      if (e.target === colorSheet) closeSelectionColorSheet();
    });
  }

  document.addEventListener("click", (e) => {
    const menu = document.getElementById("note-selection-menu");
    if (!menu || menu.classList.contains("hidden")) return;
    if (menu.contains(e.target) || (moreBtn && moreBtn.contains(e.target))) return;
    closeSelectionMenu();
  });
})();

startISTClock();
restoreSessionOnLoad();