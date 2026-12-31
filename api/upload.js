const { handleUploadRequest } = require("../lib/google-drive-service");

module.exports = async function uploadHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const result = await handleUploadRequest(req, { env: process.env });
  if (result.headers && typeof result.headers === "object") {
    for (const [key, value] of Object.entries(result.headers)) {
      res.setHeader(key, value);
    }
  }
  return res.status(result.status).json(result.body);
};

module.exports.config = {
  api: {
    bodyParser: false
  }
};
