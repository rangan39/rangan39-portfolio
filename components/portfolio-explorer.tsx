"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import {
  allEntriesOf,
  entryHref,
  findOpenableEntry,
  folderHref,
  indexHref,
  pathForLegacyHash,
  type ExplorerLocation,
} from "../lib/content/routes";
import type {
  ExplorerEntry,
  ProsePage,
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
const ProjectPageView = lazy(() =>
  import("./documents/project-page-document").then(
    ({ ProjectPageView: Component }) => ({ default: Component }),
  ),
);

function parentHref(site: SiteContent, entry: ExplorerEntry) {
  const parent = site.folders.find((folder) =>
    folder.children.includes(entry),
  );
  return parent ? folderHref(parent) : indexHref;
}

function EntryView({
  view,
  about,
  journalSlug,
  journalMarkdown,
}: {
  view: ViewId;
  about: ReactNode;
  journalSlug: string | null;
  journalMarkdown: string | null;
}) {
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
          <JournalDocument
            selectedSlug={journalSlug}
            markdown={journalMarkdown}
          />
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
    <Link
      className="file-row"
      href={entryHref(entry)}
      aria-label={`Open ${entry.name}`}
    >
      {rowContent}
    </Link>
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
  location,
  about,
  projectPage,
  journalMarkdown,
}: {
  site: SiteContent;
  /** What the current path opens; the server resolved it. */
  location: ExplorerLocation;
  /** about.txt, rendered on the server; null unless it is open. */
  about: ReactNode;
  /** The open project page's content, loaded on the server. */
  projectPage: ProsePage | null;
  /** The open journal post's Markdown, loaded on the server. */
  journalMarkdown: string | null;
}) {
  const router = useRouter();

  const activeEntry =
    location.kind === "entry"
      ? (findOpenableEntry(site, location.entryId) ?? null)
      : null;
  const activeFolder =
    location.kind === "folder"
      ? (site.folders.find((folder) => folder.id === location.folderId) ??
        null)
      : null;
  const journalSlug = location.kind === "entry" ? location.journalSlug : null;
  const isOpen = location.kind !== "index";

  // Links shared before paths existed (#quantumRng, #journal/<slug>), and
  // hash links still inside published Markdown, move to their real path.
  // Hashes that aren't ours, such as heading anchors, are left alone.
  useEffect(() => {
    function redirectLegacyHash() {
      const path = pathForLegacyHash(site, window.location.hash);
      if (path) router.replace(path);
    }

    redirectLegacyHash();
    window.addEventListener("hashchange", redirectLegacyHash);
    return () => window.removeEventListener("hashchange", redirectLegacyHash);
  }, [site, router]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) {
        router.push(indexHref);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, router]);

  return (
    <SiteContentProvider site={site}>
      <main className="archive-shell">
        {!activeEntry && !activeFolder && <PortfolioBackground />}
        <section className="vault" aria-label="r39 filesystem">
          <div className="vault-bar">
            <span className="vault-path">
              {activeEntry || activeFolder ? (
                <>
                  <Link
                    className="vault-root-link"
                    href={indexHref}
                    aria-label="Return to index"
                  >
                    ~/r39
                  </Link>
                  <Link
                    className="vault-current-path"
                    href={activeEntry ? parentHref(site, activeEntry) : indexHref}
                  >
                    {activeEntry
                      ? activeEntry.path.replace("~/r39", "")
                      : `/${activeFolder?.name}`}
                  </Link>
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
              // eslint-disable-next-line @next/next/no-html-link-for-pages -- a client-side <Link> would skip the Access sign-in.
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
                  <EntryView
                    view={activeEntry.target.view}
                    about={about}
                    journalSlug={journalSlug}
                    journalMarkdown={journalMarkdown}
                  />
                ) : projectPage ? (
                  <Suspense fallback={<p className="document-lede">Loading…</p>}>
                    <ProjectPageView
                      page={projectPage}
                      eyebrow={activeEntry.name}
                    />
                  </Suspense>
                ) : (
                  <p role="alert" className="document-lede">
                    Could not load this page. Reload to try again.
                  </p>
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
                <Link
                  className="file-row folder-row"
                  key={folder.id}
                  href={folderHref(folder)}
                >
                  <span className="entry-mode">drw</span>
                  <span className="entry-name">{folder.name}</span>
                  <span className="entry-meta">{folder.meta}</span>
                  <span className="entry-arrow" aria-hidden="true">
                    →
                  </span>
                </Link>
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
