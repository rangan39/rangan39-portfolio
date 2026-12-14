// Project pages: listing entries that open a Markdown page. Drafts and
// unlisted pages stay private; deleting a draft page removes its content.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { accessHeader, accessVars, createAccessTeam } from "./support/access.mjs";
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

const home = async () => (await worker.get("/")).text();
async function publicPage(id) {
  const response = await worker.get(`/api/pages/${id}`);
  const text = await response.text();
  return { status: response.status, body: response.ok ? JSON.parse(text) : text };
}

const pageEntry = {
  id: "routerbench",
  name: "routerbench.md",
  path: "~/r39/projects/routerbench.md",
  mode: "-rw",
  meta: "page",
  status: "draft",
  folderId: "projects",
  title: "RouterBench",
};

test("page routes refuse anonymous visitors", async () => {
  for (const [method, path] of [
    ["POST", "/api/admin/listing/pages"],
    ["GET", "/admin/pages/routerbench"],
  ]) {
    const response = await worker.fetch(path, { method, headers: { origin } });
    assert.equal(response.status, 401, `${method} ${path}`);
    await response.text();
  }
});

test("a new page starts as a hidden, empty draft", async () => {
  const created = await call("POST", "/api/admin/listing/pages", pageEntry);
  assert.equal(created.status, 201);
  assert.equal(created.body.entry.kind, "page");
  assert.equal(created.body.entry.pageId, "routerbench");
  assert.equal(created.body.entry.href, null);

  assert.doesNotMatch(await home(), /routerbench\.md/);
  assert.equal((await publicPage("routerbench")).status, 404);

  const editor = await worker.get("/admin/pages/routerbench", owner);
  assert.equal(editor.status, 200);
  assert.match(await editor.text(), /RouterBench/);
});

test("new pages need a free id and a title", async () => {
  for (const [body, field] of [
    [{ ...pageEntry, id: "routerbench" }, "id"],
    [{ ...pageEntry, id: "about" }, "id"],
    [{ ...pageEntry, id: "untitled", title: "  " }, "title"],
    [{ ...pageEntry, id: "badPath", path: "/etc/passwd" }, "path"],
  ]) {
    const response = await call("POST", "/api/admin/listing/pages", body);
    assert.equal(response.status, 422, JSON.stringify(body));
    assert.ok(response.body.errors[field], `${field} error for ${body.id}`);
  }
});

test("writing the page and publishing its entry makes it public", async () => {
  const content = {
    title: "RouterBench",
    ledeMarkdown: "A benchmark for **LLM routing**.",
    bodyMarkdown: "## Results\n\n| model | score |\n| --- | --- |\n| a | 1 |\n\n<script>alert(1)</script>",
  };
  const saved = await call("PUT", "/api/admin/pages/routerbench", content);
  assert.equal(saved.status, 200);
  assert.equal((await publicPage("routerbench")).status, 404, "still a draft");

  const entry = (await call("GET", "/api/admin/listing/entries/routerbench")).body.entry;
  await call("PUT", "/api/admin/listing/entries/routerbench", { ...entry, status: "published" });

  assert.match(await home(), /routerbench\.md/);
  const page = await publicPage("routerbench");
  assert.equal(page.status, 200);
  assert.equal(page.body.title, "RouterBench");
  assert.match(page.body.bodyMarkdown, /## Results/);
});

test("project pages need a title; the opening line is optional", async () => {
  const noTitle = await call("PUT", "/api/admin/pages/routerbench", { title: "", ledeMarkdown: "", bodyMarkdown: "Body." });
  assert.equal(noTitle.status, 422);
  assert.ok(noTitle.body.errors.title);
  assert.equal(noTitle.body.errors.ledeMarkdown, undefined);

  const longBody = await call("PUT", "/api/admin/pages/routerbench", {
    title: "RouterBench",
    ledeMarkdown: "",
    bodyMarkdown: "x".repeat(100_001),
  });
  assert.equal(longBody.status, 422);
  assert.ok(longBody.body.errors.bodyMarkdown);
});

test("about.txt is not a project page and keeps its own rules", async () => {
  assert.equal((await publicPage("about")).status, 404, "about is served by the home page, not /api/pages");
  const missingLede = await call("PUT", "/api/admin/pages/about", { title: "Ignored", ledeMarkdown: "", bodyMarkdown: "x" });
  assert.equal(missingLede.status, 422);
  assert.ok(missingLede.body.errors.ledeMarkdown);

  const saved = await call("PUT", "/api/admin/pages/about", { title: "Ignored", ledeMarkdown: "Hi.", bodyMarkdown: "There." });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.page.title, null, "about.txt never gets a title");
});

test("a page inside a draft folder is hidden with it", async () => {
  await call("PUT", "/api/admin/listing/folders/projects", { name: "projects/", status: "draft" });
  assert.equal((await publicPage("routerbench")).status, 404);
  await call("PUT", "/api/admin/listing/folders/projects", { name: "projects/", status: "published" });
  assert.equal((await publicPage("routerbench")).status, 200);
});

test("the database refuses page entries without a page, or with a link", async () => {
  for (const sql of [
    "INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, page_id, position, status) VALUES ('noPage', NULL, 'x', '~/r39/x', '-rw', 'x', 'page', NULL, 99, 'draft')",
    "INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, href, page_id, position, status) VALUES ('mixed', NULL, 'x', '~/r39/x', '-rw', 'x', 'page', 'https://example.com', 'about', 99, 'draft')",
    "INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, page_id, position, status) VALUES ('ghost', NULL, 'x', '~/r39/x', '-rw', 'x', 'page', 'no-such-page', 99, 'draft')",
  ]) {
    await assert.rejects(worker.db.prepare(sql).run(), /constraint/i, sql.slice(0, 120));
  }
});

test("published pages can't be deleted; a deleted draft takes its content with it", async () => {
  const refused = await call("DELETE", "/api/admin/listing/entries/routerbench");
  assert.equal(refused.status, 409);

  const entry = (await call("GET", "/api/admin/listing/entries/routerbench")).body.entry;
  await call("PUT", "/api/admin/listing/entries/routerbench", { ...entry, status: "draft" });
  const deleted = await call("DELETE", "/api/admin/listing/entries/routerbench");
  assert.equal(deleted.status, 204);

  const leftover = await worker.db.prepare("SELECT count(*) AS count FROM pages WHERE id = 'routerbench'").first();
  assert.equal(leftover.count, 0);
  const editor = await worker.get("/admin/pages/routerbench", owner);
  assert.equal(editor.status, 404);
  await editor.text();
  assert.equal((await publicPage("routerbench")).status, 404);
});
