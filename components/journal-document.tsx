"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { journalEntries, type JournalEntry } from "../lib/journal";

type EntryContentState =
  | { status: "loading" }
  | { status: "loaded"; markdown: string }
  | { status: "error" };

type EntryContent = {
  slug: string;
  state: EntryContentState;
};

export function JournalDocument() {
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
    <JournalIndex />
  );
}

function JournalIndex() {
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
        <p className="journal-empty">
          No entries yet. Add a Markdown file under{" "}
          <code>public/journal/</code> and register it in{" "}
          <code>lib/journal.ts</code>.
        </p>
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

    fetch(`/journal/${encodeURIComponent(entry.slug)}.md`)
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
            Could not load this entry. Check that its Markdown file exists in{" "}
            <code>public/journal/</code>.
          </p>
        ) : (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ children }) => (
                <>
                  <h1>{children}</h1>
                  <p className="document-lede">{entry.summary}</p>
                </>
              ),
              // Links to other sites open in a new tab so readers keep their place.
              a: ({ href, children }) =>
                href?.startsWith("http") ? (
                  <a href={href} target="_blank" rel="noreferrer">
                    {children}
                  </a>
                ) : (
                  <a href={href}>{children}</a>
                ),
            }}
          >
            {contentState.markdown}
          </ReactMarkdown>
        )}
      </div>
    </>
  );
}
