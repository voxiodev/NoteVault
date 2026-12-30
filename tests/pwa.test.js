const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

let pwa;
test.before(async () => {
  pwa = await import(
    pathToFileURL(path.join(__dirname, "..", "js", "pwa.js")).href
  );
});

test("isStandaloneMode detects standalone display-mode, iOS standalone, and TWA referrer", () => {
  assert.equal(
    pwa.isStandaloneMode({
      matchMedia: (q) => ({ matches: q === "(display-mode: standalone)" }),
      navigator: {},
      document: { referrer: "" }
    }),
    true
  );

  assert.equal(
    pwa.isStandaloneMode({
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: true },
      document: { referrer: "" }
    }),
    true
  );

  assert.equal(
    pwa.isStandaloneMode({
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: false },
      document: { referrer: "android-app://com.example.sheetkeep" }
    }),
    true
  );

  assert.equal(
    pwa.isStandaloneMode({
      matchMedia: (q) => ({ matches: q === "(display-mode: window-controls-overlay)" }),
      navigator: {},
      document: { referrer: "" }
    }),
    true
  );

  assert.equal(
    pwa.isStandaloneMode({
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: false },
      document: { referrer: "https://google.com" }
    }),
    false
  );
});

test("shouldShowInstallButton hides button on logout page and in standalone/installed mode", () => {
  assert.equal(
    pwa.shouldShowInstallButton({ isSignedIn: false, isStandalone: false, isInstalled: false }),
    false
  );
  assert.equal(
    pwa.shouldShowInstallButton({ isSignedIn: true, isStandalone: true, isInstalled: false }),
    false
  );
  assert.equal(
    pwa.shouldShowInstallButton({ isSignedIn: true, isStandalone: false, isInstalled: true }),
    false
  );
  assert.equal(
    pwa.shouldShowInstallButton({ isSignedIn: true, isStandalone: false, isInstalled: false }),
    true
  );
});

test("detectPlatform distinguishes Android, iOS, and desktop user agents", () => {
  assert.deepEqual(
    pwa.detectPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0"),
    { isIOS: false, isAndroid: true, isMobile: true }
  );
  assert.deepEqual(
    pwa.detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15"),
    { isIOS: true, isAndroid: false, isMobile: true }
  );
  assert.deepEqual(
    pwa.detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0"),
    { isIOS: false, isAndroid: false, isMobile: false }
  );
});

test("resolveInstallAction uses native prompt directly when available and avoids manual popup on Android", () => {
  assert.equal(
    pwa.resolveInstallAction({ hasDeferredPrompt: true, isIOS: false, isAndroid: true }),
    "native-prompt"
  );
  assert.equal(
    pwa.resolveInstallAction({ hasDeferredPrompt: true, isIOS: false, isAndroid: false }),
    "native-prompt"
  );
  assert.equal(
    pwa.resolveInstallAction({ hasDeferredPrompt: false, isIOS: true, isAndroid: false }),
    "ios-guide"
  );
  assert.equal(
    pwa.resolveInstallAction({ hasDeferredPrompt: false, isIOS: false, isAndroid: true }),
    "android-wait"
  );
  assert.equal(
    pwa.resolveInstallAction({ hasDeferredPrompt: false, isIOS: false, isAndroid: false }),
    "browser-guide"
  );
});

test("getConnectivityState returns exact offline banner warning message and visibility", () => {
  assert.deepEqual(pwa.getConnectivityState(false), {
    isOnline: false,
    showBanner: true,
    message: "No internet connection. Please check your network."
  });
  assert.deepEqual(pwa.getConnectivityState(true), {
    isOnline: true,
    showBanner: false,
    message: "No internet connection. Please check your network."
  });
});

test("buildManifestConfig and manifest.json satisfy WebAPK and GitHub Pages subdirectory requirements", () => {
  const manifestFromHelper = pwa.buildManifestConfig();
  const manifestFromDisk = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "manifest.json"), "utf8")
  );

  for (const manifest of [manifestFromHelper, manifestFromDisk]) {
    assert.equal(manifest.id, "./");
    assert.equal(manifest.name, "NoteVault");
    assert.equal(manifest.short_name, "NoteVault");
    assert.ok(manifest.short_name.length <= 12);
    assert.equal(manifest.start_url, "./");
    assert.equal(manifest.scope, "./");
    assert.equal(manifest.display, "standalone");
    assert.deepEqual(manifest.display_override, ["standalone"]);
    assert.ok(manifest.background_color);
    assert.ok(manifest.theme_color);
    assert.ok(
      manifest.icons.every((i) => i.src.startsWith("./icons/")),
      "all icon paths should be relative for GitHub Pages subdirectory support"
    );
    assert.ok(
      manifest.icons.some((i) => i.sizes === "192x192" && i.purpose.includes("maskable")),
      "must include 192x192 maskable PNG"
    );
    assert.ok(
      manifest.icons.some((i) => i.sizes === "512x512" && i.purpose.includes("maskable")),
      "must include 512x512 maskable PNG"
    );
  }
});

test("index.html PWA metadata and install UI advertise NoteVault consistently", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /<title>NoteVault<\/title>/);
  assert.match(html, /<meta\s+name="application-name"\s+content="NoteVault"\s*\/>/);
  assert.match(html, /<meta\s+name="apple-mobile-web-app-title"\s+content="NoteVault"\s*\/>/);
  assert.match(html, /<link\s+rel="manifest"\s+href="\.\/manifest\.json\?v=\d+"\s*\/>/);
  assert.match(html, /id="pwa-install-btn"[^>]*aria-label="Install NoteVault"/);
  assert.match(html, /id="install-modal-title"[^>]*>Install NoteVault</);
});

