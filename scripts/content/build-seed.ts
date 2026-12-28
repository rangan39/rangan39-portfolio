/**
 * Prints SQL that loads content/ into the D1 content tables. Uses
 * INSERT OR IGNORE so re-running never overwrites rows edited in the admin.
 *
 *   node scripts/content/build-seed.ts > .wrangler/seed.sql
 */
import { readFileSync } from "node:fs";
import {
  contacts,
  folders,
  journalPosts,
  pageIds,
  rootEntries,
  type SeedEntry,
} from "../../content/site.ts";

type SqlValue = string | number | null;

const contentDir = new URL("../../content/", import.meta.url);

function sqlLiteral(value: SqlValue) {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

function insert(table: string, row: Record<string, SqlValue>) {
  const columns = Object.keys(row).join(", ");
  const values = Object.values(row).map(sqlLiteral).join(", ");
  return `INSERT OR IGNORE INTO ${table} (${columns}) VALUES (${values});`;
}

function readContentFile(relativePath: string) {
  const url = new URL(relativePath, contentDir);
  try {
    return readFileSync(url, "utf8");
  } catch (error) {
    throw new Error(
      `Cannot read content/${relativePath}. Add the file or remove its entry from content/site.ts.`,
      { cause: error },
    );
  }
}

function entryRow(entry: SeedEntry, folderId: string | null, position: number) {
  return {
    id: entry.id,
    folder_id: folderId,
    name: entry.name,
    path: entry.path,
    mode: entry.mode,
    meta: entry.meta,
    target_kind: entry.target.kind,
    href: entry.target.kind === "link" ? entry.target.href : null,
    view: entry.target.kind === "view" ? entry.target.view : null,
    position,
    status: entry.status,
  };
}

const statements: string[] = [];

folders.forEach((folder, position) => {
  statements.push(
    insert("folders", {
      id: folder.id,
      name: folder.name,
      meta: folder.meta ?? null,
      position,
      status: folder.status,
    }),
  );
});

rootEntries.forEach((entry, position) => {
  statements.push(insert("entries", entryRow(entry, null, position)));
});

for (const folder of folders) {
  folder.children.forEach((entry, position) => {
    statements.push(insert("entries", entryRow(entry, folder.id, position)));
  });
}

for (const post of journalPosts) {
  statements.push(
    insert("journal_posts", {
      ...post,
      body_markdown: readContentFile(`journal/${post.slug}.md`),
    }),
  );
}

for (const id of pageIds) {
  const markdown = readContentFile(`pages/${id}.md`).trim();
  const ledeEnd = markdown.indexOf("\n\n");
  if (ledeEnd === -1) {
    throw new Error(
      `content/pages/${id}.md needs a lede paragraph, a blank line, then the body.`,
    );
  }
  statements.push(
    insert("pages", {
      id,
      lede_markdown: markdown.slice(0, ledeEnd).trim(),
      body_markdown: markdown.slice(ledeEnd).trim(),
    }),
  );
}

contacts.forEach((contact, position) => {
  statements.push(insert("contacts", { ...contact, position }));
});

// Posts with no history yet get a starting revision. Guarded the same way as
// the inserts above: running the seed again adds nothing.
statements.push(
  "INSERT INTO journal_post_revisions (slug, title, date, summary, body_markdown, status, reason, saved_by, saved_at) " +
    "SELECT slug, title, date, summary, body_markdown, status, 'seeded', 'seed', updated_at FROM journal_posts AS post " +
    "WHERE NOT EXISTS (SELECT 1 FROM journal_post_revisions AS revision WHERE revision.slug = post.slug);",
);
statements.push(
  "INSERT INTO page_revisions (page_id, title, lede_markdown, body_markdown, reason, saved_by, saved_at) " +
    "SELECT id, title, lede_markdown, body_markdown, 'seeded', 'seed', updated_at FROM pages AS page " +
    "WHERE NOT EXISTS (SELECT 1 FROM page_revisions AS revision WHERE revision.page_id = page.id);",
);

process.stdout.write(`${statements.join("\n")}\n`);
