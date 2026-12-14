"use client";

import { useEffect, useState } from "react";
import type { JournalEntry } from "../../lib/content/types";
import { useSiteContent } from "../site-content";
import { JournalMarkdown } from "./journal-markdown";

type EntryContentState =
  | { status: "loading" }
  | { status: "loaded"; markdown: string }
  | { status: "error" };

type EntryContent = {
  slug: string;
  state: EntryContentState;
};

export function JournalDocument() {
  const { journalEntries } = useSiteContent();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  useEffect(() => {
    function syncEntryFromHash() {
      const [section, slug] = window.location.hash.slice(1).split("/", 2);
      setSelectedSlug(section === "journal" && slug ? slug : null);
    }

    syncEntryFromHash();
    window.addEventListener("hashchange", syncEntryFromHash);
    return () => window.removeEventListener("hashchange", syncEntryFromHash);
  }, []);

  const selectedEntry = journalEntries.find(
    (entry) => entry.slug === selectedSlug,
  );

  return selectedEntry ? (
    <JournalEntryDocument entry={selectedEntry} />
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
              <a className="journal-entry-link" href={`#journal/${entry.slug}`}>
                <span className="journal-entry-date">
                  <time dateTime={entry.date}>{entry.date}</time>
                  <span aria-hidden="true">→</span>
                </span>
                <strong>{entry.title}</strong>
                <span className="journal-entry-summary">{entry.summary}</span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p className="journal-empty">No entries yet.</p>
      )}
    </>
  );
}

function JournalEntryDocument({ entry }: { entry: JournalEntry }) {
  const [content, setContent] = useState<EntryContent>({
    slug: entry.slug,
    state: { status: "loading" },
  });
  const contentState =
    content.slug === entry.slug ? content.state : { status: "loading" as const };

  useEffect(() => {
    let active = true;

    fetch(`/api/journal/${encodeURIComponent(entry.slug)}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Journal entry request failed: ${response.status}`);
        }
        return response.text();
      })
      .then((markdown) => {
        if (active) {
          setContent({
            slug: entry.slug,
            state: { status: "loaded", markdown },
          });
        }
      })
      .catch((error: unknown) => {
        console.error(`Unable to load journal entry "${entry.slug}".`, error);
        if (active) {
          setContent({ slug: entry.slug, state: { status: "error" } });
        }
      });

    return () => {
      active = false;
    };
  }, [entry.slug]);

  return (
    <>
      <p className="document-eyebrow">
        journal / <time dateTime={entry.date}>{entry.date}</time>
      </p>
      <div className="journal-markdown">
        {contentState.status === "loading" ? (
          <p>Loading entry…</p>
        ) : contentState.status === "error" ? (
          <p role="alert">
            Could not load this entry. Reload the page to try again.
          </p>
        ) : (
          <JournalMarkdown
            markdown={contentState.markdown}
            summary={entry.summary}
          />
        )}
      </div>
    </>
  );
}
