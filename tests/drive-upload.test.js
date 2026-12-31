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

test("uploadFileToDrive sends multipart FormData to /api/upload and caches instant localObjectUrl", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();
  const captured = [];
  const events = [];

  const client = createDriveClient({
    urlApi,
    logger: createSilentLogger(),
    fetchImpl: async (url, init) => {
      captured.push({ url, method: init && init.method, body: init && init.body });
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            success: true,
            fileId: "drive_file_12345",
            url: "https://lh3.googleusercontent.com/d/drive_file_12345",
            name: "profile-u1.jpg",
            mimeType: "image/jpeg",
            size: 1024,
            folderId: "1xcUgdz01v8DIcY06N9hNgMhEEb4jte_H"
          };
        }
      };
    }
  });

  client.onMediaChange((ev) => events.push(ev));
  const blob = new Blob(["jpeg-bytes"], { type: "image/jpeg" });
  const result = await client.uploadFileToDrive(blob, {
    userId: "user_1",
    sessionToken: "tok_abc",
    name: "profile-u1.jpg"
  });

  assert.equal(captured.length, 1);
  assert.equal(captured[0].url, "/api/upload");
  assert.equal(captured[0].method, "POST");
  assert.ok(captured[0].body instanceof FormData);
  assert.equal(captured[0].body.get("userId"), "user_1");
  assert.equal(captured[0].body.get("sessionToken"), "tok_abc");
  assert.equal(captured[0].body.get("name"), "profile-u1.jpg");
  assert.ok(captured[0].body.get("file"));

  assert.equal(result.fileId, "drive_file_12345");
  assert.equal(result.driveFileId, "drive_file_12345");
  assert.equal(result.url, "https://lh3.googleusercontent.com/d/drive_file_12345");
  assert.equal(result.localObjectUrl, "blob:fake/1");
  assert.equal(client.getCachedObjectUrl("drive_file_12345"), "blob:fake/1");
  assert.equal(events[0].type, "uploaded");
});

test("uploadFileToDrive surfaces backend errors without caching failed upload", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();

  const client = createDriveClient({
    urlApi,
    logger: createSilentLogger(),
    fetchImpl: async () => ({
      ok: false,
      status: 503,
      async json() {
        return {
          success: false,
          code: "UPLOAD_NOT_CONFIGURED",
          message: "Server photo storage is not configured yet."
        };
      }
    })
  });

  await assert.rejects(
    () => client.uploadFileToDrive(new Blob(["abc"], { type: "image/jpeg" }), { userId: "u1", sessionToken: "t1" }),
    (err) => err && err.code === "UPLOAD_NOT_CONFIGURED" && err.status === 503
  );
  assert.equal(urlApi.created.length, 0);
});

test("deleteDriveFile revokes cache immediately, calls /api/delete, and deduplicates concurrent requests", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();
  const gate = deferred();
  const calls = [];
  const events = [];

  const client = createDriveClient({
    urlApi,
    logger: createSilentLogger(),
    fetchImpl: async (url, init) => {
      calls.push({ url, method: init && init.method, body: JSON.parse(init.body) });
      await gate.promise;
      return { ok: true, status: 200, async json() { return { success: true, deleted: true }; } };
    }
  });
  client.onMediaChange((ev) => events.push(ev.type));

  const seeded = client.cacheObjectUrl("file_to_delete", new Blob(["old"], { type: "image/jpeg" }));
  assert.equal(seeded, "blob:fake/1");

  const p1 = client.deleteDriveFile("file_to_delete", { userId: "u1", sessionToken: "s1" });
  const p2 = client.deleteDriveFile("file_to_delete", { userId: "u1", sessionToken: "s1" });
  assert.equal(p1, p2);
  assert.equal(client.getCachedObjectUrl("file_to_delete"), null);
  assert.equal(client.isFileDeleted("file_to_delete"), true);
  assert.deepEqual(urlApi.revoked, ["blob:fake/1"]);
  assert.equal(events[0], "deleting");

  gate.resolve();
  assert.equal(await p1, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/delete");
  assert.equal(calls[0].body.fileId, "file_to_delete");
  assert.equal(calls[0].body.userId, "u1");
  assert.equal(calls[0].body.sessionToken, "s1");
  assert.equal(events[1], "deleted");
});

test("deleteDriveFile respects keepTombstoneOnError and clearAllCache resets state", async () => {
  const { createDriveClient } = await loadDriveModule();
  const urlApi = createFakeUrlApi();

  const client = createDriveClient({
    urlApi,
    logger: createSilentLogger(),
    fetchImpl: async () => ({
      ok: false,
      status: 500,
      async json() {
        return { success: false, code: "DELETE_FAILED", message: "Delete failed." };
      }
    })
  });

  await assert.rejects(() =>
    client.deleteDriveFile("keep_deleted_id", { keepTombstoneOnError: true })
  );
  assert.equal(client.isFileDeleted("keep_deleted_id"), true);

  await assert.rejects(() =>
    client.deleteDriveFile("rollback_id", { keepTombstoneOnError: false })
  );
  assert.equal(client.isFileDeleted("rollback_id"), false);

  client.cacheObjectUrl("active_id", new Blob(["img"], { type: "image/jpeg" }));
  client.clearAllCache();
  assert.equal(client.getCachedObjectUrl("active_id"), null);
  assert.equal(client.isFileDeleted("keep_deleted_id"), false);
  assert.deepEqual(urlApi.revoked, ["blob:fake/1"]);
});
