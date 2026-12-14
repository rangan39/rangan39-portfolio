// The admin journal API, end to end against the built Worker and a seeded D1:
// who may write, what gets validated, and that drafts stay off the public site.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { accessHeader, accessVars, createAccessTeam } from "./support/access.mjs";
import { createDatabaseState, startWorker } from "./support/worker.mjs";

const origin = "http://localhost";

let state;
let team;
let worker;
let owner;

before(async () => {
  state = createDatabaseState();
  team = await createAccessTeam();
  worker = await startWorker({ stateDir: state.stateDir, vars: accessVars, outbound: team.outbound });
  owner = accessHeader(await team.signToken());
});

after(async () => {
  await worker?.dispose();
  state?.remove();
});

async function request(method, path, { body, rawBody, headers = {}, contentType = "application/json" } = {}) {
  const init = { method, headers: { accept: "application/json", ...headers } };
  if (rawBody !== undefined || body !== undefined) {
    init.headers["content-type"] = contentType;
    init.body = rawBody ?? JSON.stringify(body);
  }
  return worker.fetch(path, init);
}

const asOwner = (extra = {}) => ({ ...owner, origin, ...extra });

const draft = {
  slug: "admin-api-test-post",
  title: "Admin API Test Post",
  date: "2026-12-15",
  summary: "Written by the test suite.",
  bodyMarkdown: "# Admin API Test Post\n\nHello from the tests.",
  status: "draft",
};

async function publicView(slug) {
  const home = await (await worker.get("/")).text();
  const api = await worker.get(`/api/journal/${slug}`);
  return { home, apiStatus: api.status, apiBody: await api.text() };
}

test("writes need a signed-in admin and a same-origin request", async () => {
  const cases = [
    ["no token", { origin }, 401],
    ["no Origin header", { ...owner }, 403],
    ["another site's Origin", { ...owner, origin: "https://evil.example" }, 403],
    ["a lookalike Origin", { ...owner, origin: "http://localhost.evil.example" }, 403],
  ];
  for (const [name, headers, status] of cases) {
    const response = await request("POST", "/api/admin/journal", { body: draft, headers });
    assert.equal(response.status, status, name);
    await response.text();
  }
  const list = await (await request("GET", "/api/admin/journal", { headers: owner })).json();
  assert.ok(!list.posts.some((post) => post.slug === draft.slug), "nothing may have been created");
});

test("rejects bodies that aren't JSON or are too large", async () => {
  const notJson = await request("POST", "/api/admin/journal", {
    rawBody: "slug=x",
    contentType: "application/x-www-form-urlencoded",
    headers: asOwner(),
  });
  assert.equal(notJson.status, 415);
  await notJson.text();

  const broken = await request("POST", "/api/admin/journal", { rawBody: "{not json", headers: asOwner() });
  assert.equal(broken.status, 400);
  await broken.text();

  const huge = await request("POST", "/api/admin/journal", {
    body: { ...draft, bodyMarkdown: "x".repeat(1_100_000) },
    headers: asOwner(),
  });
  assert.equal(huge.status, 413);
  await huge.text();
});

test("invalid posts come back as 422 with a message per field", async () => {
  const response = await request("POST", "/api/admin/journal", {
    body: { ...draft, slug: "Bad Slug", date: "2026-02-30", bodyMarkdown: "  ", status: "live" },
    headers: asOwner(),
  });
  assert.equal(response.status, 422);
  const { errors } = await response.json();
  assert.deepEqual(Object.keys(errors).sort(), ["bodyMarkdown", "date", "slug", "status"]);
});

