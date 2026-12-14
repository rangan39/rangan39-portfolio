/**
 * Shapes of the content the explorer shows. The D1 repository returns these
 * with drafts already removed, so anything typed here is safe to send to the
 * browser.
 */

export type ContentStatus = "draft" | "published";

/** Built-in views rendered by the site itself rather than loaded as content. */
export type ViewId = "about" | "email" | "journal" | "quantumRng";

export type EntryTarget =
  | { kind: "link"; href: string }
  | { kind: "view"; view: ViewId }
  /** A Markdown page from the pages table, loaded when opened. */
  | { kind: "page"; pageId: string };

export type ExplorerEntry = {
  /** Also the URL hash that opens the entry, e.g. `#about`. */
  id: string;
  name: string;
  path: string;
  mode: string;
  meta: string;
  target: EntryTarget;
};

export type ExplorerFolder = {
  id: string;
  name: string;
  meta: string;
  children: ExplorerEntry[];
};

export type JournalEntry = {
  slug: string;
  title: string;
  date: string;
  summary: string;
};

export type EmailContact = {
  type: "personal" | "work";
  label: string;
  address: string;
};

/** Markdown for a prose view such as about.txt or a project page. */
export type ProsePage = {
  /** Heading for project pages; about.txt has none. */
  title?: string | null;
  ledeMarkdown: string;
  bodyMarkdown: string;
};

/** Everything a visitor's browser receives about the site's structure. */
export type SiteContent = {
  rootEntries: ExplorerEntry[];
  folders: ExplorerFolder[];
  journalEntries: JournalEntry[];
  contacts: EmailContact[];
};
