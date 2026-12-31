const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

async function loadDriveModule() {
  const modPath = pathToFileURL(path.resolve(__dirname, "../js/drive-upload.js")).href;
  return import(modPath);
}

function createFakeUrlApi() {
  let seq = 0;
  const created = [];
  const revoked = [];
  return {
    created,
    revoked,
    createObjectURL(_blob) {
      seq += 1;
      const url = `blob:fake/${seq}`;
      created.push(url);
      return url;
    },
    revokeObjectURL(url) {
      revoked.push(url);
    }
  };
}

function createSilentLogger() {
  return { log() {}, info() {}, warn() {}, error() {} };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test("uploadFileToDrive enforces target folder, returns instant localObjectUrl with awaitPublic: false, and emits events", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();
  const permGate = deferred();
  const calls = [];
  const events = [];

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi,
    logger: createSilentLogger(),
    fetchImpl: async (url, init) => {
      calls.push({ url, method: init && init.method });
      if (String(url).includes("/upload/drive/v3/files")) {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              id: "drive_file_12345",
              name: "profile-u1.jpg",
              mimeType: "image/jpeg",
              size: 1024,
              parents: ["1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H"]
            };
          }
        };
      }
      if (String(url).includes("/permissions")) {
        await permGate.promise;
        return { ok: true, status: 200, async json() { return {}; } };
      }
      throw new Error(`Unexpected URL: ${url}`);
    }
  });

  client.setAccessToken("tok_initial", { email: "user@example.com" });
  client.onMediaChange((ev) => events.push(ev));

  const blob = new Blob(["jpeg-bytes"], { type: "image/jpeg" });
  const result = await client.uploadFileToDrive(blob, {
    folderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    name: "profile-u1.jpg",
    makePublic: true,
    awaitPublic: false
  });

  assert.equal(result.driveFileId, "drive_file_12345");
  assert.deepEqual(result.parents, ["1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H"]);
  assert.equal(result.localObjectUrl, "blob:fake/1");
  assert.equal(client.getCachedObjectUrl("drive_file_12345"), "blob:fake/1");
  assert.equal(events[0].type, "uploaded");
  assert.equal(result.isPublic, false);

  permGate.resolve();
  const isPublic = await result.permissionPromise;
  assert.equal(isPublic, true);
  assert.equal(result.isPublic, true);
  assert.equal(events[1].type, "public-ready");
});

test("uploadFileToDrive rejects 403/404 with FOLDER_ACCESS_DENIED without retrying root Drive", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();
  let uploadAttempts = 0;

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi,
    logger: createSilentLogger(),
    fetchImpl: async () => {
      uploadAttempts += 1;
      return {
        ok: false,
        status: 403,
        async json() {
          return { error: { message: "Insufficient permissions for parent folder." } };
        }
      };
    }
  });
  client.setAccessToken("tok_initial", { email: "user@example.com" });

  await assert.rejects(
    () => client.uploadFileToDrive(new Blob(["abc"], { type: "image/jpeg" }), { makePublic: true }),
    (err) => err && err.code === "FOLDER_ACCESS_DENIED" && err.status === 403
  );
  assert.equal(uploadAttempts, 1);
  assert.equal(urlApi.created.length, 0);
});

test("uploadFileToDrive retries once on 401 with refreshed OAuth token", async () => {
  const { createDriveClient } = await loadDriveModule();
  const tokensUsed = [];
  let reconnectCalls = 0;

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi: createFakeUrlApi(),
    logger: createSilentLogger(),
    connectOverride: async () => {
      reconnectCalls += 1;
      return "tok_refreshed";
    },
    fetchImpl: async (_url, init) => {
      const auth = init && init.headers ? init.headers.Authorization : "";
      tokensUsed.push(auth);
      if (auth === "Bearer tok_stale") {
        return { ok: false, status: 401, async json() { return {}; } };
      }
      return {
        ok: true,
        status: 200,
        async json() {
          return { id: "drive_after_retry", parents: ["1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H"] };
        }
      };
    }
  });
  client.setAccessToken("tok_stale", { email: "user@example.com" });

  const uploaded = await client.uploadFileToDrive(new Blob(["x"], { type: "image/jpeg" }));
  assert.equal(uploaded.driveFileId, "drive_after_retry");
  assert.equal(reconnectCalls, 1);
  assert.deepEqual(tokensUsed, ["Bearer tok_stale", "Bearer tok_refreshed"]);
});

