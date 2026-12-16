import assert from "node:assert/strict";
import test from "node:test";
import {
  isSafeHref,
  validateContacts,
  validateEntry,
  validateFolder,
  validateOrder,
  validatePage,
} from "../lib/content/site-validation.ts";

test("only absolute http(s) links are safe to render", () => {
  for (const href of ["https://github.com/rangan39", "http://example.com/a?b=c"]) {
    assert.equal(isSafeHref(href), true, href);
  }
  for (const href of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "mailto:someone@example.com",
    "/relative/path",
    "//evil.example",
    "https://",
    "",
  ]) {
    assert.equal(isSafeHref(href), false, href);
  }
});

const link = {
  id: "newProject",
  name: "new-project.git",
  path: "~/r39/projects/new-project",
  mode: "-rw",
  meta: "MIT",
  status: "draft",
  folderId: "projects",
  href: "https://github.com/rangan39/new-project",
};

test("a valid link entry passes", () => {
  const result = validateEntry(link, { isLink: true });
  assert.equal(result.ok, true);
});

test("link entries reject unsafe or missing hrefs", () => {
  for (const href of ["javascript:alert(document.cookie)", "", "github.com/rangan39", undefined]) {
    const result = validateEntry({ ...link, href }, { isLink: true });
    assert.equal(result.ok, false, String(href));
    if (!result.ok) assert.ok(result.errors.href);
  }
});

test("built-in views ignore any href they are sent", () => {
  const result = validateEntry({ ...link, href: "javascript:alert(1)" }, { isLink: false });
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.value.href, null);
});

test("entry ids, paths, modes and folders are constrained", () => {
  const cases = {
    id: ["", "Upper", "1leading", "has space", "x".repeat(65), "admin", "api", "media", "assets"],
    path: ["projects/x", "/etc/passwd", ""],
    mode: ["", "rw-r--r--x1", "<b>"],
    folderId: ["Projects", "../x"],
    status: ["live", ""],
  };
  for (const [field, values] of Object.entries(cases)) {
    for (const value of values) {
      const result = validateEntry({ ...link, [field]: value }, { isLink: true });
      assert.equal(result.ok, false, `${field}=${JSON.stringify(value)}`);
      if (!result.ok) assert.ok(result.errors[field as keyof typeof result.errors], `${field} error`);
    }
  }
  const root = validateEntry({ ...link, folderId: "" }, { isLink: true });
  assert.equal(root.ok && root.value.folderId, null, "an empty folder means the root");
});

test("folders need a slug id and a name ending in a slash", () => {
  assert.equal(validateFolder({ id: "notes", name: "notes/", status: "draft" }).ok, true);
  const bad = validateFolder({ id: "Notes", name: "notes", status: "x" });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["id", "name", "status"]);
  const reserved = validateFolder({ id: "admin", name: "admin/", status: "draft" });
  assert.equal(reserved.ok, false, "a folder at /admin could never be opened");
});

test("pages need a single-paragraph lede and a body", () => {
  assert.equal(validatePage({ ledeMarkdown: "Hello.", bodyMarkdown: "More." }).ok, true);
  const twoParagraphs = validatePage({ ledeMarkdown: "One.\r\n\r\nTwo.", bodyMarkdown: "x" });
  assert.equal(twoParagraphs.ok, false);
  const empty = validatePage({});
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.deepEqual(Object.keys(empty.errors).sort(), ["bodyMarkdown", "ledeMarkdown"]);
});

test("contacts need both inboxes with real-looking addresses", () => {
  const good = {
    contacts: [
      { type: "personal", label: "personal", address: "me@example.com" },
      { type: "work", label: "work", address: "me@work.example" },
    ],
  };
  assert.equal(validateContacts(good).ok, true);

  const badAddress = validateContacts({
    contacts: [good.contacts[0], { ...good.contacts[1], address: "not an email" }],
  });
  assert.equal(badAddress.ok, false);
  if (!badAddress.ok) assert.ok(badAddress.errors["work.address"]);

  for (const input of [{}, { contacts: [] }, { contacts: [good.contacts[0]] }, null]) {
    assert.equal(validateContacts(input).ok, false);
  }
});

test("order requests list each id once", () => {
  assert.equal(validateOrder({ scope: "root", ids: ["a", "b"] }).ok, true);
  for (const input of [{ scope: "root", ids: ["a", "a"] }, { scope: "", ids: [] }, { scope: "root", ids: "a" }, { scope: "root", ids: [1] }]) {
    assert.equal(validateOrder(input).ok, false, JSON.stringify(input));
  }
});
