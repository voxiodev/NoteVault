/**
 * NoteVault — Minimal Google Apps Script Backend
 * -------------------------------------------------------------------------
 * Strict Scope:
 *  - ZERO Google Sheets or spreadsheet database operations.
 *  - ZERO script properties, script cache, user, OTP, or session persistence.
 *  - Handles ONLY two POST actions:
 *      1) "sendOTP"     -> Sends OTP email immediately via MailApp.sendEmail
 *      2) "uploadPhoto" -> Saves base64 image to Google Drive folder with public view link
 */

var DRIVE_FOLDER_ID = "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H";
var MAX_PHOTO_BYTES = 6 * 1024 * 1024; // 6 MB decoded limit

var ALLOWED_IMAGE_MIMES = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif"
};

function doGet() {
  return jsonResponse_({
    success: true,
    service: "NoteVault GAS Relay",
    actions: ["sendOTP", "uploadPhoto"]
  });
}

function doPost(e) {
  try {
    var payload = parseRequestPayload_(e);
    var action = payload && payload.action ? String(payload.action).trim() : "";

    if (action === "sendOTP") {
      return handleSendOtp_(payload);
    }
    if (action === "uploadPhoto") {
      return handleUploadPhoto_(payload);
    }

    return jsonResponse_({
      success: false,
      code: "UNSUPPORTED_ACTION",
      message: "Unsupported action. Only sendOTP and uploadPhoto are supported."
    });
  } catch (err) {
    return jsonResponse_({
      success: false,
      code: "INTERNAL_ERROR",
      message: err && err.message ? String(err.message) : "Unexpected server error."
    });
  }
}

function parseRequestPayload_(e) {
  if (!e) return {};
  if (e.postData && typeof e.postData.contents === "string" && e.postData.contents.trim()) {
    try {
      var parsed = JSON.parse(e.postData.contents);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    } catch (_err) {
      // Fall through to query/form parameter parsing
    }
  }
  return e.parameter && typeof e.parameter === "object" ? e.parameter : {};
}

function handleSendOtp_(payload) {
  var email = String(payload.email || payload.to || payload.recipient || "").trim().toLowerCase();
  var otp = String(payload.otp || payload.code || "").trim();
  var purpose = String(payload.purpose || "verification").trim().toLowerCase();
  var fullName = sanitizePlainText_(payload.fullName || "", 80);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse_({
      success: false,
      code: "INVALID_EMAIL",
      message: "Please provide a valid recipient email address."
    });
  }

  if (!/^\d{6}$/.test(otp)) {
    return jsonResponse_({
      success: false,
      code: "INVALID_OTP",
      message: "OTP must be a 6-digit numeric code."
    });
  }

  if (typeof MailApp.getRemainingDailyQuota === "function" && MailApp.getRemainingDailyQuota() <= 0) {
    return jsonResponse_({
      success: false,
      code: "EMAIL_QUOTA_EXCEEDED",
      message: "Daily email sending quota reached. Please try again later."
    });
  }

  var copy = buildOtpEmailContent_(purpose, fullName, otp);
  var subject = sanitizePlainText_(payload.subject || "", 140) || copy.subject;

  MailApp.sendEmail({
    to: email,
    subject: subject,
    body: copy.textBody,
    htmlBody: copy.htmlBody
  });

  return jsonResponse_({
    success: true,
    message: "OTP email sent."
  });
}

function buildOtpEmailContent_(purpose, fullName, otp) {
  var greeting = fullName ? "Hi " + fullName + "," : "Hello,";
  var title = "Verify your email";
  var description = "Use the 6-digit verification code below to complete your request in NoteVault:";
  var subject = "NoteVault Verification Code: " + otp;

  if (purpose === "signup") {
    title = "Verify your NoteVault account";
    description = "Use this 6-digit OTP to verify your email address and create your NoteVault account:";
    subject = "NoteVault Sign-Up OTP: " + otp;
  } else if (purpose === "forgot_password") {
    title = "Reset your NoteVault password";
    description = "Use this 6-digit OTP to reset your NoteVault account password:";
    subject = "NoteVault Password Reset OTP: " + otp;
  } else if (purpose === "profile_email") {
    title = "Confirm your new email address";
    description = "Use this 6-digit OTP to verify your new NoteVault email address:";
    subject = "NoteVault Email Change OTP: " + otp;
  } else if (purpose === "delete_account") {
    title = "Confirm account deletion";
    description = "Use this 6-digit OTP to permanently delete your NoteVault account:";
    subject = "NoteVault Account Deletion OTP: " + otp;
  }

  var textBody = [
    greeting,
    "",
    description,
    "",
    "OTP Code: " + otp,
    "",
    "This code expires in 5 minutes. If you did not request this, you can safely ignore this email.",
    "",
    "— NoteVault"
  ].join("\n");

  var safeGreeting = escapeHtml_(greeting);
  var safeTitle = escapeHtml_(title);
  var safeDesc = escapeHtml_(description);

  var htmlBody =
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#ffffff;color:#1f2937;border:1px solid #e5e7eb;border-radius:12px;">' +
      '<h2 style="margin:0 0 12px;font-size:20px;color:#111827;">' + safeTitle + "</h2>" +
      '<p style="margin:0 0 10px;font-size:14px;line-height:1.5;">' + safeGreeting + "</p>" +
      '<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#4b5563;">' + safeDesc + "</p>" +
      '<div style="margin:0 0 20px;padding:16px;text-align:center;background:#fbf3e8;border:1px solid #e2963b;border-radius:10px;">' +
        '<span style="font-size:28px;font-weight:700;letter-spacing:8px;color:#c2640e;">' + otp + "</span>" +
      "</div>" +
      '<p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">This code is valid for 5 minutes. If you did not request this, please ignore this email.</p>' +
    "</div>";

  return {
    subject: subject,
    textBody: textBody,
    htmlBody: htmlBody
  };
}

