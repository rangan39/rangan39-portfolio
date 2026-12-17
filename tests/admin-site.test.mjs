// About page, contacts and listing edits, end to end: what the admin saves is
// what visitors see, drafts stay hidden, and unsafe links never render.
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
const aboutPage = async () => (await worker.get("/about")).text();

/** Entry names in the order the public page lists them. */
function publicOrder(html, names) {
  return names
    .map((name) => [name, html.indexOf(name)])
    .filter(([, index]) => index >= 0)
    .sort((first, second) => first[1] - second[1])
    .map(([name]) => name);
}

test("every new admin route refuses anonymous visitors", async () => {
  const routes = [
    ["GET", "/api/admin/pages/about"],
    ["PUT", "/api/admin/pages/about"],
    ["GET", "/api/admin/contacts"],
    ["PUT", "/api/admin/contacts"],
    ["GET", "/api/admin/listing"],
    ["POST", "/api/admin/listing/entries"],
    ["PUT", "/api/admin/listing/entries/github"],
    ["DELETE", "/api/admin/listing/entries/github"],
    ["POST", "/api/admin/listing/folders"],
    ["PUT", "/api/admin/listing/folders/projects"],
    ["DELETE", "/api/admin/listing/folders/projects"],
    ["PUT", "/api/admin/listing/order"],
    ["GET", "/admin/listing"],
    ["GET", "/admin/about"],
    ["GET", "/admin/contacts"],
  ];
  for (const [method, path] of routes) {
    const response = await worker.fetch(path, { method, headers: { origin } });
    assert.equal(response.status, 401, `${method} ${path}`);
    await response.text();
  }
});

test("writes from another site are refused even when signed in", async () => {
  const response = await worker.fetch("/api/admin/pages/about", {
    method: "PUT",
    headers: { ...owner, origin: "https://evil.example", "content-type": "application/json" },
    body: JSON.stringify({ ledeMarkdown: "Hacked.", bodyMarkdown: "Hacked." }),
  });
  assert.equal(response.status, 403);
  await response.text();
  assert.doesNotMatch(await aboutPage(), /Hacked\./);
});

test("saving about.txt changes what visitors see", async () => {
  const saved = await call("PUT", "/api/admin/pages/about", {
    ledeMarkdown: "A rewritten opening line with a [link](https://example.com/about-test).",
    bodyMarkdown: "First new paragraph.\n\nSecond new paragraph.",
  });
  assert.equal(saved.status, 200);

  const html = await aboutPage();
  assert.match(html, /A rewritten opening line/);
  assert.match(html, /Second new paragraph\./);
  assert.doesNotMatch(html, /agentic systems/, "the old about text is gone");

  const invalid = await call("PUT", "/api/admin/pages/about", { ledeMarkdown: "One.\n\nTwo.", bodyMarkdown: "" });
  assert.equal(invalid.status, 422);
  assert.deepEqual(Object.keys(invalid.body.errors).sort(), ["bodyMarkdown", "ledeMarkdown"]);

  const missing = await call("PUT", "/api/admin/pages/no-such-page", { ledeMarkdown: "x", bodyMarkdown: "y" });
  assert.equal(missing.status, 404);
});

