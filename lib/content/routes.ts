/**
 * The explorer's URLs. Every entry, folder and journal post has a real path
 * so the server can render it: `/about`, `/projects`, `/journal/<slug>`.
 * These used to be URL hashes (`#about`), which never reach the server, so
 * anything that reads the HTML without running JavaScript saw only the index.
 */
import type { ExplorerEntry, ExplorerFolder, SiteContent } from "./types";

export const indexHref = "/";

/** The entry id whose view lists journal posts; posts live under it. */
export const journalEntryId = "journal";

export function entryHref(entry: Pick<ExplorerEntry, "id">) {
  return `/${entry.id}`;
}

export function folderHref(folder: Pick<ExplorerFolder, "id">) {
  return `/${folder.id}`;
}

export function journalPostHref(slug: string) {
  return `/${journalEntryId}/${encodeURIComponent(slug)}`;
}

/** What a path opens, by id, so it can be sent from server to client as-is. */
export type ExplorerLocation =
  | { kind: "index" }
  | { kind: "entry"; entryId: string; journalSlug: string | null }
  | { kind: "folder"; folderId: string };

export function allEntriesOf(site: Pick<SiteContent, "rootEntries" | "folders">) {
  return [...site.rootEntries, ...site.folders.flatMap((folder) => folder.children)];
}

/** An entry that opens inside the explorer: anything but an outside link. */
export function findOpenableEntry(
  site: Pick<SiteContent, "rootEntries" | "folders">,
  id: string,
) {
  return allEntriesOf(site).find(
    (entry) => entry.id === id && entry.target.kind !== "link",
  );
}

/**
 * Resolves path segments (or a legacy hash split on "/") to a location, or
 * null when nothing published lives there. An entry wins over a folder with
 * the same id, as it did with hashes: `/journal` opens the journal view.
 */
export function resolveLocation(
  site: SiteContent,
  segments: readonly string[],
): ExplorerLocation | null {
  if (segments.length === 0) return { kind: "index" };

  const [id, slug, ...rest] = segments;
  if (rest.length > 0) return null;

  if (slug !== undefined) {
    const journal = findOpenableEntry(site, id);
    const isJournalPost =
      id === journalEntryId &&
      journal?.target.kind === "view" &&
      journal.target.view === "journal" &&
      site.journalEntries.some((post) => post.slug === slug);
    return isJournalPost ? { kind: "entry", entryId: id, journalSlug: slug } : null;
  }

  if (findOpenableEntry(site, id)) return { kind: "entry", entryId: id, journalSlug: null };
  if (site.folders.some((folder) => folder.id === id)) return { kind: "folder", folderId: id };
  return null;
}

/** The path an old `#about` or `#journal/<slug>` link now lives at, or null. */
export function pathForLegacyHash(site: SiteContent, hash: string): string | null {
  const segments = hash.replace(/^#/, "").split("/").filter(Boolean);
  if (segments.length === 0) return null;
  let decoded: string[];
  try {
    decoded = segments.map((segment) => decodeURIComponent(segment));
  } catch {
    // A malformed escape (e.g. "#%E0") is just not one of our links.
    return null;
  }
  const location = resolveLocation(site, decoded);
  if (!location || location.kind === "index") return null;
  if (location.kind === "folder") return folderHref({ id: location.folderId });
  return location.journalSlug
    ? journalPostHref(location.journalSlug)
    : entryHref({ id: location.entryId });
}
