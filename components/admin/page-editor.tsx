"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { siteLimits, type PageInput } from "../../lib/content/site-validation";
import { ProseDocument } from "../documents/prose-document";
import { apiRequest } from "./api";

type Notice = { kind: "idle" | "saving" | "ok" | "error"; text: string };

/** Edits a prose page such as about.txt beside a preview of how it renders. */
export function PageEditor({ pageId, eyebrow, initial }: { pageId: string; eyebrow: string; initial: PageInput }) {
  const [page, setPage] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>({ kind: "idle", text: "" });
  const preview = useDeferredValue(page);
  const dirty = page.ledeMarkdown !== saved.ledeMarkdown || page.bodyMarkdown !== saved.bodyMarkdown;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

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
    setNotice({ kind: "ok", text: "Saved. It's live on the site now." });
  }

  const field = (key: keyof PageInput, label: string, rows: number, hint: string) => (
    <div className={`admin-field${key === "bodyMarkdown" ? " admin-field--body" : ""}`}>
      <label htmlFor={`page-${key}`}>{label}</label>
      <textarea
        id={`page-${key}`}
        rows={rows}
        value={page[key]}
        maxLength={key === "ledeMarkdown" ? siteLimits.lede : siteLimits.body}
        onChange={(event) => {
          setPage((current) => ({ ...current, [key]: event.target.value }));
          setErrors((current) => ({ ...current, [key]: "" }));
        }}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={`page-${key}-hint${errors[key] ? ` page-${key}-error` : ""}`}
      />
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
        {field("ledeMarkdown", "opening line · markdown", 4, "One paragraph, shown large. Links open in a new tab.")}
        {field("bodyMarkdown", "body · markdown", 14, "Paragraphs separated by a blank line.")}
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
          {notice.text || (dirty ? "Unsaved changes." : "This page has no drafts: saving publishes it.")}
        </p>
      </form>

      <section className="post-editor-preview" aria-label="Preview">
        <p className="admin-preview-label">preview · as visitors will see it</p>
        {preview.ledeMarkdown.trim() || preview.bodyMarkdown.trim() ? (
          <ProseDocument eyebrow={eyebrow} page={preview} />
        ) : (
          <p className="admin-empty">The page will appear here as you write.</p>
        )}
      </section>
    </div>
  );
}
