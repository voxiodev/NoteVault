const { handleScheduleNotification } = require("../lib/schedule-notification-core");

function isSameOriginAllowed(req) {
  const origin = req && req.headers ? req.headers.origin : "";
  if (!origin) return true;
  const host = String(
    (req.headers["x-forwarded-host"] || req.headers.host || "")
  )
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (!host) return true;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch (_e) {
    return false;
  }
}

module.exports = async function scheduleNotificationHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false,
      code: "METHOD_NOT_ALLOWED",
      message: "Method not allowed. Use POST."
    });
  }

  if (!isSameOriginAllowed(req)) {
    return res.status(403).json({
      success: false,
      code: "FORBIDDEN_ORIGIN",
      message: "Cross-origin push scheduling request rejected."
    });
  }

  let parsedBody = req.body;
  if (typeof parsedBody === "string") {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch (_e) {
      return res.status(400).json({
        success: false,
        code: "INVALID_JSON",
        message: "Request body must be valid JSON."
      });
    }
  }

  const result = await handleScheduleNotification({
    body: parsedBody || {},
    env: process.env
  });

  return res.status(result.status).json(result.body);
};
