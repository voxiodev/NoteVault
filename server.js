const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  COOKIE_NAME,
  DEFAULT_MAX_AGE_SEC,
  deriveKey,
  sanitizeSessionPayload,
  sealSession,
  unsealSession,
  parseCookies,
  isValidCsrfRequest,
  buildSessionCookieHeader
} = require('./lib/session-cookie');
const { createShareStore } = require('./lib/share-store');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const DATA_DIR = process.env.SHEETKEEP_DATA_DIR || path.join(os.tmpdir(), 'sheetkeep-data');

function loadPersistentSessionSecret() {
  if (typeof process.env.SESSION_SECRET === 'string' && process.env.SESSION_SECRET.trim().length > 0) {
    return process.env.SESSION_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    console.warn('Warning: SESSION_SECRET env var is not set; using persisted secret in temp storage.');
  }
  const secretPath = path.join(DATA_DIR, '.session_secret');
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretPath, generated, { mode: 0o600, encoding: 'utf8' });
    return generated;
  } catch (_err) {
    return crypto.randomBytes(32).toString('hex');
  }
}

function resolveFirebaseProjectId() {
  if (typeof process.env.FIREBASE_PROJECT_ID === 'string' && process.env.FIREBASE_PROJECT_ID.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const cfgSrc = fs.readFileSync(path.join(__dirname, 'js', 'firebase-config.js'), 'utf8');
    const match = cfgSrc.match(/projectId\s*:\s*"([^"]+)"/);
    if (match && match[1]) return match[1].trim();
  } catch (_err) {}
  return '';
}

const SESSION_KEY = deriveKey(loadPersistentSessionSecret());
const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
const shareStore = createShareStore({
  filePath: path.join(DATA_DIR, 'shares.json')
});

function readFirestoreString(fields, key) {
  const entry = fields && fields[key];
  return entry && typeof entry.stringValue === 'string' ? entry.stringValue : '';
}

