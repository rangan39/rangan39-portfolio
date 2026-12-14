"use client";

import { useEffect, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ProsePage } from "../../lib/content/types";

// Links to other sites open in a new tab so readers keep their place. Raw
// HTML in the Markdown is never rendered (react-markdown escapes it).
const links: Components = {
  // Images load as they scroll into view and never overflow the column.
  // eslint-disable-next-line @next/next/no-img-element -- Markdown images have no known size for next/image.
  img: ({ src, alt }) => <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" decoding="async" />,
  a: ({ href, children }) =>
    href?.startsWith("http") ? (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <a href={href}>{children}</a>
    ),
};

const inline: Components = { ...links, p: ({ children }) => <>{children}</> };

/** A project page as visitors see it; the admin preview uses this too. */
export function ProjectPageView({ eyebrow, page }: { eyebrow: string; page: ProsePage }) {
  return (
    <>
      <p className="document-eyebrow">{eyebrow}</p>
      {page.title ? <h2>{page.title}</h2> : null}
      {page.ledeMarkdown.trim() ? (
        <p className="document-lede">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={inline}>
            {page.ledeMarkdown}
          </ReactMarkdown>
        </p>
      ) : null}
      <div className="journal-markdown">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={links}>
          {page.bodyMarkdown}
        </ReactMarkdown>
      </div>
    </>
  );
}

type LoadState =
  | { pageId: string; status: "loading" }
  | { pageId: string; status: "loaded"; page: ProsePage }
  | { pageId: string; status: "error" };

/** Loads a published project page by id and shows it. */
export function ProjectPageDocument({ pageId, eyebrow }: { pageId: string; eyebrow: string }) {
  const [state, setState] = useState<LoadState>({ pageId, status: "loading" });
  const current: LoadState = state.pageId === pageId ? state : { pageId, status: "loading" };

  useEffect(() => {
    let active = true;
    fetch(`/api/pages/${encodeURIComponent(pageId)}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Page request failed: ${response.status}`);
        return response.json() as Promise<ProsePage>;
      })
      .then((page) => {
        if (active) setState({ pageId, status: "loaded", page });
      })
      .catch((error: unknown) => {
        console.error(`Unable to load page "${pageId}".`, error);
        if (active) setState({ pageId, status: "error" });
      });
    return () => {
      active = false;
    };
  }, [pageId]);

  if (current.status === "loading") {
    return (
      <>
        <p className="document-eyebrow">{eyebrow}</p>
        <p className="document-lede">Loading…</p>
      </>
    );
  }
  if (current.status === "error") {
    return (
      <>
        <p className="document-eyebrow">{eyebrow}</p>
        <p role="alert" className="document-lede">
          Could not load this page. Reload to try again.
        </p>
      </>
    );
  }
  return <ProjectPageView eyebrow={eyebrow} page={current.page} />;
}
