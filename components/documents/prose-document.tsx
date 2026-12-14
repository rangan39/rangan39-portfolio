import type { Root } from "hast";
import ReactMarkdown, { type Components } from "react-markdown";
import type { ProsePage } from "../../lib/content/types";

// Server component: the Markdown is rendered before it reaches the browser,
// so visitors never download the parser for these pages.

const paragraphless: Components = {
  p: ({ children }) => <>{children}</>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
};

const linksInNewTab: Components = { a: paragraphless.a };

// Markdown leaves newline text nodes between paragraphs; drop them so the
// markup matches hand-written JSX.
function dropBlockWhitespace() {
  return (tree: Root) => {
    tree.children = tree.children.filter(
      (node) => !(node.type === "text" && node.value.trim() === ""),
    );
  };
}

export function ProseDocument({
  eyebrow,
  page,
}: {
  eyebrow: string;
  page: ProsePage;
}) {
  return (
    <>
      <p className="document-eyebrow">{eyebrow}</p>
      <p className="document-lede">
        <ReactMarkdown components={paragraphless}>{page.ledeMarkdown}</ReactMarkdown>
      </p>
      <div className="document-copy">
        <ReactMarkdown
          components={linksInNewTab}
          rehypePlugins={[dropBlockWhitespace]}
        >
          {page.bodyMarkdown}
        </ReactMarkdown>
      </div>
    </>
  );
}
