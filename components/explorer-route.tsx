import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import {
  getPage,
  getPublishedPostBody,
  getPublishedProjectPage,
  getPublishedSite,
} from "../lib/content/repository";
import { findOpenableEntry, resolveLocation } from "../lib/content/routes";
import { ProseDocument } from "./documents/prose-document";
import { PortfolioExplorer } from "./portfolio-explorer";

// generateMetadata and the page both need the site; load it once a request.
const loadSite = cache(() => getPublishedSite(env.DB));

/**
 * Server half of every public path: works out what the path opens, loads that
 * content from D1, and renders the explorer already showing it, so the HTML
 * carries the page's text. Anything unpublished or unknown is a 404.
 */
export async function ExplorerRoute({ segments }: { segments: string[] }) {
  const site = await loadSite();
  const location = resolveLocation(site, segments);
  if (!location) notFound();

  const entry =
    location.kind === "entry" ? findOpenableEntry(site, location.entryId) : undefined;
  const target = entry?.target;

  const aboutPage =
    target?.kind === "view" && target.view === "about" ? await getPage(env.DB, "about") : null;
  const projectPage =
    target?.kind === "page" ? await getPublishedProjectPage(env.DB, target.pageId) : null;
  if (target?.kind === "page" && !projectPage) notFound();

  const journalSlug = location.kind === "entry" ? location.journalSlug : null;
  const journalMarkdown = journalSlug ? await getPublishedPostBody(env.DB, journalSlug) : null;
  if (journalSlug && journalMarkdown === null) notFound();

  return (
    <PortfolioExplorer
      site={site}
      location={location}
      about={aboutPage ? <ProseDocument eyebrow="about.txt" page={aboutPage} /> : null}
      projectPage={projectPage}
      journalMarkdown={journalMarkdown}
    />
  );
}

/** Tab title and description for a path; unknown paths keep the site defaults. */
export async function explorerMetadata(segments: string[]): Promise<Metadata> {
  const site = await loadSite();
  const location = resolveLocation(site, segments);
  if (!location || location.kind === "index") return {};

  if (location.kind === "folder") {
    const folder = site.folders.find((candidate) => candidate.id === location.folderId);
    return folder ? { title: folder.name } : {};
  }

  const post = location.journalSlug
    ? site.journalEntries.find((candidate) => candidate.slug === location.journalSlug)
    : undefined;
  if (post) {
    return {
      title: post.title,
      description: post.summary,
      openGraph: { title: post.title, description: post.summary, type: "article" },
    };
  }

  const entry = findOpenableEntry(site, location.entryId);
  return entry ? { title: entry.name } : {};
}
