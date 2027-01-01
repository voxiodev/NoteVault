const { handleUploadRequest } = require("../lib/google-drive-service");

module.exports = async function uploadHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const result = await handleUploadRequest(req, { env: process.env });
    if (result.headers && typeof result.headers === "object") {
      for (const [key, value] of Object.entries(result.headers)) {
        res.setHeader(key, value);
      }
    }
    return res.status(result.status).json(result.body);
  } catch (err) {
    const safeMsg = String((err && err.message) || "Unknown error").slice(0, 180);
    console.error("[DriveUpload] Unhandled upload handler error:", safeMsg);
    return res.status(500).json({
      success: false,
      code: "UPLOAD_INTERNAL_ERROR",
      message: "Photo upload server error. Please check hosting environment settings and try again."
    });
  }
};

module.exports.config = {
  api: {
    bodyParser: false
  }
};
