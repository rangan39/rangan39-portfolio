// Revision history: every save is recorded with why and by whom, history is
// admin-only, and deleting a draft takes its history with it.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { accessHeader, accessVars, createAccessTeam, ownerEmail } from "./support/access.mjs";
import { createDatabaseState, startWorker } from "./support/worker.mjs";

const origin = "http://localhost";
const slug = "revision-test-post";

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

async function call(method, path, body) {
  const init = { method, headers: { accept: "application/json", ...owner, origin } };
  if (body !== undefined) {
    init.headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  return worker.fetch(path, init);
}

const post = (overrides = {}) => ({
  slug,
  title: "Revision Test",
  date: "2026-12-16",
  summary: "Tracks history.",
  bodyMarkdown: "# Revision Test\n\nFirst words.",
  status: "draft",
  ...overrides,
});

async function history(target = slug) {
  const response = await call("GET", `/api/admin/journal/${target}/revisions`);
  assert.equal(response.status, 200);
  return (await response.json()).revisions;
}

test("seeded posts start with one imported revision", async () => {
  const revisions = await history("neurips-2026-what-counts-as-progress");
  assert.equal(revisions.length, 1);
  assert.equal(revisions[0].reason, "seeded");
  assert.equal(revisions[0].savedBy, "seed");
  assert.equal(revisions[0].status, "published");
});

test("every save is recorded, newest first, with the reason and who saved it", async () => {
  const steps = [
    ["POST", "/api/admin/journal", post(), 201],
    ["PUT", `/api/admin/journal/${slug}`, post({ bodyMarkdown: "# Revision Test\n\nSecond words." }), 200],
    ["PUT", `/api/admin/journal/${slug}`, post({ status: "published" }), 200],
    ["PUT", `/api/admin/journal/${slug}`, post({ status: "published", title: "Revision Test, edited live" }), 200],
    ["PUT", `/api/admin/journal/${slug}`, post({ status: "draft" }), 200],
  ];
  for (const [method, path, body, status] of steps) {
    const response = await call(method, path, body);
    assert.equal(response.status, status, `${method} ${path}`);
    await response.text();
  }

  const revisions = await history();
  assert.deepEqual(
    revisions.map((revision) => [revision.reason, revision.status]),
    [
      ["unpublished", "draft"],
      ["saved", "published"],
      ["published", "published"],
      ["saved", "draft"],
      ["created", "draft"],
    ],
  );
  assert.ok(revisions.every((revision) => revision.savedBy === ownerEmail));
  assert.ok(revisions[0].id > revisions[1].id, "newest first");
  assert.equal(revisions[1].title, "Revision Test, edited live");
});

test("a revision holds exactly what was saved at the time", async () => {
  const revisions = await history();
  const created = revisions.at(-1);
  const response = await call("GET", `/api/admin/journal/${slug}/revisions/${created.id}`);
  assert.equal(response.status, 200);
  const { revision } = await response.json();
  assert.equal(revision.bodyMarkdown, "# Revision Test\n\nFirst words.");
  assert.equal(revision.title, "Revision Test");
  assert.equal(revision.reason, "created");
});

test("failed saves and duplicate creates leave history alone", async () => {
  const before = (await history()).length;
  const seededBefore = (await history("neurips-2026-what-counts-as-progress")).length;

  const invalid = await call("PUT", `/api/admin/journal/${slug}`, post({ date: "not-a-date" }));
  assert.equal(invalid.status, 422);
  await invalid.text();

  const duplicate = await call("POST", "/api/admin/journal", post({ slug: "neurips-2026-what-counts-as-progress" }));
  assert.equal(duplicate.status, 409);
  await duplicate.text();

  assert.equal((await history()).length, before);
  assert.equal((await history("neurips-2026-what-counts-as-progress")).length, seededBefore);
});

test("revision ids only resolve within their own post", async () => {
  const [ownRevision] = await history();
  for (const path of [
    `/api/admin/journal/neurips-2026-what-counts-as-progress/revisions/${ownRevision.id}`,
    `/api/admin/journal/${slug}/revisions/not-a-number`,
    `/api/admin/journal/${slug}/revisions/999999`,
    "/api/admin/journal/no-such-post/revisions",
  ]) {
    const response = await call("GET", path);
    assert.equal(response.status, 404, path);
    await response.text();
  }
});

test("history is admin-only", async () => {
  for (const path of [`/api/admin/journal/${slug}/revisions`, `/api/admin/journal/${slug}/revisions/1`]) {
    const anonymous = await worker.get(path);
    assert.equal(anonymous.status, 401, path);
    await anonymous.text();
  }
  const publicGuess = await worker.get(`/api/journal/${slug}/revisions`);
  assert.equal(publicGuess.status, 404);
  await publicGuess.text();
});

test("deleting a draft deletes its history", async () => {
  const deleted = await call("DELETE", `/api/admin/journal/${slug}`);
  assert.equal(deleted.status, 204);

  const remaining = await worker.db
    .prepare("SELECT count(*) AS count FROM journal_post_revisions WHERE slug = ?")
    .bind(slug)
    .first();
  assert.equal(remaining.count, 0);
  assert.equal((await history("neurips-2026-what-counts-as-progress")).length, 1, "other posts keep theirs");
});
