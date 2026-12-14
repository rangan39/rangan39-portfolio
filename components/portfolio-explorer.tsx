"use client";

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type {
  ExplorerEntry,
  SiteContent,
  ViewId,
} from "../lib/content/types";
import { EmailDocument } from "./documents/email-document";
import { PortfolioBackground } from "./portfolio-background";
import { QuantumRngDocument } from "./qrng/quantum-rng-document";
import { SiteContentProvider } from "./site-content";

const JournalDocument = lazy(() =>
  import("./documents/journal-document").then(
    ({ JournalDocument: Component }) => ({ default: Component }),
  ),
);

// Project pages bring the Markdown parser, so load them only when opened.
const ProjectPageDocument = lazy(() =>
  import("./documents/project-page-document").then(
    ({ ProjectPageDocument: Component }) => ({ default: Component }),
  ),
);

const indexHref = "/";

function allEntriesOf(site: SiteContent) {
  return [
    ...site.rootEntries,
    ...site.folders.flatMap((folder) => folder.children),
  ];
}

function findOpenableEntry(site: SiteContent, id: string) {
  return allEntriesOf(site).find(
    (entry) => entry.id === id && entry.target.kind !== "link",
  );
}

function parentHref(site: SiteContent, entry: ExplorerEntry) {
  const parent = site.folders.find((folder) =>
    folder.children.includes(entry),
  );
  return parent ? `#${parent.id}` : indexHref;
}

function EntryView({ view, about }: { view: ViewId; about: ReactNode }) {
  switch (view) {
    case "about":
      return (
        about ?? (
          <p className="document-lede">This page has no content yet.</p>
        )
      );
    case "email":
      return <EmailDocument />;
    case "quantumRng":
      return <QuantumRngDocument />;
    case "journal":
      return (
        <Suspense fallback={<p className="document-lede">Loading journal…</p>}>
          <JournalDocument />
        </Suspense>
      );
  }
}

function FileRow({ entry }: { entry: ExplorerEntry }) {
  const rowContent = (
    <>
      <span className="entry-mode">{entry.mode}</span>
      <span className="entry-name">{entry.name}</span>
      <span className="entry-meta">{entry.meta}</span>
      <span className="entry-arrow" aria-hidden="true">
        {entry.target.kind === "link" ? "↗" : "→"}
      </span>
    </>
  );

  return entry.target.kind === "link" ? (
    <a
      className="file-row"
      href={entry.target.href}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open ${entry.name}`}
    >
      {rowContent}
    </a>
  ) : (
    <a
      className="file-row"
      href={`#${entry.id}`}
      aria-label={`Open ${entry.name}`}
    >
      {rowContent}
    </a>
  );
}

function ListingHead() {
  return (
    <div className="listing-head" aria-hidden="true">
      <span>mode</span>
      <span>name</span>
      <span>data</span>
      <span />
    </div>
  );
}

export function PortfolioExplorer({
  site,
  about,
}: {
  site: SiteContent;
  /** about.txt, rendered on the server. */
  about: ReactNode;
}) {
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);

  const activeEntry = activeEntryId
    ? findOpenableEntry(site, activeEntryId)
    : null;
  const activeFolder = activeFolderId
    ? site.folders.find((folder) => folder.id === activeFolderId) ?? null
    : null;

  const returnToIndex = useCallback(() => {
    window.location.hash = "";
  }, []);

  useEffect(() => {
    function syncFromHash() {
      const hash = window.location.hash.slice(1);
      // Journal posts live at #journal/<slug>; the journal view reads the slug.
      const entryId = hash.startsWith("journal/") ? "journal" : hash;

      if (findOpenableEntry(site, entryId)) {
        setActiveEntryId(entryId);
        setActiveFolderId(null);
        return;
      }

      setActiveEntryId(null);
      setActiveFolderId(
        site.folders.find((folder) => folder.id === hash)?.id ?? null,
      );
    }

    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [site]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && (activeEntryId || activeFolderId)) {
        returnToIndex();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeEntryId, activeFolderId, returnToIndex]);

  return (
    <SiteContentProvider site={site}>
      <main className="archive-shell">
        {!activeEntry && !activeFolder && <PortfolioBackground />}
        <section className="vault" aria-label="r39 filesystem">
          <div className="vault-bar">
            <span className="vault-path">
              {activeEntry || activeFolder ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the explorer is hash-routed; a full navigation to "/" is what resets it to the index, which a client-side <Link> would not guarantee. */}
                  <a
                    className="vault-root-link"
                    href={indexHref}
                    aria-label="Return to index"
                  >
                    ~/r39
                  </a>
                  <a
                    className="vault-current-path"
                    href={activeEntry ? parentHref(site, activeEntry) : indexHref}
                  >
                    {activeEntry
                      ? activeEntry.path.replace("~/r39", "")
                      : `/${activeFolder?.name}`}
                  </a>
                </>
              ) : (
                <>
                  <span aria-hidden="true">~</span>/r39
                </>
              )}
            </span>
            {activeEntry || activeFolder ? (
              <span className="vault-kind">
                {activeEntry
                  ? activeEntry.name.split(".").at(-1)
                  : "directory"}
              </span>
            ) : (
              // The admin's way in. A full page load on purpose: Cloudflare
              // Access answers /admin with its own sign-in page.
              <a className="vault-kind vault-kind-link" href="/admin">
                admin
              </a>
            )}
          </div>

          {activeEntry && activeEntry.target.kind !== "link" ? (
            <article className="document-view">
              <div
                className={`document-body${
                  activeEntry.name.endsWith(".app") ? " document-body--app" : ""
                }`}
              >
                {activeEntry.target.kind === "view" ? (
                  <EntryView view={activeEntry.target.view} about={about} />
                ) : (
                  <Suspense fallback={<p className="document-lede">Loading…</p>}>
                    <ProjectPageDocument
                      pageId={activeEntry.target.pageId}
                      eyebrow={activeEntry.name}
                    />
                  </Suspense>
                )}
              </div>
            </article>
          ) : activeFolder ? (
            <article className="document-view directory-terminal">
              <div className="directory-view directory-view--terminal">
                <ListingHead />
                {activeFolder.children.map((entry) => (
                  <FileRow entry={entry} key={entry.id} />
                ))}
              </div>
            </article>
          ) : (
            <div className="directory-view">
              <ListingHead />

              {site.rootEntries.map((entry) => (
                <FileRow entry={entry} key={entry.id} />
              ))}

              {site.folders.map((folder) => (
                <a
                  className="file-row folder-row"
                  key={folder.id}
                  href={`#${folder.id}`}
                >
                  <span className="entry-mode">drw</span>
                  <span className="entry-name">{folder.name}</span>
                  <span className="entry-meta">{folder.meta}</span>
                  <span className="entry-arrow" aria-hidden="true">
                    →
                  </span>
                </a>
              ))}
            </div>
          )}

          <div className="vault-footer" aria-hidden="true">
            <span>
              {activeEntry
                ? activeEntry.name
                : activeFolder
                  ? `${activeFolder.meta} / ${activeFolder.name}`
                  : `${site.rootEntries.length + site.folders.length} items / ${allEntriesOf(site).length} files`}
            </span>
            <span className="vault-signal">
              <i />
              ready
            </span>
          </div>
        </section>
      </main>
    </SiteContentProvider>
  );
}
