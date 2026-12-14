// Runs the built Worker (dist/server) in workerd with a real local D1,
// migrated and seeded with the same commands used for development.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const distServer = join(repoRoot, "dist/server");
const builtConfig = JSON.parse(readFileSync(join(distServer, "wrangler.json"), "utf8"));
const [database] = builtConfig.d1_databases;

let stateDir;
let mf;
let db;

function wrangler(...args) {
  execFileSync("npx", ["wrangler", ...args, "--local", "--persist-to", stateDir], {
    cwd: repoRoot,
    env: { ...process.env, WRANGLER_LOG_PATH: join(stateDir, "wrangler.log") },
    stdio: "pipe",
  });
}

before(async () => {
  assert.ok(database, "dist/server/wrangler.json has no D1 binding. Run `npm run build` first.");
  stateDir = mkdtempSync(join(tmpdir(), "portfolio-test-"));

  const seedFile = join(stateDir, "seed.sql");
  writeFileSync(
    seedFile,
    execFileSync("node", ["scripts/content/build-seed.ts"], { cwd: repoRoot }),
  );
  wrangler("d1", "migrations", "apply", database.binding);
  wrangler("d1", "execute", database.binding, "--file", seedFile);

  mf = new Miniflare({
    rootPath: distServer,
    scriptPath: "index.js",
    modules: true,
    modulesRules: [{ type: "ESModule", include: ["**/*.js"] }],
    compatibilityDate: builtConfig.compatibility_date,
    compatibilityFlags: builtConfig.compatibility_flags,
    d1Databases: { [database.binding]: database.database_id },
    d1Persist: join(stateDir, "v3", "d1"),
  });
  db = await mf.getD1Database(database.binding);
});

after(async () => {
  await mf?.dispose();
  if (stateDir) rmSync(stateDir, { recursive: true, force: true });
});

async function get(path) {
  return mf.dispatchFetch(`http://localhost${path}`, {
    headers: { accept: "text/html" },
  });
}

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
  assert.match(html, /2 entries/, "journal folder meta should count published posts");
  assert.match(html, /agentic systems/, "about.txt should be rendered from the pages table");
  assert.doesNotMatch(html, /work\/|contact\//);
  assert.doesNotMatch(html, /nested-files|nested-row|nested-branch/);
  assert.doesNotMatch(html, /independent builder/i);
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
    assert.match(html, /2 entries/, "draft posts must not count toward the journal total");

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
