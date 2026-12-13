import assert from "node:assert/strict";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the public portfolio", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>r39 \/ archive<\/title>/i);
  assert.match(html, /small software, strange ideas, useful edges\./i);
  assert.match(html, /about\.txt/);
  assert.match(html, /github\.url/);
  assert.match(html, /linkedin\.url/);
  assert.doesNotMatch(html, /work\//);
  assert.match(html, /email\.txt/);
  assert.doesNotMatch(html, /contact\//);
  assert.match(html, /projects\//);
  assert.match(html, /journal\//);
  assert.doesNotMatch(html, /nested-files|nested-row|nested-branch/);
  assert.doesNotMatch(html, /Gaurav Ranganath|independent builder/i);
});