test("deleteDriveFile immediately revokes cache and prevents in-flight fetch from resurrecting deleted photo", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();
  const fetchGate = deferred();
  const deleteGate = deferred();
  const events = [];

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi,
    logger: createSilentLogger(),
    fetchImpl: async (url, init) => {
      const method = (init && init.method) || "GET";
      if (method === "GET" && String(url).includes("alt=media")) {
        await fetchGate.promise;
        return {
          ok: true,
          status: 200,
          async blob() {
            return new Blob(["stale-image"], { type: "image/jpeg" });
          }
        };
      }
      if (method === "DELETE") {
        await deleteGate.promise;
        return { ok: true, status: 204 };
      }
      throw new Error(`Unexpected call: ${method} ${url}`);
    }
  });
  client.setAccessToken("tok_ok", { email: "user@example.com" });
  client.onMediaChange((ev) => events.push(ev.type));

  // Seed cache and verify revoke happens immediately upon calling deleteDriveFile
  const seeded = client.cacheObjectUrl("file_to_delete", new Blob(["old"], { type: "image/jpeg" }));
  assert.equal(seeded, "blob:fake/1");

  const deletePromise = client.deleteDriveFile("file_to_delete");
  assert.equal(client.getCachedObjectUrl("file_to_delete"), null);
  assert.equal(client.isFileDeleted("file_to_delete"), true);
  assert.deepEqual(urlApi.revoked, ["blob:fake/1"]);
  assert.equal(events[0], "deleting");

  deleteGate.resolve();
  assert.equal(await deletePromise, true);
  assert.equal(events[1], "deleted");

  // Also test race: fetch starts BEFORE markFileDeleted/deleteDriveFile, resolves AFTER
  const inFlight = client.fetchDriveFileObjectUrl("race_file_id");
  client.markFileDeleted("race_file_id");
  fetchGate.resolve();
  const resolved = await inFlight;
  assert.equal(resolved, null);
  assert.equal(client.getCachedObjectUrl("race_file_id"), null);
  assert.equal(client.isFileDeleted("race_file_id"), true);
});

test("deleteDriveFile falls back to PATCH removeParents on 403 and retries 401 cleanly", async () => {
  const { createDriveClient } = await loadDriveModule();
  const calls = [];
  let patchCount = 0;

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi: createFakeUrlApi(),
    logger: createSilentLogger(),
    connectOverride: async () => "tok_fresh",
    fetchImpl: async (url, init) => {
      const method = (init && init.method) || "GET";
      const auth = init && init.headers ? init.headers.Authorization : "";
      calls.push({ method, url, auth });
      if (method === "DELETE") {
        return { ok: false, status: 403 };
      }
      if (method === "PATCH") {
        patchCount += 1;
        if (patchCount === 1) {
          return { ok: false, status: 401 };
        }
        return { ok: true, status: 200 };
      }
      throw new Error(`Unexpected call: ${method} ${url}`);
    }
  });
  client.setAccessToken("tok_expiring", { email: "user@example.com" });

  // Second DELETE retry succeeds via PATCH with refreshed token
  const ok = await client.deleteDriveFile("shared_file_99", {
    folderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H"
  });
  assert.equal(ok, true);
  assert.equal(client.isFileDeleted("shared_file_99"), true);
  assert.ok(
    calls.some(
      (c) =>
        c.method === "PATCH" &&
        c.auth === "Bearer tok_fresh" &&
        String(c.url).includes("removeParents=1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H")
    )
  );
});

test("deleteDriveFile deduplicates concurrent requests and respects keepTombstoneOnError", async () => {
  const { createDriveClient } = await loadDriveModule();
  const gate = deferred();
  let deleteCalls = 0;

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi: createFakeUrlApi(),
    logger: createSilentLogger(),
    fetchImpl: async () => {
      deleteCalls += 1;
      await gate.promise;
      return { ok: false, status: 500 };
    }
  });
  client.setAccessToken("tok_ok", { email: "user@example.com" });

  const p1 = client.deleteDriveFile("dup_file", { keepTombstoneOnError: true });
  const p2 = client.deleteDriveFile("dup_file", { keepTombstoneOnError: true });
  assert.equal(p1, p2);
  gate.resolve();
  await assert.rejects(() => p1);
  assert.equal(deleteCalls, 1);
  assert.equal(client.isFileDeleted("dup_file"), true);

  // Without keepTombstoneOnError, failure rolls back tombstone
  await assert.rejects(() => client.deleteDriveFile("rollback_file", { keepTombstoneOnError: false }));
  assert.equal(client.isFileDeleted("rollback_file"), false);
});

test("fetchDriveFileObjectUrl marks 404 files as deleted to stop stale retries", async () => {
  const { createDriveClient } = await loadDriveModule();
  let getCalls = 0;

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi: createFakeUrlApi(),
    logger: createSilentLogger(),
    fetchImpl: async () => {
      getCalls += 1;
      return { ok: false, status: 404 };
    }
  });
  client.setAccessToken("tok_ok", { email: "user@example.com" });

  assert.equal(await client.fetchDriveFileObjectUrl("gone_file"), null);
  assert.equal(await client.fetchDriveFileObjectUrl("gone_file"), null);
  assert.equal(getCalls, 1);
  assert.equal(client.isFileDeleted("gone_file"), true);
});

test("secondary auth null event does not wipe an externally provided OAuth token or cached URL", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();

  const client = createDriveClient({
    defaultFolderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H",
    urlApi,
    logger: createSilentLogger()
  });

  client.setAccessToken("tok_from_google_login", { email: "user@example.com" });
  client.cacheObjectUrl("avatar_1", new Blob(["img"], { type: "image/jpeg" }));

  client._applySecondaryAuthState(null);
  assert.equal(client.getAccessToken(), "tok_from_google_login");
  assert.equal(client.getCachedObjectUrl("avatar_1"), "blob:fake/1");

  await client.disconnectGoogleDrive();
  assert.equal(client.getAccessToken(), null);
  assert.equal(client.getCachedObjectUrl("avatar_1"), null);
  assert.deepEqual(urlApi.revoked, ["blob:fake/1"]);
});