test("a draft is saved for the admin but invisible to visitors", async () => {
  const created = await request("POST", "/api/admin/journal", { body: draft, headers: asOwner() });
  assert.equal(created.status, 201);
  const { post } = await created.json();
  assert.equal(post.status, "draft");
  assert.equal(post.bodyMarkdown, draft.bodyMarkdown);

  const again = await request("POST", "/api/admin/journal", { body: draft, headers: asOwner() });
  assert.equal(again.status, 409, "slugs are unique");
  assert.ok((await again.json()).errors.slug);

  const adminView = await request("GET", `/api/admin/journal/${draft.slug}`, { headers: owner });
  assert.equal(adminView.status, 200);
  await adminView.text();

  const visitor = await publicView(draft.slug);
  assert.equal(visitor.apiStatus, 404);
  assert.ok(!visitor.home.includes(draft.title), "draft title leaked onto the home page");
  assert.match(visitor.home, /2 entries/);
});

test("publishing makes it public; the URL slug can't be changed by the body", async () => {
  const published = await request("PUT", `/api/admin/journal/${draft.slug}`, {
    body: { ...draft, slug: "sneaky-rename", title: "Admin API Test Post (live)", status: "published" },
    headers: asOwner(),
  });
  assert.equal(published.status, 200);
  const { post } = await published.json();
  assert.equal(post.slug, draft.slug);
  assert.equal(post.status, "published");

  const renamed = await request("GET", "/api/admin/journal/sneaky-rename", { headers: owner });
  assert.equal(renamed.status, 404);
  await renamed.text();

  const visitor = await publicView(draft.slug);
  assert.equal(visitor.apiStatus, 200);
  assert.match(visitor.apiBody, /Hello from the tests/);
  assert.ok(visitor.home.includes("Admin API Test Post (live)"));
  assert.match(visitor.home, /3 entries/);
});

test("published posts can't be deleted until they're unpublished", async () => {
  const refused = await request("DELETE", `/api/admin/journal/${draft.slug}`, { headers: asOwner() });
  assert.equal(refused.status, 409);
  await refused.text();

  const unpublished = await request("PUT", `/api/admin/journal/${draft.slug}`, {
    body: { ...draft, status: "draft" },
    headers: asOwner(),
  });
  assert.equal(unpublished.status, 200);
  await unpublished.text();
  assert.equal((await publicView(draft.slug)).apiStatus, 404, "unpublishing hides it again");

  const crossSite = await request("DELETE", `/api/admin/journal/${draft.slug}`, {
    headers: { ...owner, origin: "https://evil.example" },
  });
  assert.equal(crossSite.status, 403, "deletes need the same-origin check too");
  await crossSite.text();

  const deleted = await request("DELETE", `/api/admin/journal/${draft.slug}`, { headers: asOwner() });
  assert.equal(deleted.status, 204);
  const gone = await request("GET", `/api/admin/journal/${draft.slug}`, { headers: owner });
  assert.equal(gone.status, 404);
  await gone.text();
});

test("unknown and hostile slugs are 404s, not errors", async () => {
  for (const slug of ["no-such-post", "%27%3B%20DROP%20TABLE%20journal_posts%3B--", "..%2F..%2Fadmin"]) {
    const put = await request("PUT", `/api/admin/journal/${slug}`, { body: draft, headers: asOwner() });
    assert.ok([404, 422].includes(put.status), `PUT ${slug} -> ${put.status}`);
    await put.text();
    const del = await request("DELETE", `/api/admin/journal/${slug}`, { headers: asOwner() });
    assert.equal(del.status, 404, `DELETE ${slug}`);
    await del.text();
  }
  const list = await (await request("GET", "/api/admin/journal", { headers: owner })).json();
  assert.equal(list.posts.length, 2, "the seeded posts are untouched");
});

test("the admin pages render for the owner and refuse everyone else", async () => {
  for (const path of ["/admin/journal", "/admin/journal/new", "/admin/journal/neurips-2026-what-counts-as-progress"]) {
    const anonymous = await worker.get(path);
    assert.equal(anonymous.status, 401, path);
    await anonymous.text();

    const signedIn = await worker.get(path, owner);
    assert.equal(signedIn.status, 200, path);
    const html = await signedIn.text();
    assert.match(html, /noindex/, path);
  }
  const missing = await worker.get("/admin/journal/no-such-post", owner);
  assert.equal(missing.status, 404);
  await missing.text();
});
