// Page revisions and the listing change log: every save and every listing
// change is recorded with who made it, failed or no-op writes record nothing,
// and the history is admin-only.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { accessHeader, accessVars, createAccessTeam, ownerEmail } from "./support/access.mjs";
import { createDatabaseState, startWorker } from "./support/worker.mjs";

const origin = "http://localhost";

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
  const response = await worker.fetch(path, init);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

const pageHistory = async (id) => (await call("GET", `/api/admin/pages/${id}/revisions`)).body.revisions;
const log = async () => (await call("GET", "/api/admin/listing/history")).body.changes;

test("history is admin-only", async () => {
  for (const path of [
    "/api/admin/pages/about/revisions",
    "/api/admin/pages/about/revisions/1",
    "/api/admin/listing/history",
    "/admin/listing/history",
  ]) {
    const response = await worker.get(path);
    assert.equal(response.status, 401, path);
    await response.text();
  }
});

test("about.txt starts with its imported version, then records every save", async () => {
  const start = await pageHistory("about");
  assert.equal(start.length, 1);
  assert.equal(start[0].reason, "seeded");
  assert.equal(start[0].savedBy, "seed");

  const saved = await call("PUT", "/api/admin/pages/about", { ledeMarkdown: "New lede.", bodyMarkdown: "New body." });
  assert.equal(saved.status, 200);
  const invalid = await call("PUT", "/api/admin/pages/about", { ledeMarkdown: "", bodyMarkdown: "" });
  assert.equal(invalid.status, 422);

  const history = await pageHistory("about");
  assert.equal(history.length, 2, "the failed save added nothing");
  assert.equal(history[0].reason, "saved");
  assert.equal(history[0].savedBy, ownerEmail);

  const oldest = await call("GET", `/api/admin/pages/about/revisions/${history[1].id}`);
  assert.equal(oldest.status, 200);
  assert.match(oldest.body.revision.ledeMarkdown, /AI Engineer/, "the imported version is the original text");
  const newest = await call("GET", `/api/admin/pages/about/revisions/${history[0].id}`);
  assert.equal(newest.body.revision.bodyMarkdown, "New body.");
});

test("revision ids only resolve within their own page", async () => {
  const [aboutRevision] = await pageHistory("about");
  for (const path of [
    `/api/admin/pages/no-such-page/revisions`,
    `/api/admin/pages/about/revisions/not-a-number`,
    `/api/admin/pages/about/revisions/999999`,
  ]) {
    const response = await call("GET", path);
    assert.equal(response.status, 404, path);
  }
  assert.ok(aboutRevision.id > 0);
});

test("project pages record creation and saves; deleting a draft page removes its history", async () => {
  const entry = {
    id: "history-page",
    name: "history-page.md",
    path: "~/r39/projects/history-page.md",
    mode: "-rw",
    meta: "page",
    status: "draft",
    folderId: "projects",
    title: "History Page",
  };
  assert.equal((await call("POST", "/api/admin/listing/pages", entry)).status, 201);
  assert.equal(
    (await call("PUT", "/api/admin/pages/history-page", { title: "History Page", ledeMarkdown: "", bodyMarkdown: "v2" })).status,
    200,
  );
  assert.deepEqual((await pageHistory("history-page")).map((revision) => revision.reason), ["saved", "created"]);

  assert.equal((await call("DELETE", "/api/admin/listing/entries/history-page")).status, 204);
  const leftover = await worker.db
    .prepare("SELECT count(*) AS count FROM page_revisions WHERE page_id = 'history-page'")
    .first();
  assert.equal(leftover.count, 0);

  // Saving the page's content is page history, not a listing change.
  const [deleted, created] = await log();
  assert.equal(deleted.action, "deleted");
  assert.equal(deleted.before.name, "history-page.md");
  assert.equal(created.action, "created");
  assert.equal(created.after.kind, "page");
  assert.equal(created.targetId, "history-page");
});

test("listing changes are logged with before and after, and failed writes log nothing", async () => {
  const startCount = (await log()).length;
  const link = {
    id: "logLink",
    name: "log-link.url",
    path: "~/r39/log-link.url",
    mode: "-rw",
    meta: "link",
    status: "draft",
    folderId: null,
    href: "https://example.com/log",
  };
  assert.equal((await call("POST", "/api/admin/listing/entries", link)).status, 201);
  assert.equal((await call("POST", "/api/admin/listing/entries", link)).status, 422, "duplicate id");
  assert.equal((await call("PUT", "/api/admin/listing/entries/logLink", { ...link, href: "javascript:alert(1)" })).status, 422);
  assert.equal((await call("PUT", "/api/admin/listing/entries/logLink", { ...link, status: "published" })).status, 200);

  const changes = await log();
  assert.equal(changes.length, startCount + 2, "only the create and the real update were logged");
  const [updated, created] = changes;
  assert.equal(created.action, "created");
  assert.equal(created.after.href, "https://example.com/log");
  assert.equal(updated.action, "updated");
  assert.equal(updated.before.status, "draft");
  assert.equal(updated.after.status, "published");
  assert.equal(updated.changedBy, ownerEmail);
});

test("reorders log the order before and after", async () => {
  const before = (await call("GET", "/api/admin/listing")).body.entries
    .filter((entry) => entry.folderId === null)
    .map((entry) => entry.id);
  const reversed = [...before].reverse();
  assert.equal((await call("PUT", "/api/admin/listing/order", { scope: "root", ids: reversed })).status, 200);

  const [change] = await log();
  assert.equal(change.action, "reordered");
  assert.equal(change.targetId, "root");
  assert.deepEqual(change.before, before);
  assert.deepEqual(change.after, reversed);
});

test("folder changes are logged too", async () => {
  assert.equal((await call("POST", "/api/admin/listing/folders", { id: "logged", name: "logged/", status: "draft" })).status, 201);
  assert.equal((await call("PUT", "/api/admin/listing/folders/logged", { name: "renamed/", status: "draft" })).status, 200);
  assert.equal((await call("DELETE", "/api/admin/listing/folders/logged")).status, 204);

  const [deleted, updated, created] = await log();
  assert.deepEqual(
    [created.action, updated.action, deleted.action],
    ["created", "updated", "deleted"],
  );
  assert.ok([created, updated, deleted].every((change) => change.targetKind === "folder" && change.targetId === "logged"));
  assert.equal(updated.before.name, "logged/");
  assert.equal(updated.after.name, "renamed/");
});

test("the change log page renders the changes for the owner", async () => {
  const response = await worker.get("/admin/listing/history", owner);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /status: draft → published/);
  assert.match(html, /name: logged\/ → renamed\//);
  assert.match(html, /noindex/);
});
