const ONESIGNAL_APP_ID = String(
  process.env.ONESIGNAL_APP_ID || 'a3352f2b-4b7c-4881-9e04-8408185d504c'
).trim();
const ONESIGNAL_API_URL = 'https://api.onesignal.com/notifications';

function readBody(req) {
  if (!req || req.body == null) return {};
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }
  return typeof req.body === 'object' ? req.body : {};
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({
      success: false,
      message: 'Method not allowed. Use POST.'
    });
  }

  const restApiKey = String(process.env.ONESIGNAL_REST_API_KEY || '').trim();
  if (!restApiKey) {
    return res.status(503).json({
      success: false,
      code: 'ONESIGNAL_KEY_MISSING',
      message: 'ONESIGNAL_REST_API_KEY is not configured in Vercel Environment Variables.'
    });
  }

  const body = readBody(req);
  const subscriptionId = String(body.subscriptionId || body.lastActiveSubscriptionId || '').trim().slice(0, 180);
  if (!subscriptionId) {
    return res.status(409).json({
      success: false,
      code: 'SUBSCRIPTION_MISSING',
      message: 'Missing lastActiveSubscriptionId for this account.'
    });
  }

  const rawSendAfter = String(body.sendAfter || body.send_after || '').trim();
  const sendAfterMs = Date.parse(rawSendAfter);
  if (!rawSendAfter || Number.isNaN(sendAfterMs)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_DATE',
      message: 'Valid sendAfter UTC ISO-8601 timestamp is required.'
    });
  }

  const title = String(body.title || '').trim().slice(0, 160) || 'Reminder';
  const rawMessage = String(body.message || '').trim();
  const message = (rawMessage || title || 'You have a scheduled note reminder.').slice(0, 500);

  const payload = {
    app_id: ONESIGNAL_APP_ID,
    include_subscription_ids: [subscriptionId],
    target_channel: 'push',
    headings: { en: title },
    contents: { en: message },
    send_after: new Date(sendAfterMs).toISOString()
  };

  if (body.noteId) {
    payload.data = { noteId: String(body.noteId).trim().slice(0, 128) };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const osResponse = await fetch(ONESIGNAL_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${restApiKey}`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const data = await osResponse.json().catch(() => ({}));
    if (!osResponse.ok || (Array.isArray(data.errors) && data.errors.length > 0)) {
      return res.status(osResponse.ok ? 502 : osResponse.status).json(
        Object.assign({ success: false }, data)
      );
    }

    return res.status(200).json(
      Object.assign({ success: true, subscriptionId, sendAfter: payload.send_after }, data)
    );
  } catch (err) {
    return res.status(502).json({
      success: false,
      message: (err && err.message) ? String(err.message) : 'Failed to reach OneSignal API.'
    });
  } finally {
    clearTimeout(timer);
  }
};
