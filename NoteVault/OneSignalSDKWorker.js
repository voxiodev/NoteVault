// OneSignal Web Push v16 Service Worker for /NoteVault/ scope fallback
try {
  importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
} catch (_err) {
  // Prevent fatal install failure if the OneSignal CDN is temporarily blocked
}
