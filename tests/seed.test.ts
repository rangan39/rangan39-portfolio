import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { folders, journalPosts, pageIds, rootEntries } from "../content/site.ts";

const contentFile = (path: string) => new URL(`../content/${path}`, import.meta.url);

test("entry ids are unique so each hash opens one entry", () => {
  const ids = [...rootEntries, ...folders.flatMap((folder) => folder.children)].map(
    (entry) => entry.id,
  );
  assert.equal(new Set(ids).size, ids.length, `duplicate id in ${ids.join(", ")}`);
});

test("every seeded post and page has its Markdown file", () => {
  for (const post of journalPosts) {
    assert.ok(existsSync(contentFile(`journal/${post.slug}.md`)), `missing content/journal/${post.slug}.md`);
  }
  for (const id of pageIds) {
    const markdown = readFileSync(contentFile(`pages/${id}.md`), "utf8").trim();
    assert.ok(markdown.includes("\n\n"), `content/pages/${id}.md needs a lede, a blank line, then the body`);
  }
});

test("seed SQL escapes quotes and never overwrites existing rows", () => {
  const sql = execFileSync("node", [new URL("../scripts/content/build-seed.ts", import.meta.url).pathname], {
    encoding: "utf8",
  });
  const statements = sql.trim().split("\n").filter((line) => /^INSERT /.test(line));
  assert.ok(statements.length > 0);
  for (const statement of statements) {
    assert.ok(
      /^INSERT OR IGNORE INTO /.test(statement) || /WHERE NOT EXISTS \(/.test(statement),
      `seed statement can overwrite or duplicate rows: ${statement.slice(0, 80)}`,
    );
  }
  assert.match(sql, /there''s no way to recap everything/, "single quotes must be doubled");
});
