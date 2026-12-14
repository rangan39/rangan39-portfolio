"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { siteLimits, type PageInput } from "../../lib/content/site-validation";
import { ProjectPageView } from "../documents/project-page-document";
import { ProseDocument } from "../documents/prose-document";
import { apiRequest } from "./api";
import { InsertImageButton, insertAtCursor } from "./image-upload";
import type { PageRevision, PageRevisionSummary } from "../../lib/content/site-admin-repository";

type Notice = { kind: "idle" | "saving" | "ok" | "error"; text: string };
type TextKey = "title" | "ledeMarkdown" | "bodyMarkdown";

const reasonLabels: Record<PageRevisionSummary["reason"], string> = {
  seeded: "imported",
  created: "created",
  saved: "saved",
};

/** Same text on server and client (no locale or timezone), so hydration matches. */
const formatSavedAt = (savedAt: string) => `${savedAt.slice(0, 16).replace("T", " ")} UTC`;

/**
 * Edits a prose page beside a preview of how it renders: about.txt, or a
 * project page (which adds a title and renders like a journal post).
 */
export function PageEditor({
  pageId,
  eyebrow,
  initial,
  initialRevisions = [],
  project = false,
}: {
  pageId: string;
  eyebrow: string;
  initial: PageInput;
  initialRevisions?: PageRevisionSummary[];
  project?: boolean;
}) {
  const [page, setPage] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>({ kind: "idle", text: "" });
  const [revisions, setRevisions] = useState(initialRevisions);
  const [revisionsError, setRevisionsError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<PageRevision | null>(null);
  const deferredPage = useDeferredValue(page);
  const preview: PageInput = viewing ?? deferredPage;
  const dirty =
    (page.title ?? "") !== (saved.title ?? "") ||
    page.ledeMarkdown !== saved.ledeMarkdown ||
    page.bodyMarkdown !== saved.bodyMarkdown;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Cmd/Ctrl+S saves, as in the journal editor. Re-subscribed every render
  // so the handler always sees the current text.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (dirty && notice.kind !== "saving") void save();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function save() {
    setNotice({ kind: "saving", text: "saving…" });
    setErrors({});
    const result = await apiRequest<{ page: PageInput }>("PUT", `/api/admin/pages/${pageId}`, page);
    if (!result.ok) {
      setErrors(result.errors ?? {});
      setNotice({ kind: "error", text: result.message });
      return;
    }
    setPage(result.data.page);
    setSaved(result.data.page);
    void refreshRevisions();
    setNotice({
      kind: "ok",
      text: project
        ? "Saved. Visitors see it once its listing entry is published."
        : "Saved. It's live on the site now.",
    });
  }

  async function refreshRevisions() {
    const result = await apiRequest<{ revisions: PageRevisionSummary[] }>("GET", `/api/admin/pages/${pageId}/revisions`);
    if (result.ok) {
      setRevisions(result.data.revisions);
      setRevisionsError(null);
    } else {
      setRevisionsError(`Couldn't refresh the history: ${result.message} Reload to see the latest saves.`);
    }
  }

  async function viewRevision(id: number) {
    const result = await apiRequest<{ revision: PageRevision }>("GET", `/api/admin/pages/${pageId}/revisions/${id}`);
    if (result.ok) setViewing(result.data.revision);
    else setNotice({ kind: "error", text: `Couldn't open that revision: ${result.message}` });
  }

  function loadRevision(revision: PageRevision) {
    setPage({ title: project ? revision.title : null, ledeMarkdown: revision.ledeMarkdown, bodyMarkdown: revision.bodyMarkdown });
    setErrors({});
    setViewing(null);
    setNotice({
      kind: "ok",
      text: `Loaded the ${formatSavedAt(revision.savedAt)} version into the editor. Nothing changes on the site until you save.`,
    });
  }

  const limits: Record<TextKey, number> = {
    title: siteLimits.title,
    ledeMarkdown: siteLimits.lede,
    bodyMarkdown: project ? siteLimits.projectBody : siteLimits.body,
  };

  const field = (key: TextKey, label: string, rows: number, hint: string) => (
    <div className={`admin-field${key === "bodyMarkdown" ? " admin-field--body" : ""}`}>
      <span className="admin-label-row">
        <label htmlFor={`page-${key}`}>{label}</label>
        {key === "bodyMarkdown" ? (
          <InsertImageButton
            onInsert={(markdown) =>
              setPage((current) => ({
                ...current,
                bodyMarkdown: insertAtCursor(
                  document.getElementById("page-bodyMarkdown") as HTMLTextAreaElement | null,
                  current.bodyMarkdown,
                  markdown,
                ),
              }))
            }
          />
        ) : null}
      </span>
      {key === "title" ? (
        <input
          id="page-title"
          value={page.title ?? ""}
          maxLength={limits.title}
          onChange={(event) => {
            setPage((current) => ({ ...current, title: event.target.value }));
            setErrors((current) => ({ ...current, title: "" }));
          }}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={`page-title-hint${errors.title ? " page-title-error" : ""}`}
        />
      ) : (
        <textarea
          id={`page-${key}`}
          rows={rows}
          value={page[key]}
          maxLength={limits[key]}
          onChange={(event) => {
            setPage((current) => ({ ...current, [key]: event.target.value }));
            setErrors((current) => ({ ...current, [key]: "" }));
          }}
          aria-invalid={Boolean(errors[key])}
          aria-describedby={`page-${key}-hint${errors[key] ? ` page-${key}-error` : ""}`}
        />
      )}
      <span className="admin-field-hint" id={`page-${key}-hint`}>
        {hint}
      </span>
      {errors[key] ? (
        <span className="admin-field-error" id={`page-${key}-error`}>
          {errors[key]}
        </span>
      ) : null}
    </div>
  );

  const hasContent = Boolean(preview.ledeMarkdown.trim() || preview.bodyMarkdown.trim() || preview.title);

  return (
    <div className="post-editor">
      <form
        className="post-editor-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {project ? field("title", "title", 1, "The page heading.") : null}
        {field(
          "ledeMarkdown",
          project ? "opening line · markdown · optional" : "opening line · markdown",
          4,
          "One paragraph, shown large. Links open in a new tab.",
        )}
        {field(
          "bodyMarkdown",
          "body · markdown",
          14,
          project
            ? "GitHub Flavored Markdown: headings, lists, tables, code. HTML is not rendered."
            : "Paragraphs separated by a blank line.",
        )}
        <div className="admin-actions">
          <button type="submit" className="admin-button admin-button--primary" disabled={!dirty || notice.kind === "saving"}>
            save
          </button>
          <button
            type="button"
            className="admin-button"
            disabled={!dirty || notice.kind === "saving"}
            onClick={() => {
              setPage(saved);
              setErrors({});
              setNotice({ kind: "idle", text: "" });
            }}
          >
            discard changes
          </button>
        </div>
        <p
          className={`admin-message${notice.kind === "error" ? " admin-message--error" : notice.kind === "ok" ? " admin-message--ok" : ""}`}
          role="status"
          aria-live="polite"
        >
          {notice.text ||
            (dirty
              ? "Unsaved changes."
              : project
                ? "Publish or hide this page from its entry in the listing."
                : "This page has no drafts: saving publishes it.")}
        </p>

        <details className="admin-history">
          <summary>
            history · {revisions.length} {revisions.length === 1 ? "save" : "saves"}
          </summary>
          {revisionsError ? <p className="admin-message admin-message--error">{revisionsError}</p> : null}
          <ol className="admin-history-list">
            {revisions.map((revision, index) => (
              <li key={revision.id} className={viewing?.id === revision.id ? "is-viewing" : undefined}>
                <span className="admin-history-time">{formatSavedAt(revision.savedAt)}</span>
                <span className="admin-history-reason">
                  {reasonLabels[revision.reason]}
                  {index === 0 ? " · current" : ""}
                </span>
                <span className="admin-history-detail">
                  {revision.savedBy === "seed" ? "from git" : revision.savedBy} ·{" "}
                  {revision.bodyLength.toLocaleString("en-US")} chars
                </span>
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  onClick={() => void viewRevision(revision.id)}
                  aria-label={`Preview the version saved ${formatSavedAt(revision.savedAt)}`}
                >
                  preview
                </button>
              </li>
            ))}
          </ol>
        </details>
      </form>

      <section className="post-editor-preview" aria-label="Preview">
        {viewing ? (
          <div className="admin-revision-banner" role="status">
            <span>
              Viewing the {reasonLabels[viewing.reason]} version from {formatSavedAt(viewing.savedAt)}
              {viewing.savedBy !== "seed" ? ` by ${viewing.savedBy}` : ""}.
            </span>
            <span className="admin-actions">
              <button type="button" className="admin-button admin-button--primary" onClick={() => loadRevision(viewing)}>
                load into editor
              </button>
              <button type="button" className="admin-button" onClick={() => setViewing(null)}>
                back to current
              </button>
            </span>
          </div>
        ) : (
          <p className="admin-preview-label">preview · as visitors will see it</p>
        )}
        {!hasContent ? (
          <p className="admin-empty">The page will appear here as you write.</p>
        ) : project ? (
          <ProjectPageView eyebrow={eyebrow} page={preview} />
        ) : (
          <ProseDocument eyebrow={eyebrow} page={preview} />
        )}
      </section>
    </div>
  );
}
