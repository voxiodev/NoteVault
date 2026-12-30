/**
 * NoteVault Firebase Adapter (Modular SDK v13.5.1)
 * -------------------------------------------------------------------------
 * Connects NoteVault frontend directly to Firebase Firestore for ALL data
 * (users, sessions, profiles, notes, reminders/OneSignal subscription IDs,
 * and note sharing) and Firebase Authentication for:
 *   - Email/Password Sign Up + sendEmailVerification
 *   - Email/Password Sign In (with legacy migrated Firestore fallback)
 *   - Google Sign-In popup (GoogleAuthProvider + signInWithPopup)
 *   - Forgot Password link (sendPasswordResetEmail)
 *   - Change Email link (verifyBeforeUpdateEmail)
 *   - Delete Account re-authentication (reauthenticateWithCredential /
 *     reauthenticateWithPopup) + deleteUser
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
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  verifyBeforeUpdateEmail,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  deleteUser,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import { FIREBASE_CONFIG } from "./firebase-config.js?v=161";
import {
  createFirestoreBackend,
  mapFirebaseAuthErrorMessage,
  mapGoogleAuthErrorMessage
} from "./firebase-backend-core.js?v=161";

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

const backend = createFirestoreBackend({
  firestoreOps
});

// Quiet connection probe on boot (non-blocking)
testConnection();

function readCurrentOneSignalSubId() {
  try {
    if (typeof window !== "undefined") {
      const os = window.OneSignal;
      const live = os && os.User && os.User.PushSubscription && os.User.PushSubscription.id;
      if (typeof live === "string" && live.trim()) return live.trim();
      if (typeof window.__sheetKeepOneSignalSubId === "string" && window.__sheetKeepOneSignalSubId.trim()) {
        return window.__sheetKeepOneSignalSubId.trim();
      }
      const stored = window.localStorage.getItem("sheetkeep_onesignal_sub_id");
      if (typeof stored === "string" && stored.trim()) return stored.trim();
    }
  } catch (_e) {}
  return "";
}

async function saveActiveSubscriptionId(subscriptionId, options = {}) {
  const cleanId = String(subscriptionId || readCurrentOneSignalSubId() || "").trim().slice(0, 180);
  if (!cleanId) return { success: false, skipped: true };

  const fbUser = auth.currentUser;
  const targets = new Set();
  if (fbUser && fbUser.uid) targets.add(String(fbUser.uid).trim());
  const extraUid = String(options.userId || "").trim();
  if (extraUid) targets.add(extraUid);

  if (targets.size === 0) return { success: false, skipped: true };

  try {
    await Promise.all(
      Array.from(targets).map((uid) =>
        setDoc(
          doc(db, "users", uid),
          {
            lastActiveSubscriptionId: cleanId,
            activeSubscriptionId: cleanId,
            latestDeviceId: cleanId,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        )
      )
    );
    return { success: true, lastActiveSubscriptionId: cleanId, activeSubscriptionId: cleanId };
  } catch (err) {
    console.warn("[NoteVault] Failed to save activeSubscriptionId:", err && err.message ? err.message : err);
    return { success: false, error: err && err.message ? err.message : String(err) };
  }
}

async function getLastActiveSubscriptionId(options = {}) {
  const candidates = [];
  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid) candidates.push(String(fbUser.uid).trim());
  const extraUid = String(options.userId || "").trim();
  if (extraUid && !candidates.includes(extraUid)) candidates.push(extraUid);

  for (const uid of candidates) {
    if (!uid) continue;
    try {
      const snap = await getDoc(doc(db, "users", uid));
      if (!snap.exists()) continue;
      const data = snap.data() || {};
      const found = String(
        data.lastActiveSubscriptionId ||
        data.activeSubscriptionId ||
        data.latestDeviceId ||
        ""
      ).trim();
      if (found) return found;
    } catch (_err) {
      // Try next candidate doc ID
    }
  }
  return "";
}

// Track the user's LAST active browser/device on Firebase Auth login & OneSignal subscription changes.
// CRITICAL: When user is null (logout), NEVER clear activeSubscriptionId and NEVER call OneSignal.logout().
if (typeof window !== "undefined") {
  onAuthStateChanged(auth, (fbUser) => {
    if (!fbUser || !fbUser.uid) return;
    const immediateId = readCurrentOneSignalSubId();
    if (immediateId) {
      saveActiveSubscriptionId(immediateId).catch(() => {});
    }
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push((OneSignal) => {
      try {
        const pushSub = OneSignal && OneSignal.User && OneSignal.User.PushSubscription;
        if (!pushSub) return;
        const currentId = typeof pushSub.id === "string" ? pushSub.id.trim() : "";
        if (currentId && auth.currentUser && auth.currentUser.uid === fbUser.uid) {
          saveActiveSubscriptionId(currentId).catch(() => {});
        }
        if (typeof pushSub.addEventListener === "function") {
          const onChange = (event) => {
            if (!auth.currentUser) return;
            const nextId =
              (event && event.current && typeof event.current.id === "string" && event.current.id.trim()) ||
              (typeof pushSub.id === "string" ? pushSub.id.trim() : "");
            if (nextId) {
              saveActiveSubscriptionId(nextId).catch(() => {});
            }
          };
          if (!window.__noteVaultAuthSubListenerAttached) {
            window.__noteVaultAuthSubListenerAttached = true;
            pushSub.addEventListener("change", onChange);
          }
        }
      } catch (_e) {}
    });
  });
}

async function handleApiPostWithAuth(params = {}) {
  const fbUser = auth.currentUser;
  const enriched =
    fbUser && fbUser.uid && !params.firebaseUid
      ? { ...params, firebaseUid: String(fbUser.uid).trim() }
      : params;
  return backend.handleApiPost(enriched);
}

async function resolveSubscriptionId(options = {}) {
  let resolvedSubId = String(options.subscriptionId || options.latestDeviceId || "").trim();
  if (!resolvedSubId && typeof options.getSubscriptionId === "function") {
    try {
      resolvedSubId = String((await options.getSubscriptionId()) || "").trim();
    } catch (_e) {}
  }
  return resolvedSubId;
}

async function signUpWithEmail(options = {}) {
  const fullName = String(options.fullName || "").trim();
  const email = String(options.email || "").trim().toLowerCase();
  const password = String(options.password || "");
  const theme = String(options.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";

  if (fullName.length < 2) {
    return { success: false, code: "INVALID_NAME", message: "Full name must be at least 2 characters." };
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, code: "INVALID_EMAIL", message: "Please enter a valid email address." };
  }
  if (password.length < 6) {
    return { success: false, code: "INVALID_PASSWORD", message: "Password must be at least 6 characters." };
  }

  let credential;
  try {
    credential = await createUserWithEmailAndPassword(auth, email, password);
  } catch (err) {
    return {
      success: false,
      code: (err && err.code) || "AUTH_SIGNUP_ERROR",
      message: mapFirebaseAuthErrorMessage(err)
    };
  }

  const fbUser = credential && credential.user ? credential.user : null;
  if (!fbUser) {
    return {
      success: false,
      code: "AUTH_SIGNUP_ERROR",
      message: "Account could not be created. Please try again."
    };
  }

  try {
    await updateProfile(fbUser, { displayName: fullName });
  } catch (_e) {}

  let verificationSent = false;
  let verificationError = "";
  try {
    await sendEmailVerification(fbUser);
    verificationSent = true;
  } catch (err) {
    verificationError = mapFirebaseAuthErrorMessage(err);
  }

  const resolvedSubId = await resolveSubscriptionId(options);
  const syncRes = await backend.handleApiPost({
    action: "firebase_register",
    email,
    fullName,
    firebaseUid: String(fbUser.uid || "").trim(),
    emailVerified: !!fbUser.emailVerified,
    theme,
    last_device_id: resolvedSubId,
    latestDeviceId: resolvedSubId,
    subscriptionId: resolvedSubId
  });

  if (!syncRes || !syncRes.success) {
    return syncRes || {
      success: false,
      code: "PROFILE_SYNC_FAILED",
      message: "Account created, but profile setup failed. Please sign in again."
    };
  }

  return {
    ...syncRes,
    verificationSent,
    verificationError,
    message: verificationSent
      ? `Account created! Please check your inbox (and spam folder) at ${email} and click the verification link.`
      : `Account created, but the verification email could not be sent right now${verificationError ? ": " + verificationError : "."}`
  };
}

async function resendVerificationEmail() {
  const user = auth.currentUser;
  if (!user) {
    return {
      success: false,
      code: "AUTH_REQUIRED",
      message: "Please sign in first to resend your verification email."
    };
  }

  try {
    await user.reload();
  } catch (_e) {}

  if (user.emailVerified) {
    return {
      success: true,
      alreadyVerified: true,
      message: "Your email address is already verified! You can log in now."
    };
  }

  try {
    await sendEmailVerification(user);
    return {
      success: true,
      message: `Verification link resent to ${user.email || "your email"}. Please check your inbox and spam folder.`
    };
  } catch (err) {
    return {
      success: false,
      code: (err && err.code) || "VERIFY_SEND_ERROR",
      message: mapFirebaseAuthErrorMessage(err)
    };
  }
}

async function signInWithEmail(options = {}) {
  const identifier = String(options.email || options.username || "").trim().toLowerCase();
  const password = String(options.password || "");
  const theme = String(options.theme || "").trim().toLowerCase() === "light" ? "light" : "dark";
  const resolvedSubId = await resolveSubscriptionId(options);

  if (!identifier || !password) {
    return { success: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password." };
  }

  // Try Firebase Authentication first when the user enters an email address
  if (identifier.includes("@")) {
    try {
      const credential = await signInWithEmailAndPassword(auth, identifier, password);
      const fbUser = credential && credential.user ? credential.user : null;
      if (fbUser) {
        return backend.handleApiPost({
          action: "firebase_login",
          email: String(fbUser.email || identifier).trim().toLowerCase(),
          fullName: String(fbUser.displayName || "").trim(),
          firebaseUid: String(fbUser.uid || "").trim(),
          emailVerified: !!fbUser.emailVerified,
          theme,
          last_device_id: resolvedSubId,
          latestDeviceId: resolvedSubId,
          subscriptionId: resolvedSubId
        });
      }
    } catch (err) {
      const code = String((err && err.code) || "").trim().toLowerCase();
      // Fallback to legacy Firestore password hash check for migrated accounts
      // that haven't been created in Firebase Authentication yet.
      if (
        code !== "auth/user-not-found" &&
        code !== "auth/invalid-credential" &&
        code !== "auth/wrong-password"
      ) {
        return {
          success: false,
          code: (err && err.code) || "AUTH_LOGIN_ERROR",
          message: mapFirebaseAuthErrorMessage(err)
        };
      }
    }
  }

  // Legacy Firestore login fallback (preserves migrated v3$/v2$250$ accounts)
  const legacyRes = await backend.handleApiPost({
    action: "login",
    email: identifier,
    password,
    last_device_id: resolvedSubId,
    latestDeviceId: resolvedSubId,
    subscriptionId: resolvedSubId
  });
  return legacyRes;
}

async function sendPasswordReset(emailInput) {
  const email = String(emailInput || "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, code: "INVALID_EMAIL", message: "Please enter a valid email address." };
  }

  try {
    await sendPasswordResetEmail(auth, email);
    return {
      success: true,
      email,
      message: `Password reset link sent to ${email}. Check your inbox and spam folder.`
    };
  } catch (err) {
    return {
      success: false,
      code: (err && err.code) || "RESET_SEND_ERROR",
      message: mapFirebaseAuthErrorMessage(err)
    };
  }
}

async function requestProfileEmailChange(newEmailInput) {
  const newEmail = String(newEmailInput || "").trim().toLowerCase();
  if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    return { success: false, code: "INVALID_EMAIL", message: "Please enter a valid new email address." };
  }

  const fbUser = auth.currentUser;
  if (!fbUser) {
    return {
      success: false,
      code: "REAUTH_REQUIRED",
      message: "Please sign out and sign in with your email and password (or Google) via Firebase Auth to change your email address."
    };
  }

  try {
    await verifyBeforeUpdateEmail(fbUser, newEmail);
    return {
      success: true,
      newEmail,
      message: `Confirmation link sent to ${newEmail}. Open it (check inbox/spam) to finalize your email change.`
    };
  } catch (err) {
    return {
      success: false,
      code: (err && err.code) || "EMAIL_CHANGE_ERROR",
      message: mapFirebaseAuthErrorMessage(err)
    };
  }
}

async function syncVerifiedEmailIfChanged(session) {
  const fbUser = auth.currentUser;
  if (!fbUser || !session || !session.userId || !session.sessionToken) {
    return { success: false, skipped: true };
  }
  try {
    await fbUser.reload();
  } catch (_e) {
    return { success: false, skipped: true };
  }
  const latestEmail = String(fbUser.email || "").trim().toLowerCase();
  if (!latestEmail) return { success: false, skipped: true };

  if (
    latestEmail === String(session.email || "").trim().toLowerCase() &&
    fbUser.emailVerified === !!session.emailVerified
  ) {
    return { success: true, unchanged: true, email: latestEmail, emailVerified: !!fbUser.emailVerified };
  }

  return backend.handleApiPost({
    action: "sync_verified_email",
    userId: session.userId,
    sessionToken: session.sessionToken,
    newEmail: latestEmail,
    emailVerified: !!fbUser.emailVerified
  });
}

function getCurrentAuthProviderInfo() {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    return {
      hasFirebaseUser: false,
      isGoogle: false,
      hasPassword: false,
      email: "",
      emailVerified: false,
      providerIds: []
    };
  }
  const providerIds = Array.isArray(fbUser.providerData)
    ? fbUser.providerData.map((p) => String((p && p.providerId) || "")).filter(Boolean)
    : [];
  const isGoogle = providerIds.includes("google.com");
  const hasPassword = providerIds.includes("password");
  return {
    hasFirebaseUser: true,
    isGoogle,
    hasPassword,
    email: String(fbUser.email || "").trim().toLowerCase(),
    emailVerified: !!fbUser.emailVerified,
    providerIds
  };
}

async function reauthenticateAndDeleteAccount(options = {}) {
  const userId = String(options.userId || "").trim();
  const sessionToken = String(options.sessionToken || "").trim();
  const email = String(options.email || "").trim().toLowerCase();
  const password = String(options.password || "");
  const method = String(options.method || "").trim().toLowerCase();

  if (!userId || !sessionToken) {
    return { success: false, code: "UNAUTHORIZED", message: "Session expired. Please sign in again." };
  }

  const fbUser = auth.currentUser;
  if (fbUser) {
    const info = getCurrentAuthProviderInfo();
    const useGoogle = method === "google" || (info.isGoogle && !info.hasPassword);

    try {
      if (useGoogle) {
        await reauthenticateWithPopup(fbUser, googleProvider);
      } else {
        const targetEmail = info.email || email;
        if (!targetEmail || !password) {
          return {
            success: false,
            code: "INVALID_CREDENTIALS",
            message: "Please enter your current password to confirm account deletion."
          };
        }
        const credential = EmailAuthProvider.credential(targetEmail, password);
        await reauthenticateWithCredential(fbUser, credential);
      }
    } catch (err) {
      return {
        success: false,
        code: (err && err.code) || "REAUTH_FAILED",
        message: mapFirebaseAuthErrorMessage(err)
      };
    }

    // Delete Firestore user data while session token is valid
    const dbDeleteRes = await backend.handleApiPost({
      action: "delete_account_verified",
      userId,
      sessionToken,
      reauthenticated: true
    });
    if (!dbDeleteRes || !dbDeleteRes.success) {
      return dbDeleteRes || {
        success: false,
        code: "DELETE_FAILED",
        message: "Could not delete your account data. Please try again."
      };
    }

    try {
      await deleteUser(fbUser);
    } catch (err) {
      return {
        success: false,
        code: (err && err.code) || "AUTH_DELETE_FAILED",
        message: mapFirebaseAuthErrorMessage(err)
      };
    }

    return {
      success: true,
      message: "Your account and notes have been permanently deleted."
    };
  }

  // Legacy Firestore-only account (no Firebase Auth user exists yet)
  if (!email || !password) {
    return {
      success: false,
      code: "INVALID_CREDENTIALS",
      message: "Please confirm your email/username and current password."
    };
  }

  return backend.handleApiPost({
    action: "delete_account",
    userId,
    sessionToken,
    email,
    password
  });
}

async function signOutFirebaseAuth() {
  try {
    await signOut(auth);
  } catch (_e) {}
}

async function signInWithGooglePopup(options = {}) {
  let credential;
  try {
    credential = await signInWithPopup(auth, googleProvider);
  } catch (err) {
    return {
      success: false,
      code: (err && err.code) || "GOOGLE_AUTH_ERROR",
      message: mapFirebaseAuthErrorMessage(err)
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

  const resolvedSubId = await resolveSubscriptionId(options);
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
  testConnection,
  getFirestoreDb: () => db,
  handleApiGet: backend.handleApiGet,
  handleApiPost: handleApiPostWithAuth,
  saveActiveSubscriptionId,
  getLastActiveSubscriptionId,
  signUpWithEmail,
  resendVerificationEmail,
  signInWithEmail,
  sendPasswordReset,
  requestProfileEmailChange,
  syncVerifiedEmailIfChanged,
  getCurrentAuthProviderInfo,
  reauthenticateAndDeleteAccount,
  signOutFirebaseAuth,
  signInWithGooglePopup,
  mapFirebaseAuthErrorMessage,
  mapGoogleAuthErrorMessage
};

if (typeof window !== "undefined") {
  window.NoteVaultBackend = NoteVaultBackend;
  if (typeof window.__resolveNoteVaultBackend === "function") {
    window.__resolveNoteVaultBackend(NoteVaultBackend);
  }
}

export default NoteVaultBackend;
export {
  NoteVaultBackend,
  firebaseApp,
  db,
  auth,
  testConnection,
  saveActiveSubscriptionId,
  getLastActiveSubscriptionId,
  signUpWithEmail,
  resendVerificationEmail,
  signInWithEmail,
  sendPasswordReset,
  requestProfileEmailChange,
  syncVerifiedEmailIfChanged,
  getCurrentAuthProviderInfo,
  reauthenticateAndDeleteAccount,
  signOutFirebaseAuth,
  signInWithGooglePopup,
  mapFirebaseAuthErrorMessage,
  mapGoogleAuthErrorMessage
};
