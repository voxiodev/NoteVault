/**
 * NoteVault Firebase Firestore Browser Adapter (Modular SDK v13.5.1)
 * -------------------------------------------------------------------------
 * Connects NoteVault frontend directly to Firebase Firestore for ALL data:
 * users, logins, active sessions, OTP verifications, profiles, notes,
 * reminders/OneSignal subscription IDs, and note sharing.
 *
 * Calls Google Apps Script ONLY for:
 *   - action === "sendOTP"
 *   - action === "uploadPhoto"
 */

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import { FIREBASE_CONFIG, GAS_ACTION_URL } from "./firebase-config.js?v=154";
import { createFirestoreBackend, mapGoogleAuthErrorMessage } from "./firebase-backend-core.js?v=154";

const OperationType = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write"
};

function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error || "Firestore error"),
    operationType,
    path
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const existingApp = getApps().find((a) => a.name === "notevault");
const firebaseApp = existingApp || initializeApp(FIREBASE_CONFIG, "notevault");
const db = getFirestore(firebaseApp);
const auth = getAuth(firebaseApp);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.warn("[NoteVault] Firestore offline mode active or unreachable.");
    }
    return false;
  }
}

const firestoreOps = {
  async getDocById(collectionName, docId) {
    const path = `${collectionName}/${docId}`;
    try {
      const snap = await getDoc(doc(db, collectionName, String(docId)));
      if (!snap.exists()) return null;
      return { id: snap.id, data: snap.data() };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  async setDocById(collectionName, docId, data) {
    const path = `${collectionName}/${docId}`;
    try {
      await setDoc(doc(db, collectionName, String(docId)), data);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async mergeDocById(collectionName, docId, data) {
    const path = `${collectionName}/${docId}`;
    try {
      await setDoc(doc(db, collectionName, String(docId)), data, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async updateDocById(collectionName, docId, patch) {
    const path = `${collectionName}/${docId}`;
    try {
      await updateDoc(doc(db, collectionName, String(docId)), patch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteDocById(collectionName, docId) {
    const path = `${collectionName}/${docId}`;
    try {
      await deleteDoc(doc(db, collectionName, String(docId)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async queryWhereEq(collectionName, field, value) {
    const path = `${collectionName}?${field}==${String(value)}`;
    try {
      const q = query(collection(db, collectionName), where(field, "==", value));
      const snap = await getDocs(q);
      const out = [];
      snap.forEach((docSnap) => {
        out.push({ id: docSnap.id, data: docSnap.data() });
      });
      return out;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async queryWhereArrayContains(collectionName, field, value) {
    const path = `${collectionName}?${field} contains ${String(value)}`;
    try {
      const q = query(collection(db, collectionName), where(field, "array-contains", value));
      const snap = await getDocs(q);
      const out = [];
      snap.forEach((docSnap) => {
        out.push({ id: docSnap.id, data: docSnap.data() });
      });
      return out;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }
};

async function callGas(payload) {
  const bodyObj = payload && typeof payload === "object" ? payload : {};
  const action = String(bodyObj.action || "").trim();
  if (action !== "sendOTP" && action !== "uploadPhoto") {
    return {
      success: false,
      code: "UNSUPPORTED_GAS_ACTION",
      message: "GAS relay supports only sendOTP and uploadPhoto."
    };
  }

  try {
    const res = await fetch(GAS_ACTION_URL, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      redirect: "follow",
      cache: "no-store",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(bodyObj)
    });

    if (!res.ok) {
      return {
        success: false,
        code: "GAS_HTTP_ERROR",
        message: "Email/photo service returned an error (" + res.status + ")."
      };
    }

    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (_err) {
      return {
        success: false,
        code: "INVALID_GAS_RESPONSE",
        message: "Unexpected response from email/photo service."
      };
    }
  } catch (_err) {
    return {
      success: false,
      code: "GAS_NETWORK_ERROR",
      message: "Unable to reach the email/photo service right now."
    };
  }
}

const backend = createFirestoreBackend({
  firestoreOps,
  callGas
});

// Quiet connection probe on boot (non-blocking)
testConnection();

async function signInWithGooglePopup(options = {}) {
  let credential;
  try {
    credential = await signInWithPopup(auth, googleProvider);
  } catch (err) {
    return {
      success: false,
      code: (err && err.code) || "GOOGLE_AUTH_ERROR",
      message: mapGoogleAuthErrorMessage(err)
    };
  }

  const fbUser = credential && credential.user ? credential.user : null;
  const email = fbUser && fbUser.email ? String(fbUser.email).trim().toLowerCase() : "";
  if (!fbUser || !email) {
    return {
      success: false,
      code: "GOOGLE_EMAIL_MISSING",
      message: "Could not retrieve your Gmail address from Google. Please try again."
    };
  }

  let resolvedSubId = String(options.subscriptionId || options.latestDeviceId || "").trim();
  if (!resolvedSubId && typeof options.getSubscriptionId === "function") {
    try {
      resolvedSubId = String((await options.getSubscriptionId()) || "").trim();
    } catch (_e) {}
  }

  const theme = String(options.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";
  return backend.handleApiPost({
    action: "google_login",
    email,
    fullName: String(fbUser.displayName || "").trim(),
    avatarUrl: String(fbUser.photoURL || "").trim(),
    googleUid: String(fbUser.uid || "").trim(),
    theme,
    last_device_id: resolvedSubId,
    latestDeviceId: resolvedSubId,
    subscriptionId: resolvedSubId
  });
}

const NoteVaultBackend = {
  ready: Promise.resolve(true),
  firebaseApp,
  db,
  auth,
  firebaseConfig: FIREBASE_CONFIG,
  gasActionUrl: GAS_ACTION_URL,
  testConnection,
  getFirestoreDb: () => db,
  handleApiGet: backend.handleApiGet,
  handleApiPost: backend.handleApiPost,
  signInWithGooglePopup,
  mapGoogleAuthErrorMessage
};

if (typeof window !== "undefined") {
  window.NoteVaultBackend = NoteVaultBackend;
  if (typeof window.__resolveNoteVaultBackend === "function") {
    window.__resolveNoteVaultBackend(NoteVaultBackend);
  }
}

export default NoteVaultBackend;
export { NoteVaultBackend, firebaseApp, db, auth, testConnection, signInWithGooglePopup, mapGoogleAuthErrorMessage };
