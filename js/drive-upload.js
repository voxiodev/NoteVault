// Server-Backed Google Drive Media Client for NoteVault
// Uploads multipart FormData to /api/upload and deletes via /api/delete (no client OAuth popup, no Base64 uploads).

function normalizeDriveId(driveFileId) {
  return String(driveFileId || "").trim();
}

function sanitizeFileName(name, fallback = "profile-photo.jpg") {
  const clean = String(name || fallback)
    .replace(/[\r\n\t\\/:*?"<>|]+/g, "_")
    .trim();
  return clean.slice(0, 120) || fallback;
}

export function createDriveClient(deps = {}) {
  const fetchImpl = typeof deps.fetchImpl === "function" ? deps.fetchImpl : (...args) => fetch(...args);
  const urlApi = deps.urlApi || (typeof URL !== "undefined" ? URL : null);
  const formDataCtor = deps.FormDataCtor || (typeof FormData !== "undefined" ? FormData : null);
  const uploadEndpoint = deps.uploadEndpoint || "/api/upload";
  const deleteEndpoint = deps.deleteEndpoint || "/api/delete";
  const logger = deps.logger || console;

  const stateListeners = new Set();
  const mediaListeners = new Set();
  const blobUrlCache = new Map(); // driveFileId -> objectURL
  const pendingDeletes = new Map(); // driveFileId -> Promise<boolean>
  const deletedFileIds = new Set(); // tombstones preventing stale image flashes
  const fileGenerations = new Map(); // driveFileId -> monotonically increasing integer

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
      ready: true,
      mode: "server",
      connected: true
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
    blobUrlCache.set(cleanId, objUrl);
    return objUrl;
  }

  function revokeCachedObjectUrl(driveFileId) {
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId) return;
    bumpFileGeneration(cleanId);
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

  function clearAllCache(options = {}) {
    blobUrlCache.forEach((url) => {
      safeRevokeObjectUrl(url);
    });
    blobUrlCache.clear();
    pendingDeletes.clear();
    fileGenerations.forEach((gen, id) => {
      fileGenerations.set(id, gen + 1);
    });
    if (options.clearTombstones !== false) {
      deletedFileIds.clear();
    }
    emitState();
  }

  async function uploadFileToDrive(fileOrBlob, options) {
    if (!fileOrBlob) throw new Error("No file selected.");
    if (!formDataCtor) throw new Error("FormData is not available in this browser.");
    const opts = options && typeof options === "object" ? options : {};
    const fileName = sanitizeFileName(
      opts.name || fileOrBlob.name,
      "profile-photo-" + Date.now() + ".jpg"
    );
    const mimeType = fileOrBlob.type || opts.mimeType || "image/jpeg";

    const formData = new formDataCtor();
    formData.append("file", fileOrBlob, fileName);
    formData.append("name", fileName);
    if (opts.userId) formData.append("userId", String(opts.userId));
    if (opts.sessionToken) formData.append("sessionToken", String(opts.sessionToken));

    const res = await fetchImpl(uploadEndpoint, {
      method: "POST",
      body: formData
    });

    let data = null;
    try {
      data = await res.json();
    } catch (_err) {
      data = null;
    }

    if (!res.ok || !data || data.success !== true) {
      const msg =
        (data && data.message) ||
        (!data
          ? `Upload endpoint returned an invalid response (HTTP ${res.status}).`
          : "Failed to upload photo. Please try again.");
      const err = new Error(msg);
      err.status = res.status;
      if (data && data.code) err.code = data.code;
      logger.warn("[DriveUpload] Server upload rejected:", res.status, (data && data.code) || "");
      throw err;
    }

    const fileId = normalizeDriveId(data.fileId || data.driveFileId);
    if (!fileId) {
      throw new Error("Could not save profile photo to cloud storage.");
    }

    const directUrl =
      (typeof data.url === "string" && data.url.trim()) ||
      `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}`;

    let localObjectUrl = "";
    if (String(mimeType).startsWith("image/")) {
      localObjectUrl = cacheObjectUrl(fileId, fileOrBlob);
    } else {
      deletedFileIds.delete(fileId);
      bumpFileGeneration(fileId);
    }

    const result = {
      id: "att_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7),
      fileId,
      driveFileId: fileId,
      url: directUrl,
      avatarUrl: directUrl,
      name: data.name || fileName,
      mimeType: data.mimeType || mimeType,
      size: Number(data.size || fileOrBlob.size || 0),
      folderId: data.folderId || "",
      localObjectUrl,
      isPublic: true,
      uploadedAt: new Date().toISOString()
    };

    emitMediaChange({
      type: "uploaded",
      driveFileId: fileId,
      fileId,
      url: directUrl,
      localObjectUrl
    });

    return result;
  }

  function deleteDriveFile(driveFileId, options) {
    const opts = options && typeof options === "object" ? options : {};
    const cleanId = normalizeDriveId(driveFileId);
    if (!cleanId) {
      return Promise.reject(new Error("Missing file ID for deletion."));
    }

    if (pendingDeletes.has(cleanId)) {
      return pendingDeletes.get(cleanId);
    }

    const hadTombstoneBefore = deletedFileIds.has(cleanId);
    // Immediately invalidate cached URLs before network call so deleted photo never flashes
    deletedFileIds.add(cleanId);
    revokeCachedObjectUrl(cleanId);
    emitMediaChange({ type: "deleting", driveFileId: cleanId, fileId: cleanId, status: "deleting" });

    const deletePromise = (async () => {
      try {
        const res = await fetchImpl(deleteEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileId: cleanId,
            userId: opts.userId || "",
            sessionToken: opts.sessionToken || ""
          })
        });

        let data = {};
        try {
          data = await res.json();
        } catch (_err) {
          data = {};
        }

        if (!res.ok || (data && data.success === false)) {
          const msg = (data && data.message) || "Failed to delete photo. Please try again.";
          const err = new Error(msg);
          err.status = res.status;
          if (data && data.code) err.code = data.code;
          throw err;
        }

        emitMediaChange({
          type: "deleted",
          driveFileId: cleanId,
          fileId: cleanId,
          status: "deleted"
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
          fileId: cleanId,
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
    getState,
    onStateChange,
    onMediaChange,
    getCachedObjectUrl,
    cacheObjectUrl,
    revokeCachedObjectUrl,
    isFileDeleted,
    markFileDeleted,
    clearDeletedMarker,
    clearAllCache,
    uploadFileToDrive,
    deleteDriveFile
  };
}

if (typeof window !== "undefined") {
  window.SheetKeepDrive = createDriveClient();
}
