const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/schedule-notification.js");

function createMockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  let ended = false;
  return {
    headers,
    get statusCode() { return statusCode; },
    get body() { return body; },
    get ended() { return ended; },
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { statusCode = code; return this; },
    json(payload) { body = payload; ended = true; return this; },
    end() { ended = true; return this; }
  };
}

test("api/schedule-notification validates method, env key, subscriptionId, date, and forwards exact OneSignal payload", async () => {
  const origKey = process.env.ONESIGNAL_REST_API_KEY;
  const origFetch = global.fetch;

  try {
    // 1. OPTIONS returns 204
    const optRes = createMockRes();
    await handler({ method: "OPTIONS" }, optRes);
    assert.equal(optRes.statusCode, 204);

    // 2. Non-POST returns 405
    const getRes = createMockRes();
    await handler({ method: "GET" }, getRes);
    assert.equal(getRes.statusCode, 405);

    // 3. Missing env key returns 503
    delete process.env.ONESIGNAL_REST_API_KEY;
    const noKeyRes = createMockRes();
    await handler({ method: "POST", body: {} }, noKeyRes);
    assert.equal(noKeyRes.statusCode, 503);
    assert.equal(noKeyRes.body.code, "ONESIGNAL_KEY_MISSING");

    // 4. Missing subscriptionId returns 409
    process.env.ONESIGNAL_REST_API_KEY = "test_server_secret_key";
    const noSubRes = createMockRes();
    await handler({ method: "POST", body: { title: "Hi", message: "Body", sendAfter: "2026-12-31T10:00:00.000Z" } }, noSubRes);
    assert.equal(noSubRes.statusCode, 409);
    assert.equal(noSubRes.body.code, "SUBSCRIPTION_MISSING");

    // 5. Invalid date returns 400
    const badDateRes = createMockRes();
    await handler({ method: "POST", body: { subscriptionId: "sub-123", title: "Hi", message: "Body", sendAfter: "not-a-date" } }, badDateRes);
    assert.equal(badDateRes.statusCode, 400);
    assert.equal(badDateRes.body.code, "INVALID_DATE");

    // 6. Valid POST forwards exact OneSignal v16 payload and returns JSON response
    let capturedUrl = "";
    let capturedOpts = null;
    global.fetch = async (url, opts) => {
      capturedUrl = url;
      capturedOpts = opts;
      return {
        ok: true,
        status: 200,
        async json() {
          return { id: "os-notif-999", recipients: 1 };
        }
      };
    };

    const okRes = createMockRes();
    await handler({
      method: "POST",
      body: {
        subscriptionId: "sub-abc-123",
        title: "Meeting",
        message: "Standup at 10am",
        sendAfter: "2026-12-31T10:00:00.000Z",
        noteId: "NOTE_42"
      }
    }, okRes);

    assert.equal(capturedUrl, "https://api.onesignal.com/notifications");
    assert.equal(capturedOpts.method, "POST");
    assert.equal(capturedOpts.headers["Content-Type"], "application/json");
    assert.equal(capturedOpts.headers.Authorization, "Key test_server_secret_key");

    const sentPayload = JSON.parse(capturedOpts.body);
    assert.equal(sentPayload.app_id, "a3352f2b-4b7c-4881-9e04-8408185d504c");
    assert.deepEqual(sentPayload.include_subscription_ids, ["sub-abc-123"]);
    assert.equal(sentPayload.target_channel, "push");
    assert.deepEqual(sentPayload.headings, { en: "Meeting" });
    assert.deepEqual(sentPayload.contents, { en: "Standup at 10am" });
    assert.equal(sentPayload.send_after, "2026-12-31T10:00:00.000Z");
    assert.deepEqual(sentPayload.data, { noteId: "NOTE_42" });

    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.success, true);
    assert.equal(okRes.body.id, "os-notif-999");
  } finally {
    if (origKey === undefined) delete process.env.ONESIGNAL_REST_API_KEY;
    else process.env.ONESIGNAL_REST_API_KEY = origKey;
    global.fetch = origFetch;
  }
});
