// Combined OneSignal Web Push v16 + NoteVault PWA Service Worker
// Hosting both inside a single worker prevents scope conflicts on subdirectory installs
try {
  importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
} catch (_err) {
  // Keep offline PWA caching active even if the OneSignal CDN is unreachable
}
importScripts("./sw.js");