function handleUploadPhoto_(payload) {
  var rawData = String(payload.imageData || payload.base64Data || payload.fileData || "").trim();
  if (!rawData) {
    return jsonResponse_({
      success: false,
      code: "MISSING_IMAGE",
      message: "No image data provided."
    });
  }

  var parsed = extractBase64Image_(rawData, payload.mimeType);
  if (!parsed || !parsed.base64) {
    return jsonResponse_({
      success: false,
      code: "INVALID_IMAGE_TYPE",
      message: "Only JPEG, PNG, WebP, and GIF images are supported."
    });
  }

  var bytes = Utilities.base64Decode(parsed.base64);
  if (!bytes || !bytes.length) {
    return jsonResponse_({
      success: false,
      code: "EMPTY_IMAGE",
      message: "Uploaded image is empty."
    });
  }
  if (bytes.length > MAX_PHOTO_BYTES) {
    return jsonResponse_({
      success: false,
      code: "IMAGE_TOO_LARGE",
      message: "Image exceeds the 6 MB upload limit."
    });
  }

  var ext = ALLOWED_IMAGE_MIMES[parsed.mimeType] || "jpg";
  var safeName = sanitizeFileName_(payload.fileName || payload.name || ("notevault-" + Date.now() + "." + ext), ext);
  var blob = Utilities.newBlob(bytes, parsed.mimeType, safeName);
  var folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  var file = folder.createFile(blob);

  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var fileId = file.getId();
  var directUrl = "https://lh3.googleusercontent.com/d/" + encodeURIComponent(fileId);
  var webViewLink = typeof file.getUrl === "function"
    ? file.getUrl()
    : ("https://drive.google.com/file/d/" + encodeURIComponent(fileId) + "/view");

  return jsonResponse_({
    success: true,
    message: "Photo uploaded successfully.",
    fileId: fileId,
    url: directUrl,
    data: {
      fileId: fileId,
      driveFileId: fileId,
      url: directUrl,
      avatarUrl: directUrl,
      webViewLink: webViewLink,
      name: safeName,
      mimeType: parsed.mimeType,
      sizeBytes: bytes.length
    }
  });
}

function extractBase64Image_(rawData, fallbackMime) {
  var mime = String(fallbackMime || "").trim().toLowerCase();
  var base64 = rawData;

  var match = rawData.match(/^data:([^;]+);base64,(.+)$/i);
  if (match) {
    mime = String(match[1] || "").trim().toLowerCase();
    base64 = String(match[2] || "").trim();
  }

  if (mime === "image/jpg") mime = "image/jpeg";
  if (!mime && !match) mime = "image/jpeg";

  if (!ALLOWED_IMAGE_MIMES[mime]) {
    return null;
  }

  base64 = base64.replace(/\s+/g, "");
  if (!base64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
    return null;
  }

  return {
    mimeType: mime,
    base64: base64
  };
}

function sanitizeFileName_(rawName, defaultExt) {
  var cleaned = String(rawName || "")
    .replace(/[\r\n\t\x00-\x1f\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  if (!cleaned) {
    return "notevault-" + Date.now() + "." + (defaultExt || "jpg");
  }
  return cleaned;
}

function sanitizePlainText_(value, maxLen) {
  return String(value || "")
    .replace(/[\r\n\t\x00-\x1f]+/g, " ")
    .trim()
    .slice(0, maxLen || 120);
}

function escapeHtml_(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
