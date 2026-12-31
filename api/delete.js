const { handleDeleteRequest } = require("../lib/google-drive-service");

function readRawJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === "object") {
      resolve(req.body);
      return;
    }
    if (typeof req.body === "string") {
      try {
        resolve(req.body.trim() ? JSON.parse(req.body) : {});
      } catch (_err) {
        reject(new Error("Invalid JSON body."));
      }
      return;
    }
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total <= 65536) chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (_err) {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", () => reject(new Error("Could not read request body.")));
  });
}

module.exports = async function deleteHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  let body = {};
  if (req.method === "POST" || req.method === "DELETE") {
    try {
      body = await readRawJsonBody(req);
    } catch (_err) {
      return res.status(400).json({
        success: false,
        code: "INVALID_JSON",
        message: "Request body must be valid JSON."
      });
    }
  }
  const result = await handleDeleteRequest(req, { env: process.env, body });
  if (result.headers && typeof result.headers === "object") {
    for (const [key, value] of Object.entries(result.headers)) {
      res.setHeader(key, value);
    }
  }
  return res.status(result.status).json(result.body);
};
