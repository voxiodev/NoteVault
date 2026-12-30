const DEFAULT_ONESIGNAL_APP_ID = "a3352f2b-4b7c-4881-9e04-8408185d504c";
const ONESIGNAL_NOTIFICATIONS_URL = "https://api.onesignal.com/notifications";
const SUBSCRIPTION_ID_RE = /^[A-Za-z0-9._:-]{6,180}$/;

function clampText(value, maxLen, fallback) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return fallback;
  return raw.slice(0, maxLen);
}

function validateScheduleRequest(body) {
  const input = body && typeof body === "object" ? body : {};
  const subscriptionId = String(
    input.subscriptionId || input.lastDeviceId || input.latestDeviceId || ""
  ).trim();

  if (!subscriptionId || !SUBSCRIPTION_ID_RE.test(subscriptionId)) {
    return {
      ok: false,
      status: 400,
      error: {
        success: false,
        code: "INVALID_SUBSCRIPTION_ID",
        message: "A valid OneSignal subscriptionId (lastDeviceId) is required."
      }
    };
  }

  const rawSendAfter = String(input.sendAfter || "").trim();
  const sendAfterMs = rawSendAfter ? Date.parse(rawSendAfter) : NaN;
  if (!rawSendAfter || !Number.isFinite(sendAfterMs)) {
    return {
      ok: false,
      status: 400,
      error: {
        success: false,
        code: "INVALID_SEND_AFTER",
        message: "A valid UTC date/time string is required for sendAfter."
      }
    };
  }

  const nowMs = Date.now();
  if (sendAfterMs < nowMs - 60 * 1000) {
    return {
      ok: false,
      status: 400,
      error: {
        success: false,
        code: "PAST_SEND_AFTER",
        message: "Reminder time must be in the future to schedule a push notification."
      }
    };
  }

  // Clamp very near-future timestamps slightly forward so OneSignal accepts them cleanly
  const normalizedSendAfter = new Date(Math.max(sendAfterMs, nowMs + 5000)).toISOString();

  return {
    ok: true,
    data: {
      subscriptionId,
      title: clampText(input.title, 120, "NoteVault Reminder"),
      message: clampText(input.message, 500, "You have a scheduled note reminder."),
      sendAfter: normalizedSendAfter
    }
  };
}

function buildOneSignalPayload(validated, appId) {
  const resolvedAppId = String(appId || DEFAULT_ONESIGNAL_APP_ID).trim() || DEFAULT_ONESIGNAL_APP_ID;
  return {
    app_id: resolvedAppId,
    include_subscription_ids: [validated.subscriptionId],
    target_channel: "push",
    headings: { en: validated.title },
    contents: { en: validated.message },
    send_after: validated.sendAfter
  };
}

async function handleScheduleNotification({ body, env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const apiKey = String((env && env.ONESIGNAL_REST_API_KEY) || "").trim();
  const appId = String((env && env.ONESIGNAL_APP_ID) || DEFAULT_ONESIGNAL_APP_ID).trim();

  const validation = validateScheduleRequest(body);
  if (!validation.ok) {
    return { status: validation.status, body: validation.error };
  }

  if (!apiKey) {
    return {
      status: 503,
      body: {
        success: false,
        code: "MISSING_ONESIGNAL_KEY",
        message: "Push scheduling requires ONESIGNAL_REST_API_KEY to be configured in Vercel Environment Variables."
      }
    };
  }

  if (typeof fetchImpl !== "function") {
    return {
      status: 500,
      body: {
        success: false,
        code: "FETCH_UNAVAILABLE",
        message: "Server fetch runtime is unavailable."
      }
    };
  }

  const payload = buildOneSignalPayload(validation.data, appId);

  try {
    const upstreamRes = await fetchImpl(ONESIGNAL_NOTIFICATIONS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    const rawText = await upstreamRes.text();
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch (_e) {
      data = { raw: rawText.slice(0, 300) };
    }

    if (!upstreamRes.ok) {
      const errorDetail =
        Array.isArray(data.errors) && data.errors.length > 0
          ? data.errors.join("; ")
          : typeof data.errors === "object" && data.errors !== null
            ? JSON.stringify(data.errors)
            : data.message || `OneSignal returned HTTP ${upstreamRes.status}.`;
      return {
        status: upstreamRes.status >= 400 && upstreamRes.status < 600 ? upstreamRes.status : 502,
        body: {
          success: false,
          code: "ONESIGNAL_ERROR",
          message: String(errorDetail).slice(0, 300),
          data
        }
      };
    }

    const notificationId = typeof data.id === "string" ? data.id : "";
    const errors = data.errors || null;
    return {
      status: 200,
      body: {
        success: true,
        notificationId,
        recipients: typeof data.recipients === "number" ? data.recipients : null,
        errors,
        sendAfter: validation.data.sendAfter,
        subscriptionId: validation.data.subscriptionId,
        data
      }
    };
  } catch (err) {
    return {
      status: 502,
      body: {
        success: false,
        code: "ONESIGNAL_NETWORK_ERROR",
        message: err && err.message ? String(err.message).slice(0, 200) : "Failed to reach OneSignal API."
      }
    };
  }
}

module.exports = {
  DEFAULT_ONESIGNAL_APP_ID,
  ONESIGNAL_NOTIFICATIONS_URL,
  validateScheduleRequest,
  buildOneSignalPayload,
  handleScheduleNotification
};
