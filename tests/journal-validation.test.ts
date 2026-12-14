import assert from "node:assert/strict";
import test from "node:test";
import { postLimits, slugify, validatePost } from "../lib/content/journal-validation.ts";

const valid = {
  slug: "a-good-post",
  title: "A Good Post",
  date: "2026-12-14",
  summary: "One sentence.",
  bodyMarkdown: "# A Good Post\r\n\r\nBody.",
  status: "draft",
};

test("accepts a valid post and normalises whitespace and line endings", () => {
  const result = validatePost({ ...valid, title: "  A Good Post  ", slug: " a-good-post " });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.post.title, "A Good Post");
  assert.equal(result.post.slug, "a-good-post");
  assert.equal(result.post.bodyMarkdown, "# A Good Post\n\nBody.");
});

test("rejects slugs the database would refuse or that read badly in a URL", () => {
  for (const slug of ["", "Upper-Case", "-leading", "has space", "../etc", "ünïcode", "a".repeat(postLimits.slug + 1)]) {
    const result = validatePost({ ...valid, slug });
    assert.equal(result.ok, false, `slug ${JSON.stringify(slug)}`);
    if (!result.ok) assert.ok(result.errors.slug);
  }
});

test("rejects impossible or malformed dates", () => {
  for (const date of ["", "2026-13-01", "2026-02-30", "14/12/2026", "2026-12-14T00:00"]) {
    const result = validatePost({ ...valid, date });
    assert.equal(result.ok, false, `date ${date}`);
    if (!result.ok) assert.ok(result.errors.date);
  }
});

test("requires title, summary and body, within limits", () => {
  const empty = validatePost({ ...valid, title: " ", summary: "", bodyMarkdown: "\n\n" });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.deepEqual(Object.keys(empty.errors).sort(), ["bodyMarkdown", "summary", "title"]);

  const long = validatePost({
    ...valid,
    title: "t".repeat(postLimits.title + 1),
    summary: "s".repeat(postLimits.summary + 1),
    bodyMarkdown: "b".repeat(postLimits.bodyMarkdown + 1),
  });
  assert.equal(long.ok, false);
  if (!long.ok) assert.deepEqual(Object.keys(long.errors).sort(), ["bodyMarkdown", "summary", "title"]);
});

test("status must be draft or published", () => {
  for (const status of [undefined, "", "live", "PUBLISHED"]) {
    const result = validatePost({ ...valid, status });
    assert.equal(result.ok, false, `status ${status}`);
  }
});

test("non-object and non-string input is rejected, not thrown", () => {
  for (const input of [null, undefined, "a string", 42, [], { title: 5, slug: {} }]) {
    assert.equal(validatePost(input).ok, false);
  }
});

test("slugify makes URL-safe slugs from titles", () => {
  assert.equal(slugify("NeurIPS 2026 Retrospective: What Counts as Progress?"), "neurips-2026-retrospective-what-counts-as-progress");
  assert.equal(slugify("  Café — déjà vu!  "), "cafe-deja-vu");
  assert.equal(slugify("!!!"), "");
  assert.ok(slugify("word ".repeat(40)).length <= postLimits.slug);
  assert.doesNotMatch(slugify("word ".repeat(40)), /-$/);
});
