"use client";

import Link from "next/link";
import { journalPostHref } from "../../lib/content/routes";
import type { JournalEntry } from "../../lib/content/types";
import { useSiteContent } from "../site-content";
import { JournalMarkdown } from "./journal-markdown";

/**
 * The journal index, or one post. The server resolves the slug from the path
 * and sends the post's Markdown, so the post's text is in the page's HTML.
 */
export function JournalDocument({
  selectedSlug,
  markdown,
}: {
  selectedSlug: string | null;
  markdown: string | null;
}) {
  const { journalEntries } = useSiteContent();
  const selectedEntry = journalEntries.find(
    (entry) => entry.slug === selectedSlug,
  );

  return selectedEntry && markdown !== null ? (
    <JournalEntryDocument entry={selectedEntry} markdown={markdown} />
  ) : selectedSlug ? (
    <>
      <p className="document-eyebrow">journal / not found</p>
      <h2>Entry not found</h2>
      <p className="document-lede">
        This entry is not in the journal index.
      </p>
    </>
  ) : (
    <JournalIndex journalEntries={journalEntries} />
  );
}
function JournalIndex({
  journalEntries,
}: {
  journalEntries: JournalEntry[];
}) {
  return (
    <>
      <p className="document-eyebrow">journal / field notes</p>
      <h2>Journal</h2>
      <p className="document-lede">
        Notes, ideas, and things I&apos;m learning along the way.
      </p>
      {journalEntries.length > 0 ? (
        <ol className="journal-entry-list">
          {journalEntries.map((entry) => (
            <li key={entry.slug}>
              <Link className="journal-entry-link" href={journalPostHref(entry.slug)}>
                <span className="journal-entry-date">
                  <time dateTime={entry.date}>{entry.date}</time>
                  <span aria-hidden="true">→</span>
                </span>
                <strong>{entry.title}</strong>
                <span className="journal-entry-summary">{entry.summary}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="journal-empty">No entries yet.</p>
      )}
    </>
  );
}

function JournalEntryDocument({
  entry,
  markdown,
}: {
  entry: JournalEntry;
  markdown: string;
}) {
  return (
    <>
      <p className="document-eyebrow">
        journal / <time dateTime={entry.date}>{entry.date}</time>
      </p>
      <div className="journal-markdown">
        <JournalMarkdown markdown={markdown} summary={entry.summary} />
      </div>
    </>
  );
}
