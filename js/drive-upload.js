// Google Drive Integration for NoteVault (Firebase Auth + Client-Side Drive API v3)
// Access tokens are kept strictly in memory and cleared on sign-out.
import { FIREBASE_CONFIG, FIREBASE_SDK_VERSION, DRIVE_FOLDER_ID } from "./firebase-config.js?v=160";

const DEFAULT_DRIVE_FOLDER_ID = DRIVE_FOLDER_ID || "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H";
const DEFAULT_DRIVE_FOLDER_URL =
  `https://drive.google.com/drive/folders/${DEFAULT_DRIVE_FOLDER_ID}?usp=drive_link`;
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

export function parseDriveFolderId(input, fallbackId = DEFAULT_DRIVE_FOLDER_ID) {
  const raw = String(input || "").trim();
  if (!raw) return fallbackId;
  const match = raw.match(/\/folders\/([A-Za-z0-9_-]{10,120})/);
  if (match && match[1]) return match[1];
  if (/^[A-Za-z0-9_-]{10,120}$/.test(raw)) return raw;
  return fallbackId;
}

function sanitizeFileName(name, fallback) {
  const clean = String(name || fallback || "note-image.jpg")
    .replace(/[\r\n\t\\/:*?"<>|]+/g, "_")
    .trim();
  return clean.slice(0, 120) || "note-image.jpg";
}

function createDriveMultipartBody(metadata, fileBlob, boundary) {
  const head =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${fileBlob.type || "application/octet-stream"}\r\n\r\n`;
  const tail = `\r\n--${boundary}--`;
  return new Blob([head, fileBlob, tail], {
    type: `multipart/related; boundary=${boundary}`
  });
}

function normalizeDriveId(driveFileId) {
  return String(driveFileId || "").trim();
}

export function createDriveClient(deps = {}) {
  const defaultFolderId = deps.defaultFolderId || DEFAULT_DRIVE_FOLDER_ID;
  const defaultFolderUrl =
    deps.defaultFolderUrl || `https://drive.google.com/drive/folders/${defaultFolderId}?usp=drive_link`;
  const driveScope = deps.driveScope || DRIVE_SCOPE;
  const fetchImpl = typeof deps.fetchImpl === "function" ? deps.fetchImpl : (...args) => fetch(...args);
  const urlApi = deps.urlApi || (typeof URL !== "undefined" ? URL : null);
  const config = deps.firebaseConfig || FIREBASE_CONFIG;
  const sdkVersion = deps.firebaseSdkVersion || FIREBASE_SDK_VERSION || "13.5.1";
  const authImporter = typeof deps.authImporter === "function" ? deps.authImporter : null;
  const logger = deps.logger || console;

  let firebaseApp = null;
  let firebaseAuth = null;
  let googleProvider = null;
  let authMod = null;
  let initPromise = null;
  let isSigningIn = false;
  let cachedAccessToken = null;
  let tokenSource = "none"; // "none" | "external" | "drive-auth"
  let currentUser = null;

  const stateListeners = new Set();
  const mediaListeners = new Set();
  const blobUrlCache = new Map(); // driveFileId -> objectURL
  const pendingBlobFetches = new Map(); // driveFileId -> Promise<string|null>
  const pendingDeletes = new Map(); // driveFileId -> Promise<boolean>
  const deletedFileIds = new Set(); // tombstones preventing stale re-fetches/re-caches
  const fileGenerations = new Map(); // driveFileId -> monotonically increasing integer

  function getTargetFolderId() {
    return parseDriveFolderId(defaultFolderUrl, defaultFolderId);
  }

  function getTargetFolderUrl() {
    return "https://drive.google.com/drive/folders/" + getTargetFolderId();
  }

  function getFileGeneration(driveFileId) {
    return fileGenerations.get(driveFileId) || 0;
  }

  function bumpFileGeneration(driveFileId) {
    const next = getFileGeneration(driveFileId) + 1;
    fileGenerations.set(driveFileId, next);
    return next;
  }

  function safeCreateObjectUrl(fileOrBlob) {
    if (!urlApi || typeof urlApi.createObjectURL !== "function") return "";
    try {
      return urlApi.createObjectURL(fileOrBlob) || "";
    } catch (_err) {
      return "";
    }
  }

  function safeRevokeObjectUrl(objectUrl) {
    if (!objectUrl || !urlApi || typeof urlApi.revokeObjectURL !== "function") return;
    try {
      urlApi.revokeObjectURL(objectUrl);
    } catch (_err) {}
  }

  function getState() {
    return {
      ready: Boolean(firebaseAuth),
      connected: Boolean(currentUser && cachedAccessToken) || Boolean(cachedAccessToken),
      hasUserWithoutToken: Boolean(currentUser && !cachedAccessToken),
      email: currentUser && currentUser.email ? String(currentUser.email) : "",
      displayName: currentUser && currentUser.displayName ? String(currentUser.displayName) : "",
      photoURL: currentUser && currentUser.photoURL ? String(currentUser.photoURL) : "",
      folderId: getTargetFolderId(),
      folderUrl: getTargetFolderUrl()
    };
  }

  function emitState() {
    const snapshot = getState();
    stateListeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (_err) {}
    });
  }

  function emitMediaChange(event) {
    const payload = Object.assign({ timestamp: Date.now() }, event || {});
    mediaListeners.forEach((fn) => {
      try {
        fn(payload);
      } catch (_err) {}
    });
  }

  function onStateChange(listener) {
    if (typeof listener !== "function") return () => {};
    stateListeners.add(listener);
    try {
      listener(getState());
    } catch (_err) {}
    return () => stateListeners.delete(listener);
  }

  function onMediaChange(listener) {
    if (typeof listener !== "function") return () => {};
    mediaListeners.add(listener);
    return () => mediaListeners.delete(listener);
  }

  function cacheObjectUrl(driveFileId, fileOrBlob) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId || !fileOrBlob) return "";
    const objUrl = safeCreateObjectUrl(fileOrBlob);
    if (!objUrl) return "";
    const prevUrl = blobUrlCache.get(cleanId);
    if (prevUrl && prevUrl !== objUrl) {
      safeRevokeObjectUrl(prevUrl);
    }
    deletedFileIds.delete(cleanId);
    bumpFileGeneration(cleanId);
    pendingBlobFetches.delete(cleanId);
    blobUrlCache.set(cleanId, objUrl);
    return objUrl;
  }

  function revokeCachedObjectUrl(driveFileId) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId) return;
    bumpFileGeneration(cleanId);
    pendingBlobFetches.delete(cleanId);
    const cached = blobUrlCache.get(cleanId);
    if (cached) {
      blobUrlCache.delete(cleanId);
      safeRevokeObjectUrl(cached);
    }
  }

  function getCachedObjectUrl(driveFileId) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId || deletedFileIds.has(cleanId)) return null;
    return blobUrlCache.get(cleanId) || null;
  }

  function isFileDeleted(driveFileId) {
    const cleanId = normalizeDriveId(driveFileId);
    return Boolean(cleanId && deletedFileIds.has(cleanId));
  }

  function markFileDeleted(driveFileId, meta) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId) return;
    deletedFileIds.add(cleanId);
    revokeCachedObjectUrl(cleanId);
    emitMediaChange(
      Object.assign({ type: "deleted", driveFileId: cleanId, status: "deleted" }, meta || {})
    );
  }

  function clearDeletedMarker(driveFileId) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId) return;
    deletedFileIds.delete(cleanId);
    bumpFileGeneration(cleanId);
  }

  function clearBlobCache(options = {}) {
    blobUrlCache.forEach((url) => {
      safeRevokeObjectUrl(url);
    });
    blobUrlCache.clear();
    pendingBlobFetches.clear();
    pendingDeletes.clear();
    fileGenerations.forEach((gen, id) => {
      fileGenerations.set(id, gen + 1);
    });
    if (options.clearTombstones) {
      deletedFileIds.clear();
    }
  }

  function applySecondaryAuthState(user) {
    if (user) {
      currentUser = user;
      if (!cachedAccessToken && !isSigningIn && tokenSource !== "external") {
        cachedAccessToken = null;
        tokenSource = "none";
      }
      emitState();
      return;
    }
    // Do NOT wipe an externally supplied OAuth token (from primary Google Sign-In)
    // just because the secondary "notevault-drive" auth instance has no user.
    if (tokenSource === "external" && cachedAccessToken) {
      emitState();
      return;
    }
    currentUser = null;
    cachedAccessToken = null;
    tokenSource = "none";
    clearBlobCache();
    emitState();
  }

  async function ensureInitialized() {
    if (firebaseAuth) return true;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        if (!config || !config.apiKey || !config.projectId) {
          logger.warn("Google Drive auth init skipped: FIREBASE_CONFIG is incomplete in js/firebase-config.js.");
          return false;
        }

        const modules = authImporter
          ? await authImporter()
          : {
              appModule: await import(`https://www.gstatic.com/firebasejs/${sdkVersion}/firebase-app.js`),
              authModule: await import(`https://www.gstatic.com/firebasejs/${sdkVersion}/firebase-auth.js`)
            };
        const appModule = modules.appModule;
        authMod = modules.authModule;

        const existingApps = typeof appModule.getApps === "function" ? appModule.getApps() : [];
        const existingDriveApp = existingApps.find((a) => a && a.name === "notevault-drive");
        firebaseApp = existingDriveApp || appModule.initializeApp(config, "notevault-drive");
        firebaseAuth = authMod.getAuth(firebaseApp);

        googleProvider = new authMod.GoogleAuthProvider();
        googleProvider.addScope(driveScope);
        googleProvider.setCustomParameters({ prompt: "select_account" });

        authMod.onAuthStateChanged(firebaseAuth, applySecondaryAuthState);

        emitState();
        return true;
      } catch (err) {
        logger.warn("Google Drive auth init skipped:", err && err.message ? err.message : err);
        initPromise = null;
        return false;
      }
    })();

    return initPromise;
  }

  async function connectGoogleDrive() {
    if (typeof deps.connectOverride === "function") {
      const token = await deps.connectOverride();
      if (!token) throw new Error("Please sign in to manage images.");
      cachedAccessToken = String(token).trim();
      tokenSource = "drive-auth";
      emitState();
      return getState();
    }
    const ready = await ensureInitialized();
    if (!ready || !firebaseAuth || !googleProvider || !authMod) {
      logger.error("Cloud storage auth is not initialized yet.");
      throw new Error("Something went wrong. Please try again.");
    }
    try {
      isSigningIn = true;
      const result = await authMod.signInWithPopup(firebaseAuth, googleProvider);
      const credential = authMod.GoogleAuthProvider.credentialFromResult(result);
      if (!credential || !credential.accessToken) {
        logger.error("Missing OAuth access token from credential result.");
        throw new Error("Something went wrong. Please try again.");
      }
      currentUser = result.user;
      cachedAccessToken = credential.accessToken;
      tokenSource = "drive-auth";
      emitState();
      return getState();
    } catch (err) {
      const code = err && err.code ? String(err.code) : "";
      if (code === "auth/unauthorized-domain") {
        const host =
          (typeof window !== "undefined" && window.location && window.location.hostname) || "this domain";
        const friendly = new Error(
          `Cloud sign-in is not authorized for ${host}. Add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.`
        );
        friendly.code = code;
        throw friendly;
      }
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        const friendly = new Error("Sign-in window was closed before completing.");
        friendly.code = code;
        throw friendly;
      }
      if (code === "auth/popup-blocked") {
        const friendly = new Error("Sign-in popup was blocked by your browser. Please allow popups and try again.");
        friendly.code = code;
        throw friendly;
      }
      throw err;
    } finally {
      isSigningIn = false;
    }
  }

  async function disconnectGoogleDrive() {
    cachedAccessToken = null;
    tokenSource = "none";
    clearBlobCache({ clearTombstones: true });
    if (firebaseAuth && typeof firebaseAuth.signOut === "function") {
      try {
        await firebaseAuth.signOut();
      } catch (_err) {}
    }
    currentUser = null;
    emitState();
    return getState();
  }

  function getAccessToken() {
    return cachedAccessToken;
  }

  function setAccessToken(token, user) {
    const clean = String(token || "").trim();
    cachedAccessToken = clean || null;
    tokenSource = clean ? "external" : "none";
    if (user) {
      currentUser = user;
    } else if (!clean) {
      currentUser = null;
    }
    emitState();
    return getState();
  }

  async function ensureConnectedToken(purposeMessage) {
    if (cachedAccessToken) return cachedAccessToken;
    const state = await connectGoogleDrive();
    if (!state.connected || !cachedAccessToken) {
      throw new Error(purposeMessage || "Please sign in to manage images.");
    }
    return cachedAccessToken;
  }

  async function ensureFilePublic(driveFileId, tokenOverride, options = {}) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId || deletedFileIds.has(cleanId)) return false;
    const token = tokenOverride || cachedAccessToken;
    if (!token) return false;
    try {
      const permRes = await fetchImpl(
        "https://www.googleapis.com/drive/v3/files/" +
          encodeURIComponent(cleanId) +
          "/permissions?supportsAllDrives=true",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ role: "reader", type: "anyone" })
        }
      );
      if (permRes && permRes.status === 401 && !options._retriedAuth) {
        cachedAccessToken = null;
        tokenSource = "none";
        emitState();
        const freshToken = await ensureConnectedToken("Please sign in to update image permissions.");
        return ensureFilePublic(cleanId, freshToken, { ...options, _retriedAuth: true });
      }
      const ok = Boolean(permRes && permRes.ok);
      if (!ok) {
        logger.warn("Cloud file permission update returned non-OK status:", permRes ? permRes.status : "unknown");
      }
      if (!deletedFileIds.has(cleanId)) {
        emitMediaChange({
          type: ok ? "public-ready" : "public-failed",
          driveFileId: cleanId,
          isPublic: ok
        });
      }
      return ok;
    } catch (permErr) {
      logger.warn("Cloud file permission update failed:", permErr && permErr.message ? permErr.message : permErr);
      if (!deletedFileIds.has(cleanId)) {
        emitMediaChange({ type: "public-failed", driveFileId: cleanId, isPublic: false });
      }
      return false;
    }
  }

  async function uploadFileToDrive(fileOrBlob, options) {
    if (!fileOrBlob) throw new Error("No file selected.");
    const opts = options && typeof options === "object" ? options : {};
    const token = opts.token || (await ensureConnectedToken());
    const folderId = parseDriveFolderId(opts.folderId || defaultFolderId, defaultFolderId);
    const fileName = sanitizeFileName(
      opts.name || fileOrBlob.name,
      "sheetkeep-" + Date.now() + ".png"
    );
    const mimeType = fileOrBlob.type || opts.mimeType || "application/octet-stream";

    const url =
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,parents,webViewLink,webContentLink,thumbnailLink";

    const metadata = { name: fileName, mimeType, parents: [folderId] };
    const boundary = "sheetkeep_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 9);
    const body = createDriveMultipartBody(metadata, fileOrBlob, boundary);
    const res = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body
    });

    if (res.status === 401 && !opts._retriedAuth) {
      cachedAccessToken = null;
      tokenSource = "none";
      emitState();
      const freshToken = await ensureConnectedToken("Please sign in to upload images.");
      return uploadFileToDrive(fileOrBlob, { ...opts, token: freshToken, _retriedAuth: true });
    }

    if (res.status === 401) {
      cachedAccessToken = null;
      tokenSource = "none";
      emitState();
      const err = new Error("Session expired. Please sign in again.");
      err.status = 401;
      throw err;
    }

    if (!res.ok) {
      let detail = "";
      try {
        const json = await res.json();
        detail = (json && json.error && json.error.message) || "";
      } catch (_err) {}
      logger.error("Cloud upload failed:", res.status, detail);
      if (res.status === 403 || res.status === 404) {
        const err = new Error(
          `Cannot upload to target folder (${folderId}). Please make sure the folder is shared with Editor access.`
        );
        err.status = res.status;
        err.code = "FOLDER_ACCESS_DENIED";
        throw err;
      }
      const err = new Error("Something went wrong. Please try again.");
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const driveFileId = normalizeDriveId(data && data.id);
    if (!driveFileId) {
      logger.error("Cloud upload response missing file ID.");
      throw new Error("Could not save profile photo to cloud storage.");
    }

    const returnedParents = Array.isArray(data.parents) ? data.parents : [folderId];
    if (Array.isArray(data.parents) && !data.parents.includes(folderId)) {
      logger.warn("Uploaded file parents do not include requested target folder:", folderId, data.parents);
    }

    let localObjectUrl = "";
    if (mimeType && String(mimeType).startsWith("image/")) {
      localObjectUrl = cacheObjectUrl(driveFileId, fileOrBlob);
    } else {
      deletedFileIds.delete(driveFileId);
      bumpFileGeneration(driveFileId);
    }

    const result = {
      id: "att_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7),
      driveFileId,
      folderId,
      parents: returnedParents,
      name: data.name || fileName,
      mimeType: data.mimeType || mimeType,
      size: Number(data.size || fileOrBlob.size || 0),
      webViewLink: data.webViewLink || "https://drive.google.com/file/d/" + encodeURIComponent(driveFileId) + "/view",
      webContentLink: data.webContentLink || "",
      thumbnailLink: data.thumbnailLink || "",
      localObjectUrl,
      isPublic: false,
      permissionPromise: null,
      uploadedAt: new Date().toISOString()
    };

    emitMediaChange({
      type: "uploaded",
      driveFileId,
      folderId,
      parents: returnedParents,
      localObjectUrl
    });

    if (opts.makePublic) {
      const permissionPromise = ensureFilePublic(driveFileId, token);
      result.permissionPromise = permissionPromise;
      if (opts.awaitPublic !== false) {
        result.isPublic = await permissionPromise;
      } else {
        permissionPromise.then((ok) => {
          result.isPublic = Boolean(ok);
        }).catch(() => {});
      }
    }

    return result;
  }

  async function fetchDriveFileObjectUrl(driveFileId) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId || deletedFileIds.has(cleanId)) return null;
    if (blobUrlCache.has(cleanId)) {
      return blobUrlCache.get(cleanId);
    }
    if (!cachedAccessToken) return null;
    if (pendingBlobFetches.has(cleanId)) {
      return pendingBlobFetches.get(cleanId);
    }

    const startGen = getFileGeneration(cleanId);
    const activeToken = cachedAccessToken;
    const promise = (async () => {
      try {
        const res = await fetchImpl(
          "https://www.googleapis.com/drive/v3/files/" +
            encodeURIComponent(cleanId) +
            "?alt=media&supportsAllDrives=true",
          {
            headers: {
              Authorization: `Bearer ${activeToken}`
            }
          }
        );
        if (deletedFileIds.has(cleanId) || getFileGeneration(cleanId) !== startGen) {
          return null;
        }
        if (res.status === 401) {
          if (cachedAccessToken === activeToken) {
            cachedAccessToken = null;
            tokenSource = "none";
            emitState();
          }
          return null;
        }
        if (res.status === 404) {
          markFileDeleted(cleanId, { reason: "not_found" });
          return null;
        }
        if (!res.ok) return null;
        const blob = await res.blob();
        // Re-check tombstone/generation after async blob read to avoid resurrecting deleted photos
        if (deletedFileIds.has(cleanId) || getFileGeneration(cleanId) !== startGen) {
          return null;
        }
        const objUrl = safeCreateObjectUrl(blob);
        if (!objUrl) return null;
        const prevUrl = blobUrlCache.get(cleanId);
        if (prevUrl && prevUrl !== objUrl) {
          safeRevokeObjectUrl(prevUrl);
        }
        blobUrlCache.set(cleanId, objUrl);
        return objUrl;
      } catch (_err) {
        return null;
      } finally {
        if (pendingBlobFetches.get(cleanId) === promise) {
          pendingBlobFetches.delete(cleanId);
        }
      }
    })();

    pendingBlobFetches.set(cleanId, promise);
    return promise;
  }

  async function runDeleteRequest(cleanId, opts) {
    const token = opts.token || (await ensureConnectedToken("Please sign in to delete this image."));
    const targetFolderId = parseDriveFolderId(opts.folderId || defaultFolderId, defaultFolderId);
    const res = await fetchImpl(
      "https://www.googleapis.com/drive/v3/files/" +
        encodeURIComponent(cleanId) +
        "?supportsAllDrives=true",
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    if (res.status === 401 && !opts._retriedAuth) {
      cachedAccessToken = null;
      tokenSource = "none";
      emitState();
      const freshToken = await ensureConnectedToken("Please sign in to delete this image.");
      return runDeleteRequest(cleanId, { ...opts, token: freshToken, _retriedAuth: true });
    }
    if (res.status === 401) {
      cachedAccessToken = null;
      tokenSource = "none";
      emitState();
      const err = new Error("Session expired. Please sign in again.");
      err.status = 401;
      throw err;
    }

    if (res.ok || res.status === 404) {
      return { removedFromFolderOnly: false };
    }

    if (res.status === 403 && targetFolderId) {
      const removeRes = await fetchImpl(
        "https://www.googleapis.com/drive/v3/files/" +
          encodeURIComponent(cleanId) +
          "?removeParents=" +
          encodeURIComponent(targetFolderId) +
          "&supportsAllDrives=true",
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({})
        }
      );
      if (removeRes.status === 401 && !opts._retriedAuth) {
        cachedAccessToken = null;
        tokenSource = "none";
        emitState();
        const freshToken = await ensureConnectedToken("Please sign in to delete this image.");
        return runDeleteRequest(cleanId, { ...opts, token: freshToken, _retriedAuth: true });
      }
      if (removeRes.ok || removeRes.status === 404) {
        return { removedFromFolderOnly: true };
      }
    }

    logger.error("Cloud file delete failed:", res.status);
    const err = new Error(
      res.status === 403
        ? `Cannot delete this file from target folder (${targetFolderId}). Ensure the folder is shared with Editor access.`
        : "Something went wrong. Please try again."
    );
    err.status = res.status;
    throw err;
  }

  function deleteDriveFile(driveFileId, options) {
    const opts = options && typeof options === "object" ? options : {};
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId) {
      logger.error("Missing file ID for deletion.");
      return Promise.reject(new Error("Something went wrong. Please try again."));
    }

    if (pendingDeletes.has(cleanId)) {
      return pendingDeletes.get(cleanId);
    }

    const hadTombstoneBefore = deletedFileIds.has(cleanId);
    // Immediately invalidate cached URLs and block in-flight fetches before network call
    deletedFileIds.add(cleanId);
    revokeCachedObjectUrl(cleanId);
    emitMediaChange({ type: "deleting", driveFileId: cleanId, status: "deleting" });

    const deletePromise = (async () => {
      try {
        const result = await runDeleteRequest(cleanId, opts);
        emitMediaChange({
          type: "deleted",
          driveFileId: cleanId,
          status: "deleted",
          removedFromFolderOnly: Boolean(result && result.removedFromFolderOnly)
        });
        return true;
      } catch (err) {
        if (!opts.keepTombstoneOnError && !hadTombstoneBefore) {
          deletedFileIds.delete(cleanId);
          bumpFileGeneration(cleanId);
        }
        emitMediaChange({
          type: "delete-failed",
          driveFileId: cleanId,
          status: "error",
          error: err
        });
        throw err;
      } finally {
        if (pendingDeletes.get(cleanId) === deletePromise) {
          pendingDeletes.delete(cleanId);
        }
      }
    })();

    pendingDeletes.set(cleanId, deletePromise);
    return deletePromise;
  }

  return {
    DEFAULT_DRIVE_FOLDER_ID: defaultFolderId,
    DEFAULT_DRIVE_FOLDER_URL: defaultFolderUrl,
    DRIVE_SCOPE: driveScope,
    parseDriveFolderId: (input) => parseDriveFolderId(input, defaultFolderId),
    getTargetFolderId,
    getTargetFolderUrl,
    getState,
    onStateChange,
    onMediaChange,
    ensureInitialized,
    connectGoogleDrive,
    disconnectGoogleDrive,
    getAccessToken,
    setAccessToken,
    getCachedObjectUrl,
    cacheObjectUrl,
    revokeCachedObjectUrl,
    isFileDeleted,
    markFileDeleted,
    clearDeletedMarker,
    ensureFilePublic,
    uploadFileToDrive,
    fetchDriveFileObjectUrl,
    deleteDriveFile,
    _applySecondaryAuthState: applySecondaryAuthState
  };
}

async function createCompressedThumbnail(fileOrBlob, maxDim = 420) {
  return new Promise((resolve) => {
    try {
      if (!fileOrBlob || !String(fileOrBlob.type || "").startsWith("image/")) {
        resolve("");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const w = img.naturalWidth || img.width || 1;
          const h = img.naturalHeight || img.height || 1;
          const scale = Math.min(1, maxDim / Math.max(w, h));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve("");
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          try {
            resolve(canvas.toDataURL("image/jpeg", 0.72));
          } catch (_err) {
            resolve("");
          }
        };
        img.onerror = () => resolve("");
        img.src = reader.result;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(fileOrBlob);
    } catch (_err) {
      resolve("");
    }
  });
}

if (typeof window !== "undefined") {
  const driveClient = createDriveClient();
  window.SheetKeepDrive = Object.assign({}, driveClient, {
    createCompressedThumbnail
  });

  // Warm up Firebase Auth state quietly after load
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        driveClient.ensureInitialized();
      });
    } else {
      driveClient.ensureInitialized();
    }
  }
}
