const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

const ONESIGNAL_APP_ID = "a3352f2b-4b7c-4881-9e04-8408185d504c";
// Configure ONESIGNAL_REST_API_KEY via Firebase Functions secrets/environment variables.
const ONESIGNAL_REST_API_KEY = String(process.env.ONESIGNAL_REST_API_KEY || "").trim();
const ONESIGNAL_API_URL = "https://api.onesignal.com/notifications";

async function cancelPreviousOneSignalNotification(notificationId) {
  if (!notificationId || !ONESIGNAL_REST_API_KEY) {
    return;
  }
  try {
    await fetch(
      `${ONESIGNAL_API_URL}/${encodeURIComponent(notificationId)}?app_id=${encodeURIComponent(ONESIGNAL_APP_ID)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Key ${ONESIGNAL_REST_API_KEY}`
        }
      }
    );
  } catch (err) {
    console.warn("Could not cancel previous OneSignal notification:", err && err.message ? err.message : err);
  }
}

/**
 * Sends scheduled note reminders strictly to the user's LAST logged-in device
 * (stored at users/{userId}.activeSubscriptionId) using OneSignal REST API.
 */
exports.scheduleNoteReminderNotification = onDocumentWritten("reminders/{reminderId}", async (event) => {
  const before = event.data && event.data.before && event.data.before.exists ? event.data.before.data() : null;
  const after = event.data && event.data.after && event.data.after.exists ? event.data.after.data() : null;
  const reminderRef = event.data && event.data.after ? event.data.after.ref : null;
  const reminderId = event.params.reminderId;

  // Reminder deleted -> cancel previously scheduled push notification if any
  if (!after) {
    if (before && before.oneSignalNotificationId) {
      await cancelPreviousOneSignalNotification(before.oneSignalNotificationId);
    }
    return;
  }

  // Only process reminders in "scheduled" status (avoids infinite loop when we update status below)
  if (after.status !== "scheduled") {
    if (after.status === "cancelled" && before && before.oneSignalNotificationId) {
      await cancelPreviousOneSignalNotification(before.oneSignalNotificationId);
    }
    return;
  }

  // Avoid re-sending if the reminder time, title, content, and userId did not change
  if (
    before &&
    before.status === "scheduled" &&
    before.oneSignalNotificationId &&
    before.reminderTime === after.reminderTime &&
    before.noteTitle === after.noteTitle &&
    before.noteContent === after.noteContent &&
    before.userId === after.userId
  ) {
    return;
  }

  if (!ONESIGNAL_REST_API_KEY) {
    console.error("ONESIGNAL_REST_API_KEY environment secret is not configured.");
    if (reminderRef) {
      await reminderRef.set(
        {
          status: "failed",
          error: "OneSignal REST API key is not configured.",
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
    return;
  }

  const userId = typeof after.userId === "string" ? after.userId.trim() : "";
  const reminderTimeMs = Date.parse(String(after.reminderTime || ""));
  if (!userId || Number.isNaN(reminderTimeMs)) {
    if (reminderRef) {
      await reminderRef.set(
        {
          status: "failed",
          error: "Invalid userId or reminderTime.",
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
    return;
  }

  const db = getFirestore();
  let userSnap = await db.collection("users").doc(userId).get();
  let userData = userSnap.exists ? userSnap.data() || {} : null;

  // Fallback to ownerUserId if the profile document uses a legacy NoteVault ID
  if ((!userData || (!userData.lastActiveSubscriptionId && !userData.activeSubscriptionId && !userData.latestDeviceId)) && after.ownerUserId && after.ownerUserId !== userId) {
    const ownerSnap = await db.collection("users").doc(String(after.ownerUserId)).get();
    if (ownerSnap.exists) {
      userData = ownerSnap.data() || {};
    }
  }

  const lastActiveSubscriptionId = String(
    (userData && (userData.lastActiveSubscriptionId || userData.activeSubscriptionId || userData.latestDeviceId)) || ""
  ).trim();

  if (!lastActiveSubscriptionId) {
    if (reminderRef) {
      await reminderRef.set(
        {
          status: "failed",
          error: "No lastActiveSubscriptionId found for this user.",
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
    return;
  }

  // Cancel old scheduled notification if this reminder was edited/rescheduled
  if (before && before.oneSignalNotificationId) {
    await cancelPreviousOneSignalNotification(before.oneSignalNotificationId);
  }

  const titleText = String(after.noteTitle || "").trim();
  const contentText = String(after.noteContent || "").trim();
  const combinedMessage = (titleText && contentText && contentText !== titleText
    ? `${titleText}: ${contentText}`
    : (titleText || contentText || "You have a scheduled note reminder.")
  ).slice(0, 500);

  const payload = {
    app_id: ONESIGNAL_APP_ID,
    include_subscription_ids: [lastActiveSubscriptionId],
    target_channel: "push",
    headings: { en: "Reminder" },
    contents: { en: combinedMessage },
    send_after: new Date(reminderTimeMs).toISOString(),
    data: {
      noteId: String(after.noteId || reminderId),
      reminderId: String(reminderId)
    }
  };

  try {
    const response = await fetch(ONESIGNAL_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${ONESIGNAL_REST_API_KEY}`
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || (Array.isArray(result.errors) && result.errors.length > 0)) {
      const errMsg =
        (Array.isArray(result.errors) && result.errors.join("; ")) ||
        result.message ||
        `OneSignal API error (${response.status})`;
      if (reminderRef) {
        await reminderRef.set(
          {
            status: "failed",
            error: String(errMsg).slice(0, 500),
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      }
      return;
    }

    if (reminderRef) {
      await reminderRef.set(
        {
          oneSignalNotificationId: String(result.id || ""),
          targetSubscriptionId: lastActiveSubscriptionId,
          error: "",
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
  } catch (err) {
    if (reminderRef) {
      await reminderRef.set(
        {
          status: "failed",
          error: String((err && err.message) || err || "Network error").slice(0, 500),
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
  }
});