async function verifySessionWithBackend(userId, sessionToken) {
  if (!FIREBASE_PROJECT_ID) {
    return { ok: false, status: 503, message: 'Firebase project ID is not configured.' };
  }
  const cleanUid = String(userId || '').trim();
  const cleanTok = String(sessionToken || '').trim();
  if (!cleanUid || !cleanTok) {
    return { ok: false, status: 400, message: 'Missing userId or sessionToken.' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(cleanUid)}`;
    const res = await fetch(docUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (res.status === 404) {
      return { ok: false, status: 401, message: 'Invalid session.' };
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (_err) {}
    if (res.status === 403) {
      return {
        ok: false,
        status: 503,
        message: 'Firestore permission denied. Publish firestore.rules in Firebase Console for ' + FIREBASE_PROJECT_ID + '.'
      };
    }
    if (!res.ok || !json || !json.fields) {
      return { ok: false, status: 503, message: 'Unable to verify session right now.' };
    }
    const activeToken = readFirestoreString(json.fields, 'sessionToken');
    if (!activeToken || activeToken !== cleanTok) {
      return { ok: false, status: 401, message: 'Invalid or expired session.' };
    }
    return {
      ok: true,
      data: {
        userId: cleanUid,
        fullName: readFirestoreString(json.fields, 'fullName'),
        email: readFirestoreString(json.fields, 'email'),
        theme: readFirestoreString(json.fields, 'theme') === 'light' ? 'light' : 'dark'
      }
    };
  } catch (_err) {
    return { ok: false, status: 503, message: 'Unable to reach authentication database.' };
  } finally {
    clearTimeout(timer);
  }
}

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

const noCacheStaticOptions = {
  setHeaders(res) {
    res.setHeader('Cache-Control', 'no-cache');
  }
};

function getAuthenticatedSession(req) {
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    const fromBearer = unsealSession(token, SESSION_KEY);
    if (fromBearer) return fromBearer;
  }
  const cookies = parseCookies(req.headers.cookie || '');
  const sealed = cookies[COOKIE_NAME];
  return unsealSession(sealed, SESSION_KEY);
}

app.get('/api/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const cookies = parseCookies(req.headers.cookie || '');
  const sealed = cookies[COOKIE_NAME];
  const session = unsealSession(sealed, SESSION_KEY);
  if (!session) {
    return res.json({ authenticated: false });
  }
  return res.json({ authenticated: true, data: session, apiToken: sealed });
});

app.post('/api/session', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const candidate = sanitizeSessionPayload(req.body);
  if (!candidate) {
    return res.status(400).json({ success: false, message: 'Invalid session payload.' });
  }
  const check = await verifySessionWithBackend(candidate.userId, candidate.sessionToken);
  if (!check.ok) {
    return res.status(check.status || 401).json({ success: false, message: check.message });
  }
  const verifiedPayload = {
    userId: check.data.userId || candidate.userId,
    fullName: check.data.fullName || candidate.fullName,
    email: check.data.email || candidate.email,
    sessionToken: candidate.sessionToken,
    theme: check.data.theme || candidate.theme
  };
  const sealed = sealSession(verifiedPayload, SESSION_KEY, DEFAULT_MAX_AGE_SEC);
  if (!sealed) {
    return res.status(400).json({ success: false, message: 'Invalid session payload.' });
  }
  res.setHeader('Set-Cookie', buildSessionCookieHeader(sealed, DEFAULT_MAX_AGE_SEC));
  return res.json({ success: true, apiToken: sealed });
});

app.delete('/api/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  res.setHeader('Set-Cookie', buildSessionCookieHeader('', 0));
  return res.json({ success: true });
});

// =========================================================================
// ONESIGNAL WEB PUSH SCHEDULING API (Server-Side Key Protection)
// =========================================================================
const ONESIGNAL_APP_ID = String(process.env.ONESIGNAL_APP_ID || 'a3352f2b-4b7c-4881-9e04-8408185d504c').trim();
const ONESIGNAL_API_URL = 'https://api.onesignal.com/notifications';
const scheduleNotificationHandler = require('./api/schedule-notification.js');

app.all('/api/schedule-notification', (req, res) => {
  return scheduleNotificationHandler(req, res);
});

async function fetchUserLastSubscriptionId(docId) {
  const cleanId = String(docId || '').trim();
  if (!FIREBASE_PROJECT_ID || !cleanId) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(cleanId)}`;
    const res = await fetch(docUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!res.ok) return '';
    const json = await res.json().catch(() => null);
    if (!json || !json.fields) return '';
    return (
      readFirestoreString(json.fields, 'lastActiveSubscriptionId') ||
      readFirestoreString(json.fields, 'activeSubscriptionId') ||
      readFirestoreString(json.fields, 'latestDeviceId')
    ).trim();
  } catch (_err) {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

app.post('/api/onesignal/notifications', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  let caller = getAuthenticatedSession(req);
  if (!caller && body.userId && body.sessionToken) {
    const check = await verifySessionWithBackend(body.userId, body.sessionToken);
    if (!check.ok) {
      return res.status(check.status || 401).json({ success: false, message: check.message });
    }
    caller = check.data;
  }
  if (!caller || !caller.userId) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }

  const restApiKey = String(process.env.ONESIGNAL_REST_API_KEY || '').trim();
  if (!restApiKey) {
    return res.status(503).json({
      success: false,
      code: 'ONESIGNAL_KEY_MISSING',
      message: 'ONESIGNAL_REST_API_KEY is not configured on the server.'
    });
  }

  const rawSendAfter = String(body.sendAfter || body.send_after || '').trim();
  const sendAfterMs = Date.parse(rawSendAfter);
  if (!rawSendAfter || Number.isNaN(sendAfterMs)) {
    return res.status(400).json({ success: false, message: 'Valid sendAfter ISO-8601 timestamp is required.' });
  }

  // Strictly route to the authenticated user's own lastActiveSubscriptionId from Firestore
  let targetSubId = await fetchUserLastSubscriptionId(caller.userId);
  const firebaseUid = String(body.firebaseUid || '').trim();
  if (!targetSubId && firebaseUid && firebaseUid !== caller.userId) {
    targetSubId = await fetchUserLastSubscriptionId(firebaseUid);
  }
  if (!targetSubId) {
    return res.status(409).json({
      success: false,
      code: 'SUBSCRIPTION_MISSING',
      message: 'No active push subscription found for this account yet.'
    });
  }

  const titleText = String(body.title || body.noteTitle || '').trim();
  const contentText = String(body.message || body.noteContent || '').trim();
  const combinedMessage = (titleText && contentText && contentText !== titleText
    ? `${titleText}: ${contentText}`
    : (titleText || contentText || 'You have a scheduled note reminder.')
  ).slice(0, 500);

  const payload = {
    app_id: ONESIGNAL_APP_ID,
    include_subscription_ids: [targetSubId],
    target_channel: 'push',
    headings: { en: 'Reminder' },
    contents: { en: combinedMessage },
    send_after: new Date(sendAfterMs).toISOString(),
    data: {
      noteId: String(body.noteId || '').trim().slice(0, 128)
    }
  };

  const prevNotifId = String(body.previousNotificationId || '').trim();
  if (prevNotifId && /^[A-Za-z0-9-]{8,128}$/.test(prevNotifId)) {
    fetch(`${ONESIGNAL_API_URL}/${encodeURIComponent(prevNotifId)}?app_id=${encodeURIComponent(ONESIGNAL_APP_ID)}`, {
      method: 'DELETE',
      headers: { Authorization: `Key ${restApiKey}` }
    }).catch(() => {});
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const osRes = await fetch(ONESIGNAL_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${restApiKey}`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const osJson = await osRes.json().catch(() => ({}));
    if (!osRes.ok || (Array.isArray(osJson.errors) && osJson.errors.length > 0)) {
      const errMsg =
        (Array.isArray(osJson.errors) && osJson.errors.join('; ')) ||
        osJson.message ||
        `OneSignal API error (${osRes.status})`;
      return res.status(502).json({ success: false, message: String(errMsg).slice(0, 300) });
    }
    return res.json({
      success: true,
      id: String(osJson.id || ''),
      subscriptionId: targetSubId,
      sendAfter: payload.send_after
    });
  } catch (_err) {
    return res.status(502).json({ success: false, message: 'Failed to reach OneSignal notification service.' });
  } finally {
    clearTimeout(timer);
  }
});

app.delete('/api/onesignal/notifications/:notificationId', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  const restApiKey = String(process.env.ONESIGNAL_REST_API_KEY || '').trim();
  const notifId = String(req.params.notificationId || '').trim();
  if (!restApiKey || !/^[A-Za-z0-9-]{8,128}$/.test(notifId)) {
    return res.json({ success: false, skipped: true });
  }
  try {
    await fetch(`${ONESIGNAL_API_URL}/${encodeURIComponent(notifId)}?app_id=${encodeURIComponent(ONESIGNAL_APP_ID)}`, {
      method: 'DELETE',
      headers: { Authorization: `Key ${restApiKey}` }
    });
    return res.json({ success: true });
  } catch (_err) {
    return res.status(502).json({ success: false, message: 'Could not cancel notification.' });
  }
});

// =========================================================================
// SECURE NOTE SHARING & COLLABORATION API
// =========================================================================

app.get('/api/shares/public/:token', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const shared = shareStore.getPublicShare(req.params.token);
  if (!shared) {
    return res.status(404).json({ success: false, message: 'This shared link is invalid or has been turned off.' });
  }
  return res.json({ success: true, data: shared });
});

app.put('/api/shares/public/:token', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const caller = getAuthenticatedSession(req);
  const editorName = caller ? caller.fullName : (req.body && req.body.editorName) || 'Shared link editor';
  const result = shareStore.editPublicShare(req.params.token, req.body || {}, editorName);
  if (result.error) {
    return res.status(result.status || 400).json({ success: false, message: result.error });
  }
  return res.json({ success: true, data: result.data });
});

app.get('/api/shares/shared-with-me', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  const items = shareStore.listSharedWithUser(caller.email);
  return res.json({ success: true, data: items });
});

app.get('/api/shares/owned', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  return res.json({ success: true, data: shareStore.listOwnedShares(caller.userId) });
});

app.get('/api/shares/note/:noteId', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  const data = shareStore.getShareForOwner(caller, req.params.noteId);
  return res.json({ success: true, data });
});

app.post('/api/shares/note/:noteId', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  const result = shareStore.updateShareSettings(caller, req.params.noteId, req.body || {});
  if (result.error) {
    return res.status(result.status || 400).json({ success: false, message: result.error });
  }
  return res.json({ success: true, data: result.data });
});

app.delete('/api/shares/note/:noteId', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  shareStore.deleteShareForOwner(caller.userId, req.params.noteId);
  return res.json({ success: true });
});

app.post('/api/shares/note/:noteId/collaborators', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  const body = req.body || {};
  const result = shareStore.addOrUpdateCollaborator(
    caller,
    req.params.noteId,
    body.email,
    body.permission,
    body.note
  );
  if (result.error) {
    return res.status(result.status || 400).json({ success: false, message: result.error });
  }
  return res.json({ success: true, data: result.data });
});

app.delete('/api/shares/note/:noteId/collaborators', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  const email = (req.body && req.body.email) || req.query.email || '';
  const result = shareStore.removeCollaborator(caller, req.params.noteId, email);
  if (result.error) {
    return res.status(result.status || 400).json({ success: false, message: result.error });
  }
  return res.json({ success: true, data: result.data });
});

app.put('/api/shares/collaborator/:ownerId/:noteId', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isValidCsrfRequest(req)) {
    return res.status(403).json({ success: false, message: 'Forbidden origin.' });
  }
  const caller = getAuthenticatedSession(req);
  if (!caller) {
    return res.status(401).json({ success: false, message: 'Sign in required.' });
  }
  const result = shareStore.editCollaboratorNote(
    caller,
    req.params.ownerId,
    req.params.noteId,
    req.body || {}
  );
  if (result.error) {
    return res.status(result.status || 400).json({ success: false, message: result.error });
  }
  return res.json({ success: true, data: result.data });
});

app.use('/css', express.static(path.join(__dirname, 'css'), noCacheStaticOptions));
app.use('/js', express.static(path.join(__dirname, 'js'), noCacheStaticOptions));
app.use('/icons', express.static(path.join(__dirname, 'icons'), { maxAge: '1d' }));

app.get('/manifest.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'manifest.json'));
});

app.get('/firebase-applet-config.json', (_req, res) => {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(cfgPath)) {
    return res.status(404).json({ error: 'Firebase configuration not found.' });
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(cfgPath);
});

app.get(['/sw.js', '/service-worker.js'], (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

app.get('/OneSignalSDKWorker.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'OneSignalSDKWorker.js'));
});

app.get('/apple-touch-icon.png', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, 'apple-touch-icon.png'));
});

app.get('/share/:token', (req, res) => {
  res.redirect(302, '/?share=' + encodeURIComponent(req.params.token || ''));
});

app.get('/notevault-login.html', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'notevault-login.html'));
});

app.get(['/', '/index.html'], (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`NoteVault server listening on http://${HOST}:${PORT}`);
});
