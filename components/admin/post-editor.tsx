"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useState } from "react";
import {
  postLimits,
  slugify,
  type FieldErrors,
  type PostInput,
  type PostStatus,
} from "../../lib/content/journal-validation";
import { JournalMarkdown } from "../documents/journal-markdown";

type Mode = "create" | "edit";

type Notice =
  | { kind: "idle" }
  | { kind: "saving"; label: string }
  | { kind: "ok"; text: string }
  | { kind: "error"; text: string };

type Fields = Omit<PostInput, "status">;

const fieldKeys = ["slug", "title", "date", "summary", "bodyMarkdown"] as const;

function sameFields(first: Fields, second: Fields) {
  return fieldKeys.every((key) => first[key] === second[key]);
}

async function readError(response: Response) {
  try {
    const body = (await response.json()) as { error?: string; errors?: FieldErrors };
    return { message: body.error, errors: body.errors };
  } catch {
    // Not JSON (e.g. Access's own error page); fall back to the status line.
    return { message: `${response.status} ${response.statusText}`.trim(), errors: undefined };
  }
}

export function PostEditor({
  mode,
  initial,
}: {
  mode: Mode;
  initial: PostInput;
}) {
  const router = useRouter();
  const [fields, setFields] = useState<Fields>(() => ({
    slug: initial.slug,
    title: initial.title,
    date: initial.date,
    summary: initial.summary,
    bodyMarkdown: initial.bodyMarkdown,
  }));
  const [saved, setSaved] = useState<Fields>(fields);
  const [status, setStatus] = useState<PostStatus>(initial.status);
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>({ kind: "idle" });

  const preview = useDeferredValue(fields);
  const dirty = mode === "create" || !sameFields(fields, saved);
  const busy = notice.kind === "saving";

  function update<Key extends keyof Fields>(key: Key, value: Fields[Key]) {
    setFields((current) => {
      const next = { ...current, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  const save = useCallback(
    async (nextStatus: PostStatus, label: string) => {
      setNotice({ kind: "saving", label });
      setErrors({});
      const url =
        mode === "create"
          ? "/api/admin/journal"
          : `/api/admin/journal/${encodeURIComponent(initial.slug)}`;

      let response: Response;
      try {
        response = await fetch(url, {
          method: mode === "create" ? "POST" : "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...fields, status: nextStatus }),
        });
      } catch (error) {
        setNotice({ kind: "error", text: `Couldn't reach the server: ${(error as Error).message}. Your text is still here; try again.` });
        return;
      }

      if (!response.ok) {
        const { message, errors: fieldErrors } = await readError(response);
        if (fieldErrors) setErrors(fieldErrors);
        setNotice({
          kind: "error",
          text: fieldErrors ? "Fix the highlighted fields, then save again." : message ?? "Saving failed.",
        });
        return;
      }

      if (mode === "create") {
        router.replace(`/admin/journal/${encodeURIComponent(fields.slug)}`);
        return;
      }

      setSaved(fields);
      setStatus(nextStatus);
      const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setNotice({
        kind: "ok",
        text: nextStatus === "published" ? `Published · ${time}` : `Saved as draft · ${time}`,
      });
    },
    [fields, initial.slug, mode, router],
  );

  async function deleteDraft() {
    if (!window.confirm(`Delete the draft "${fields.title || initial.slug}"? This can't be undone.`)) return;
    setNotice({ kind: "saving", label: "deleting" });
    try {
      const response = await fetch(`/api/admin/journal/${encodeURIComponent(initial.slug)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const { message } = await readError(response);
        setNotice({ kind: "error", text: message ?? "Deleting failed." });
        return;
      }
    } catch (error) {
      setNotice({ kind: "error", text: `Couldn't reach the server: ${(error as Error).message}.` });
      return;
    }
    router.replace("/admin/journal");
  }

  // Warn before closing or reloading the tab with unsaved text.
  const hasUnsavedText = !sameFields(fields, saved);
  useEffect(() => {
    if (!hasUnsavedText) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedText]);

  // Cmd/Ctrl+S saves without changing the status.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!busy) void save(status, "saving");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, save, status]);

  const fieldError = (key: keyof FieldErrors) =>
    errors[key] ? (
      <span className="admin-field-error" id={`${key}-error`}>
        {errors[key]}
      </span>
    ) : null;

  const describedBy = (key: keyof FieldErrors, hint?: string) =>
    [errors[key] ? `${key}-error` : null, hint].filter(Boolean).join(" ") || undefined;

  return (
    <div className="post-editor">
      <form
        className="post-editor-form"
        onSubmit={(event) => {
          event.preventDefault();
          void save(status, "saving");
        }}
        noValidate
      >
        <div className="admin-field">
          <label htmlFor="post-title">title</label>
          <input
            id="post-title"
            value={fields.title}
            maxLength={postLimits.title}
            onChange={(event) => update("title", event.target.value)}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={describedBy("title")}
            autoFocus={mode === "create"}
          />
          {fieldError("title")}
        </div>

        <div className="admin-field-row">
          <div className="admin-field">
            <label htmlFor="post-slug">slug</label>
            <input
              id="post-slug"
              value={fields.slug}
              maxLength={postLimits.slug}
              readOnly={mode === "edit"}
              onChange={(event) => {
                setSlugTouched(true);
                update("slug", event.target.value);
              }}
              aria-invalid={Boolean(errors.slug)}
              aria-describedby={describedBy("slug", "slug-hint")}
              spellCheck={false}
            />
            <span className="admin-field-hint" id="slug-hint">
              {mode === "edit"
                ? `/#journal/${fields.slug} · fixed once created`
                : `/#journal/${fields.slug || "…"}`}
            </span>
            {fieldError("slug")}
          </div>
          <div className="admin-field">
            <label htmlFor="post-date">date</label>
            <input
              id="post-date"
              type="date"
              value={fields.date}
              onChange={(event) => update("date", event.target.value)}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={describedBy("date")}
            />
            {fieldError("date")}
          </div>
        </div>

        <div className="admin-field">
          <label htmlFor="post-summary">summary</label>
          <textarea
            id="post-summary"
            rows={3}
            value={fields.summary}
            maxLength={postLimits.summary}
            onChange={(event) => update("summary", event.target.value)}
            aria-invalid={Boolean(errors.summary)}
            aria-describedby={describedBy("summary", "summary-hint")}
          />
          <span className="admin-field-hint" id="summary-hint">
            Shown in the journal index and under the post title. {fields.summary.length}/{postLimits.summary}
          </span>
          {fieldError("summary")}
        </div>

        <div className="admin-field admin-field--body">
          <label htmlFor="post-body">body · markdown</label>
          <textarea
            id="post-body"
            value={fields.bodyMarkdown}
            onChange={(event) => update("bodyMarkdown", event.target.value)}
            aria-invalid={Boolean(errors.bodyMarkdown)}
            aria-describedby={describedBy("bodyMarkdown", "body-hint")}
            spellCheck
          />
          <span className="admin-field-hint" id="body-hint">
            Start with a <code># Heading</code>: the summary appears under it. GitHub Flavored Markdown; HTML is not rendered.
          </span>
          {fieldError("bodyMarkdown")}
        </div>

        {errors.status ? <p className="admin-message admin-message--error">{errors.status}</p> : null}

        <div className="admin-actions">
          {status === "draft" || mode === "create" ? (
            <>
              <button
                type="button"
                className="admin-button"
                disabled={busy}
                onClick={() => void save("draft", "saving draft")}
              >
                save draft
              </button>
              <button
                type="button"
                className="admin-button admin-button--primary"
                disabled={busy}
                onClick={() => void save("published", "publishing")}
              >
                publish
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="admin-button admin-button--primary"
                disabled={busy || !dirty}
                onClick={() => void save("published", "saving")}
              >
                save
              </button>
              <button
                type="button"
                className="admin-button"
                disabled={busy}
                onClick={() => void save("draft", "unpublishing")}
              >
                unpublish
              </button>
            </>
          )}
          {mode === "edit" && status === "draft" ? (
            <button
              type="button"
              className="admin-button admin-button--danger"
              disabled={busy}
              onClick={() => void deleteDraft()}
            >
              delete draft
            </button>
          ) : null}
        </div>

        <p
          className={`admin-message${notice.kind === "error" ? " admin-message--error" : notice.kind === "ok" ? " admin-message--ok" : ""}`}
          role="status"
          aria-live="polite"
        >
          {notice.kind === "saving"
            ? `${notice.label}…`
            : notice.kind === "ok" || notice.kind === "error"
              ? notice.text
              : mode === "edit"
                ? dirty
                  ? "Unsaved changes · ⌘S to save"
                  : status === "published"
                    ? "Live on the site."
                    : "Draft: only visible here."
                : "New post: nothing is saved until you save a draft or publish."}
        </p>

        {mode === "edit" && status === "published" ? (
          <Link className="admin-link" href={`/#journal/${encodeURIComponent(initial.slug)}`}>
            view on site ↗
          </Link>
        ) : null}
      </form>

      <section className="post-editor-preview" aria-label="Preview">
        <p className="admin-preview-label">preview · as visitors will see it</p>
        <p className="document-eyebrow">
          journal / <time dateTime={preview.date}>{preview.date || "yyyy-mm-dd"}</time>
        </p>
        <div className="journal-markdown">
          {preview.bodyMarkdown.trim() ? (
            <JournalMarkdown markdown={preview.bodyMarkdown} summary={preview.summary} />
          ) : (
            <p className="admin-empty">The post body will appear here as you write.</p>
          )}
        </div>
      </section>
    </div>
  );
}
