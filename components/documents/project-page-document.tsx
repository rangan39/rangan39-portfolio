"use client";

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
