"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * A journal post body as visitors see it. The admin's live preview renders
 * through this same component, so what you preview is what gets published.
 */
export function JournalMarkdown({
  markdown,
  summary,
}: {
  markdown: string;
  summary: string;
}) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => (
          <>
            <h1>{children}</h1>
            <p className="document-lede">{summary}</p>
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
      {markdown}
    </ReactMarkdown>
  );
}