test("saving contacts changes email.txt", async () => {
  const saved = await call("PUT", "/api/admin/contacts", {
    contacts: [
      { type: "personal", label: "personal", address: "new-personal@example.com" },
      { type: "work", label: "office", address: "new-work@example.com" },
    ],
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.contacts[1].label, "office");
  assert.match(await home(), /new-work@example\.com/);

  const invalid = await call("PUT", "/api/admin/contacts", {
    contacts: [
      { type: "personal", label: "", address: "nope" },
      { type: "work", label: "work", address: "fine@example.com" },
    ],
  });
  assert.equal(invalid.status, 422);
  assert.ok(invalid.body.errors["personal.label"] && invalid.body.errors["personal.address"]);
});

test("a new link starts as a hidden draft and goes live when published", async () => {
  const link = {
    id: "testLink",
    name: "test-link.git",
    path: "~/r39/projects/test-link",
    mode: "-rw",
    meta: "MIT",
    status: "draft",
    folderId: "projects",
    href: "https://github.com/rangan39/test-link",
  };
  const created = await call("POST", "/api/admin/listing/entries", link);
  assert.equal(created.status, 201);
  assert.equal(created.body.entry.position, 3, "added at the end of its folder");
  assert.doesNotMatch(await home(), /test-link\.git/);

  const duplicate = await call("POST", "/api/admin/listing/entries", link);
  assert.equal(duplicate.status, 422);
  assert.ok(duplicate.body.errors.id);

  const published = await call("PUT", "/api/admin/listing/entries/testLink", { ...link, status: "published" });
  assert.equal(published.status, 200);
  const html = await home();
  assert.match(html, /test-link\.git/);
  assert.match(html, /4 items/, "the projects folder count includes it");
});

test("unsafe links are refused, and never rendered even if one reaches the database", async () => {
  const unsafe = await call("POST", "/api/admin/listing/entries", {
    id: "evilLink",
    name: "evil.url",
    path: "~/r39/evil.url",
    mode: "-rw",
    meta: "link",
    status: "published",
    folderId: null,
    href: "javascript:alert(document.domain)",
  });
  assert.equal(unsafe.status, 422);
  assert.ok(unsafe.body.errors.href);

  // Bypass the API, as a bad import or manual SQL might.
  await worker.db
    .prepare(
      "INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, href, position, status) VALUES ('rawEvil', NULL, 'raw-evil.url', '~/r39/raw-evil.url', '-rw', 'link', 'link', 'javascript:alert(1)', 50, 'published')",
    )
    .run();
  try {
    const html = await home();
    assert.doesNotMatch(html, /raw-evil\.url/);
    assert.doesNotMatch(html, /javascript:alert/);
  } finally {
    await worker.db.prepare("DELETE FROM entries WHERE id = 'rawEvil'").run();
  }
});

test("reordering changes the public order, and stale orders are refused", async () => {
  const names = ["about.txt", "github.url", "linkedin.url", "email.txt"];
  assert.deepEqual(publicOrder(await home(), names), names);

  const reordered = await call("PUT", "/api/admin/listing/order", {
    scope: "root",
    ids: ["email", "about", "github", "linkedin"],
  });
  assert.equal(reordered.status, 200);
  assert.deepEqual(publicOrder(await home(), names), ["email.txt", "about.txt", "github.url", "linkedin.url"]);

  const stale = await call("PUT", "/api/admin/listing/order", { scope: "root", ids: ["email", "about", "github"] });
  assert.equal(stale.status, 409);
  const foreign = await call("PUT", "/api/admin/listing/order", {
    scope: "root",
    ids: ["email", "about", "github", "debianGuide"],
  });
  assert.equal(foreign.status, 409, "ids from another folder are refused");
});

test("moving an entry into a draft folder hides it; publishing the folder shows it", async () => {
  const folder = await call("POST", "/api/admin/listing/folders", { id: "notes", name: "notes/", status: "draft" });
  assert.equal(folder.status, 201);

  const current = (await call("GET", "/api/admin/listing/entries/linkedin")).body.entry;
  const moved = await call("PUT", "/api/admin/listing/entries/linkedin", { ...current, folderId: "notes" });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.entry.folderId, "notes");

  let html = await home();
  assert.doesNotMatch(html, /linkedin\.url/, "inside a draft folder, even a published entry is hidden");
  assert.doesNotMatch(html, /notes\//);

  const live = await call("PUT", "/api/admin/listing/folders/notes", { name: "notes/", status: "published" });
  assert.equal(live.status, 200);
  html = await home();
  assert.match(html, /notes\//);
  assert.match(html, /linkedin\.url/);

  const toMissing = await call("PUT", "/api/admin/listing/entries/linkedin", { ...current, folderId: "nowhere" });
  assert.equal(toMissing.status, 422);
  assert.ok(toMissing.body.errors.folderId);
});

test("deletes are limited to draft links and empty draft folders", async () => {
  const builtIn = await call("DELETE", "/api/admin/listing/entries/about");
  assert.equal(builtIn.status, 409, "built-in views can only be unpublished");

  const publishedLink = await call("DELETE", "/api/admin/listing/entries/testLink");
  assert.equal(publishedLink.status, 409);

  const current = (await call("GET", "/api/admin/listing/entries/testLink")).body.entry;
  await call("PUT", "/api/admin/listing/entries/testLink", { ...current, status: "draft" });
  const deleted = await call("DELETE", "/api/admin/listing/entries/testLink");
  assert.equal(deleted.status, 204);

  const publishedFolder = await call("DELETE", "/api/admin/listing/folders/notes");
  assert.equal(publishedFolder.status, 409);
  await call("PUT", "/api/admin/listing/folders/notes", { name: "notes/", status: "draft" });
  const nonEmpty = await call("DELETE", "/api/admin/listing/folders/notes");
  assert.equal(nonEmpty.status, 409, "linkedin is still inside");

  const linkedin = (await call("GET", "/api/admin/listing/entries/linkedin")).body.entry;
  await call("PUT", "/api/admin/listing/entries/linkedin", { ...linkedin, folderId: null });
  const emptied = await call("DELETE", "/api/admin/listing/folders/notes");
  assert.equal(emptied.status, 204);
});

test("a built-in view can be unpublished to hide it, but never turned into a link", async () => {
  const about = (await call("GET", "/api/admin/listing/entries/about")).body.entry;
  const hidden = await call("PUT", "/api/admin/listing/entries/about", {
    ...about,
    status: "draft",
    href: "javascript:alert(1)",
  });
  assert.equal(hidden.status, 200);
  assert.equal(hidden.body.entry.kind, "view");
  assert.equal(hidden.body.entry.href, null);
  assert.doesNotMatch(await home(), /about\.txt/);
  const hiddenPath = await worker.get("/about");
  assert.equal(hiddenPath.status, 404, "a draft entry's path is a 404");
  await hiddenPath.text();

  await call("PUT", "/api/admin/listing/entries/about", { ...about, status: "published" });
  assert.match(await home(), /about\.txt/);
  assert.equal((await worker.get("/about")).status, 200);
});

test("hiding email.txt or the journal stops their content being sent", async () => {
  const email = (await call("GET", "/api/admin/listing/entries/email")).body.entry;
  await call("PUT", "/api/admin/listing/entries/email", { ...email, status: "draft" });
  assert.doesNotMatch(await home(), /new-personal@example\.com|new-work@example\.com/);
  await call("PUT", "/api/admin/listing/entries/email", { ...email, status: "published" });
  assert.match(await home(), /new-work@example\.com/);

  // The journal is reachable through its index entry inside the journal folder.
  const journalFolder = { name: "journal/", meta: "{posts} entries" };
  await call("PUT", "/api/admin/listing/folders/journal", { ...journalFolder, status: "draft" });
  const hidden = await worker.get("/api/journal/neurips-2026-what-counts-as-progress");
  assert.equal(hidden.status, 404, "post bodies aren't served while the journal is hidden");
  await hidden.text();
  assert.doesNotMatch(await home(), /What Counts as Progress/);

  await call("PUT", "/api/admin/listing/folders/journal", { ...journalFolder, status: "published" });
  const shown = await worker.get("/api/journal/neurips-2026-what-counts-as-progress");
  assert.equal(shown.status, 200);
  await shown.text();
  assert.match(await home(), /What Counts as Progress/);
});
