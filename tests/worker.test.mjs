// Public site behaviour of the built Worker against a seeded local D1.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { createDatabaseState, repoRoot, startWorker } from "./support/worker.mjs";

let state;
let worker;
let db;
let get;

before(async () => {
  state = createDatabaseState();
  worker = await startWorker({ stateDir: state.stateDir });
  ({ db, get } = worker);
});

after(async () => {
  await worker?.dispose();
  state?.remove();
});

test("server-renders the public portfolio from D1", async () => {
  const response = await get("/");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>r39 \/ archive<\/title>/i);
  assert.match(html, /small software, strange ideas, useful edges\./i);
  assert.match(html, /about\.txt/);
  assert.match(html, /github\.url/);
  assert.match(html, /linkedin\.url/);
  assert.match(html, /email\.txt/);
  assert.match(html, /projects\//);
  assert.match(html, /journal\//);
  assert.match(html, /1 entry\b/, "journal folder meta should count published posts, in the singular for one");
  assert.doesNotMatch(html, /agentic systems/, "about.txt's text ships only at /about");
  assert.match(html, /<a class="vault-kind vault-kind-link" href="\/admin">admin<\/a>/);
  assert.doesNotMatch(html, /work\/|contact\//);
  assert.doesNotMatch(html, /nested-files|nested-row|nested-branch/);
  assert.doesNotMatch(html, /independent builder/i);
});

test("every entry, folder and journal post has a server-rendered path", async () => {
  const cases = [
    ["/quantumRng", /<title>quantum-rng\.app · r39<\/title>/, /Truly Random, Slightly Biased: Measuring Qubit Bias on IBM Quantum Hardware/],
    ["/about", /<title>about\.txt · r39<\/title>/, /agentic systems/],
    ["/projects", /<title>projects\/ · r39<\/title>/, /quantum-rng\.app/],
    ["/journal", /<title>index\.md · r39<\/title>/, /href="\/journal\/neurips-2026-what-counts-as-progress"/],
    [
      "/journal/neurips-2026-what-counts-as-progress",
      /<title>NeurIPS 2026 Retrospective: What Counts as Progress\? · r39<\/title>/,
      /<h1>NeurIPS 2026 Retrospective/,
    ],
  ];
  for (const [path, title, body] of cases) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, title, `${path} title`);
    assert.match(html, body, `${path} content should be in the HTML`);
  }

  const index = await (await get("/")).text();
  assert.match(index, /href="\/about"/, "listing links use paths, not hashes");
  assert.match(index, /href="\/projects"/);
  assert.doesNotMatch(index, /href="#/);
});

test("unknown, link-only and draft paths are 404s", async () => {
  await db
    .prepare("INSERT INTO journal_posts (slug, title, date, summary, body_markdown, status) VALUES ('route-draft', 'Route Draft', '2099-01-01', 'x', '# Route Draft Body', 'draft')")
    .run();
  try {
    for (const path of ["/does-not-exist", "/github", "/journal/route-draft", "/journal/does-not-exist", "/projects/quantumRng", "/about/neurips-2026-what-counts-as-progress"]) {
      const response = await get(path);
      assert.equal(response.status, 404, path);
      assert.doesNotMatch(await response.text(), /Route Draft Body/);
    }
  } finally {
    await db.prepare("DELETE FROM journal_posts WHERE slug = 'route-draft'").run();
  }
});

test("serves a published post's Markdown", async () => {
  const response = await get("/api/journal/neurips-2026-what-counts-as-progress");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/markdown\b/);
  assert.match(await response.text(), /^# NeurIPS 2026 Retrospective/);
});

test("unknown and malformed slugs are 404s", async () => {
  for (const slug of ["does-not-exist", "..%2F..%2Fetc%2Fpasswd", "%27%20OR%201%3D1--"]) {
    const response = await get(`/api/journal/${slug}`);
    assert.equal(response.status, 404, `slug ${slug}`);
    await response.text();
  }
});

test("drafts never reach visitors", async () => {
  await db.batch([
    db.prepare(
      "INSERT INTO journal_posts (slug, title, date, summary, body_markdown, status) VALUES ('secret-draft', 'Secret Draft Title', '2099-01-01', 'unpublished', '# Secret Draft Body', 'draft')",
    ),
    db.prepare(
      "INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, view, position, status) VALUES ('draftEntry', NULL, 'draft-entry.txt', '~/r39/draft-entry.txt', '-rw', 'x', 'view', 'about', 99, 'draft')",
    ),
    db.prepare(
      "INSERT INTO folders (id, name, meta, position, status) VALUES ('hiddenFolder', 'hidden-folder/', NULL, 99, 'draft')",
    ),
    db.prepare(
      "INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, href, position, status) VALUES ('childOfDraft', 'hiddenFolder', 'child-of-draft.url', '~/r39/hidden/child', '-rw', 'x', 'link', 'https://example.com/child-of-draft', 0, 'published')",
    ),
  ]);

  try {
    const html = await (await get("/")).text();
    for (const leaked of ["Secret Draft", "draft-entry.txt", "hidden-folder/", "child-of-draft"]) {
      assert.ok(!html.includes(leaked), `"${leaked}" leaked into the public page`);
    }
    assert.match(html, /1 entry\b/, "draft posts must not count toward the journal total");

    const draftBody = await get("/api/journal/secret-draft");
    assert.equal(draftBody.status, 404);
    assert.doesNotMatch(await draftBody.text(), /Secret Draft Body/);
  } finally {
    await db.batch([
      db.prepare("DELETE FROM entries WHERE id IN ('draftEntry', 'childOfDraft')"),
      db.prepare("DELETE FROM folders WHERE id = 'hiddenFolder'"),
      db.prepare("DELETE FROM journal_posts WHERE slug = 'secret-draft'"),
    ]);
  }
});

test("journal Markdown is no longer shipped as public static files", () => {
  assert.ok(!existsSync(join(repoRoot, "public/journal")));
  assert.ok(!existsSync(join(repoRoot, "dist/client/journal")));
});
