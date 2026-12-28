// Image uploads end to end against a local R2 bucket: who may upload, what
// is accepted, how images are served, and that in-use images can't be deleted.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { accessHeader, accessVars, createAccessTeam } from "./support/access.mjs";
import { createDatabaseState, startWorker } from "./support/worker.mjs";

const origin = "http://localhost";

// A real 1x1 transparent PNG.
const pngBytes = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

let state;
let worker;
let owner;

before(async () => {
  state = createDatabaseState();
  const team = await createAccessTeam();
  worker = await startWorker({ stateDir: state.stateDir, vars: accessVars, outbound: team.outbound });
  owner = accessHeader(await team.signToken());
});

after(async () => {
  await worker?.dispose();
  state?.remove();
});

function upload(body, { headers = {}, name = "photo.png", contentType = "image/png" } = {}) {
  return worker.fetch("/api/admin/media", {
    method: "POST",
    headers: { ...owner, origin, "content-type": contentType, "x-file-name": encodeURIComponent(name), ...headers },
    body,
  });
}

async function json(responsePromise) {
  const response = await responsePromise;
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
}

let uploaded;

test("uploads need a signed-in admin from this site", async () => {
  const anonymous = await worker.fetch("/api/admin/media", {
    method: "POST",
    headers: { origin, "content-type": "image/png" },
    body: pngBytes,
  });
  assert.equal(anonymous.status, 401);
  await anonymous.text();

  const crossSite = await upload(pngBytes, { headers: { origin: "https://evil.example" } });
  assert.equal(crossSite.status, 403);
  await crossSite.text();

  for (const path of ["/api/admin/media", "/admin/media"]) {
    const response = await worker.get(path);
    assert.equal(response.status, 401, path);
    await response.text();
  }
});

test("a real PNG is stored under a random dated key and listed", async () => {
  const result = await json(upload(pngBytes, { name: "My Photo.png" }));
  assert.equal(result.status, 201);
  assert.match(result.body.key, /^\d{4}\/\d{2}\/[a-f0-9]{12}-my-photo\.png$/);
  assert.equal(result.body.url, `/media/${result.body.key}`);
  assert.equal(result.body.contentType, "image/png");
  uploaded = result.body;

  const list = await json(worker.fetch("/api/admin/media", { headers: owner }));
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);
  assert.equal(list.body.items[0].originalName, "My Photo.png");
});

test("visitors get the image with locked-down headers", async () => {
  const response = await worker.get(uploaded.url);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.match(response.headers.get("content-security-policy"), /default-src 'none'.*sandbox/);
  assert.match(response.headers.get("cache-control"), /immutable/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), pngBytes);
});

test("the file's bytes decide its type: SVG, HTML and liars are refused", async () => {
  const cases = [
    ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "image/svg+xml", "evil.svg"],
    ["<!doctype html><script>alert(1)</script>", "image/png", "looks-like.png"],
    ["just text", "image/jpeg", "fake.jpg"],
  ];
  for (const [content, contentType, name] of cases) {
    const result = await json(upload(Buffer.from(content), { contentType, name }));
    assert.equal(result.status, 415, name);
  }
  const empty = await json(upload(Buffer.alloc(0)));
  assert.equal(empty.status, 400);

  const tooBig = await json(
    worker.postDeclaringSize("/api/admin/media", 5 * 1024 * 1024 + 1, {
      ...owner,
      origin,
      "content-type": "image/png",
      "x-file-name": "huge.png",
    }),
  );
  assert.equal(tooBig.status, 413);

  const list = await json(worker.fetch("/api/admin/media", { headers: owner }));
  assert.equal(list.body.items.length, 1, "nothing refused was stored");
});

test("malformed or unknown media paths are 404s", async () => {
  for (const path of [
    "/media/../wrangler.json",
    "/media/2026/12/zzzzzzzzzzzz-x.png",
    "/media/2026/12/a1b2c3d4e5f6-photo.svg",
    "/media/2026/12/000000000000-missing.png",
  ]) {
    const response = await worker.get(path);
    assert.equal(response.status, 404, path);
    await response.text();
  }
});

test("an image used by a post can't be deleted until it's removed there", async () => {
  const post = {
    slug: "with-image",
    title: "With Image",
    date: "2026-12-14",
    summary: "Uses an uploaded image.",
    bodyMarkdown: `# With Image\n\n![photo](${uploaded.url})`,
    status: "draft",
  };
  const created = await json(
    worker.fetch("/api/admin/journal", {
      method: "POST",
      headers: { ...owner, origin, "content-type": "application/json" },
      body: JSON.stringify(post),
    }),
  );
  assert.equal(created.status, 201);

  const refused = await json(
    worker.fetch(`/api/admin/media/${uploaded.key}`, { method: "DELETE", headers: { ...owner, origin } }),
  );
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /With Image/);

  await worker.fetch("/api/admin/journal/with-image", { method: "DELETE", headers: { ...owner, origin } });

  const crossSite = await worker.fetch(`/api/admin/media/${uploaded.key}`, {
    method: "DELETE",
    headers: { ...owner, origin: "https://evil.example" },
  });
  assert.equal(crossSite.status, 403);
  await crossSite.text();

  const deleted = await worker.fetch(`/api/admin/media/${uploaded.key}`, { method: "DELETE", headers: { ...owner, origin } });
  assert.equal(deleted.status, 204);
  const gone = await worker.get(uploaded.url);
  assert.equal(gone.status, 404);
  await gone.text();
});
