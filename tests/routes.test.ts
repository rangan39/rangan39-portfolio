import assert from "node:assert/strict";
import test from "node:test";
import { pathForLegacyHash, resolveLocation } from "../lib/content/routes.ts";
import type { SiteContent } from "../lib/content/types.ts";

const site: SiteContent = {
  rootEntries: [
    { id: "about", name: "about.txt", path: "~/r39/about.txt", mode: "-rw", meta: "", target: { kind: "view", view: "about" } },
    { id: "github", name: "github.url", path: "~/r39/github.url", mode: "-rw", meta: "", target: { kind: "link", href: "https://github.com/rangan39" } },
  ],
  folders: [
    {
      id: "projects",
      name: "projects/",
      meta: "",
      children: [
        { id: "quantumRng", name: "quantum-rng.app", path: "~/r39/projects/quantum-rng.app", mode: "-rwx", meta: "", target: { kind: "view", view: "quantumRng" } },
        { id: "notes", name: "notes.md", path: "~/r39/projects/notes.md", mode: "-rw", meta: "", target: { kind: "page", pageId: "notes" } },
      ],
    },
    {
      id: "journal",
      name: "journal/",
      meta: "",
      children: [
        { id: "journal", name: "index.md", path: "~/r39/journal/index.md", mode: "-rw", meta: "", target: { kind: "view", view: "journal" } },
      ],
    },
  ],
  journalEntries: [{ slug: "first-post", title: "First", date: "2026-12-01", summary: "" }],
  contacts: [],
};

test("resolves the index, entries, folders and journal posts", () => {
  assert.deepEqual(resolveLocation(site, []), { kind: "index" });
  assert.deepEqual(resolveLocation(site, ["quantumRng"]), { kind: "entry", entryId: "quantumRng", journalSlug: null });
  assert.deepEqual(resolveLocation(site, ["notes"]), { kind: "entry", entryId: "notes", journalSlug: null });
  assert.deepEqual(resolveLocation(site, ["projects"]), { kind: "folder", folderId: "projects" });
  assert.deepEqual(resolveLocation(site, ["journal", "first-post"]), { kind: "entry", entryId: "journal", journalSlug: "first-post" });
});

test("an entry wins over a folder with the same id, as hashes did", () => {
  assert.deepEqual(resolveLocation(site, ["journal"]), { kind: "entry", entryId: "journal", journalSlug: null });
});

test("unknown paths, outside links and stray nesting resolve to nothing", () => {
  for (const segments of [["nope"], ["github"], ["journal", "missing-post"], ["projects", "quantumRng"], ["about", "first-post"], ["journal", "first-post", "extra"]]) {
    assert.equal(resolveLocation(site, segments), null, segments.join("/"));
  }
});

test("journal posts need the journal view to be published", () => {
  const withoutJournal = { ...site, folders: site.folders.filter((folder) => folder.id !== "journal") };
  assert.equal(resolveLocation(withoutJournal, ["journal", "first-post"]), null);
});

test("legacy hashes map to their new paths; other hashes are left alone", () => {
  assert.equal(pathForLegacyHash(site, "#quantumRng"), "/quantumRng");
  assert.equal(pathForLegacyHash(site, "#projects"), "/projects");
  assert.equal(pathForLegacyHash(site, "#journal/first-post"), "/journal/first-post");
  for (const hash of ["", "#", "#step-6", "#github", "#%E0%A4%A"]) {
    assert.equal(pathForLegacyHash(site, hash), null, hash);
  }
});
