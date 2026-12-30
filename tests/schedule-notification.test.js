const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DEFAULT_ONESIGNAL_APP_ID,
  ONESIGNAL_NOTIFICATIONS_URL,
  validateScheduleRequest,
  buildOneSignalPayload,
  handleScheduleNotification
} = require("../lib/schedule-notification-core");

test("validateScheduleRequest rejects invalid subscriptionId and past/invalid sendAfter", () => {
  const futureIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const missingSub = validateScheduleRequest({ sendAfter: futureIso, message: "Hi" });
  assert.equal(missingSub.ok, false);
  assert.equal(missingSub.status, 400);
  assert.equal(missingSub.error.code, "INVALID_SUBSCRIPTION_ID");

  const badSub = validateScheduleRequest({ subscriptionId: "a b;drop", sendAfter: futureIso });
  assert.equal(badSub.ok, false);
  assert.equal(badSub.status, 400);

  const badDate = validateScheduleRequest({ subscriptionId: "sub-123456", sendAfter: "not-a-date" });
  assert.equal(badDate.ok, false);
  assert.equal(badDate.error.code, "INVALID_SEND_AFTER");

  const pastDate = validateScheduleRequest({
    subscriptionId: "sub-123456",
    sendAfter: new Date(Date.now() - 5 * 60 * 1000).toISOString()
  });
  assert.equal(pastDate.ok, false);
  assert.equal(pastDate.error.code, "PAST_SEND_AFTER");

  const valid = validateScheduleRequest({
    lastDeviceId: "os-sub-999999",
    title: "Standup",
    message: "Join meeting",
    sendAfter: futureIso
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.data.subscriptionId, "os-sub-999999");
  assert.equal(valid.data.title, "Standup");
});

test("buildOneSignalPayload formats include_subscription_ids and send_after cleanly", () => {
  const sendAfter = "2027-01-01T12:00:00.000Z";
  const payload = buildOneSignalPayload(
    { subscriptionId: "device-sub-abc", title: "Buy milk", message: "2 liters", sendAfter },
    DEFAULT_ONESIGNAL_APP_ID
  );

  assert.deepEqual(payload, {
    app_id: DEFAULT_ONESIGNAL_APP_ID,
    include_subscription_ids: ["device-sub-abc"],
    target_channel: "push",
    headings: { en: "Buy milk" },
    contents: { en: "2 liters" },
    send_after: sendAfter
  });
});

test("handleScheduleNotification returns 503 when ONESIGNAL_REST_API_KEY is missing", async () => {
  const futureIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const res = await handleScheduleNotification({
    body: {
      subscriptionId: "device-sub-12345",
      title: "Reminder",
      message: "Check notes",
      sendAfter: futureIso
    },
    env: {}
  });
  assert.equal(res.status, 503);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, "MISSING_ONESIGNAL_KEY");
});

test("handleScheduleNotification calls OneSignal API with env key and returns notificationId", async () => {
  const futureIso = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  let capturedUrl = "";
  let capturedOpts = null;

  const mockFetch = async (url, opts) => {
    capturedUrl = url;
    capturedOpts = opts;
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({ id: "notif_abc_123", recipients: 1 });
      }
    };
  };

  const res = await handleScheduleNotification({
    body: {
      lastDeviceId: "sub_last_device_01",
      title: "Doctor Visit",
      message: "5 PM clinic",
      sendAfter: futureIso
    },
    env: {
      ONESIGNAL_APP_ID: "test-app-id",
      ONESIGNAL_REST_API_KEY: "test-secret-key"
    },
    fetchImpl: mockFetch
  });

  assert.equal(capturedUrl, ONESIGNAL_NOTIFICATIONS_URL);
  assert.equal(capturedOpts.method, "POST");
  assert.equal(capturedOpts.headers.Authorization, "Key test-secret-key");
  const sentBody = JSON.parse(capturedOpts.body);
  assert.equal(sentBody.app_id, "test-app-id");
  assert.deepEqual(sentBody.include_subscription_ids, ["sub_last_device_01"]);
  assert.equal(sentBody.target_channel, "push");
  assert.equal(sentBody.send_after, futureIso);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.notificationId, "notif_abc_123");
  assert.equal(res.body.recipients, 1);
});

test("handleScheduleNotification forwards upstream OneSignal error responses safely", async () => {
  const futureIso = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const mockFetch = async () => ({
    ok: false,
    status: 400,
    async text() {
      return JSON.stringify({ errors: ["All included players are not subscribed"] });
    }
  });

  const res = await handleScheduleNotification({
    body: {
      subscriptionId: "sub_invalid_999",
      title: "Reminder",
      message: "Hello",
      sendAfter: futureIso
    },
    env: { ONESIGNAL_REST_API_KEY: "test-secret-key" },
    fetchImpl: mockFetch
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, "ONESIGNAL_ERROR");
  assert.match(res.body.message, /not subscribed/i);
});
