"use client";

import { useRouter } from "next/navigation";
import { useState, type Dispatch, type SetStateAction } from "react";
import type { AdminEntry, AdminFolder, AdminListing } from "../../lib/content/site-admin-repository";
import { siteLimits, type EntryInput, type FolderInput, type Status } from "../../lib/content/site-validation";
import { slugify } from "../../lib/content/journal-validation";
import { apiRequest } from "./api";

type Notice = { kind: "idle" | "busy" | "ok" | "error"; text: string };

/** Which inline form is open: one at a time keeps the page calm. */
type Editing =
  | { kind: "entry"; id: string }
  | { kind: "new-entry"; folderId: string | null }
  | { kind: "new-page"; folderId: string | null }
  | { kind: "folder"; id: string }
  | { kind: "new-folder" }
  | null;

const viewLabels: Record<string, string> = {
  about: "about view",
  email: "email view",
  journal: "journal index",
  quantumRng: "QRNG app",
};

function entryIdFrom(name: string) {
  const base = slugify(name.replace(/\.[a-z0-9]+$/i, "")) || "link";
  return /^[a-z]/.test(base) ? base.slice(0, 64) : `link-${base}`.slice(0, 64);
}

function Badge({ status }: { status: Status }) {
  return (
    <span className={`status-badge status-badge--${status}`}>{status === "published" ? "live" : "draft"}</span>
  );
}

type Ctx = {
  listing: AdminListing;
  busy: boolean;
  editing: Editing;
  setEditing: (editing: Editing) => void;
  errors: Record<string, string>;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  run: (label: string, done: string, call: () => ReturnType<typeof apiRequest>) => Promise<boolean>;
  move: (scope: string, ids: string[], index: number, direction: -1 | 1) => Promise<void>;
};

function MoveButtons({ ctx, scope, ids, index, label }: { ctx: Ctx; scope: string; ids: string[]; index: number; label: string }) {
  const { busy, move } = ctx;
  return (
    <span className="admin-move">
      <button
        type="button"
        className="admin-button admin-button--small"
        disabled={busy || index === 0}
        onClick={() => void move(scope, ids, index, -1)}
        aria-label={`Move ${label} up`}
      >
        ↑
      </button>
      <button
        type="button"
        className="admin-button admin-button--small"
        disabled={busy || index === ids.length - 1}
        onClick={() => void move(scope, ids, index, 1)}
        aria-label={`Move ${label} down`}
      >
        ↓
      </button>
    </span>
  );
}

function EntryForm({
  ctx,
  entry,
  folderId,
  newKind = "link",
}: {
  ctx: Ctx;
  entry?: AdminEntry;
  folderId: string | null;
  /** What a new entry is: a link out, or a Markdown page on the site. */
  newKind?: "link" | "page";
}) {
  const { busy, errors, setErrors, listing, run, setEditing } = ctx;
  const router = useRouter();
  const kind = entry?.kind ?? newKind;
  const isLink = kind === "link";
  const [form, setForm] = useState<EntryInput>(
    entry ?? {
      id: "",
      name: "",
      path: `~/r39/${folderId ? `${folderId}/` : ""}`,
      mode: "-rw",
      meta: isLink ? "link" : "page",
      status: "draft",
      folderId,
      href: isLink ? "https://" : null,
    },
  );
  const [title, setTitle] = useState("");
  const [idTouched, setIdTouched] = useState(Boolean(entry));
  const [pathTouched, setPathTouched] = useState(Boolean(entry));
  const set = (key: keyof EntryInput, value: string | null) => {
    setForm((current) => {
      const next = { ...current, [key]: value } as EntryInput;
      if (key === "name" && !idTouched) next.id = entryIdFrom(String(value));
      // A new entry's path follows its folder and name until edited by hand.
      if ((key === "name" || key === "folderId") && !pathTouched) {
        next.path = `~/r39/${next.folderId ? `${next.folderId}/` : ""}${next.name}`;
      }
      return next;
    });
    setErrors((current) => ({ ...current, [key]: "" }));
  };
  const prefix = `entry-${entry?.id ?? "new"}`;

  const input = (key: "id" | "name" | "path" | "mode" | "meta" | "href", label: string, max: number, hint?: string) => (
    <div className="admin-field">
      <label htmlFor={`${prefix}-${key}`}>{label}</label>
      <input
        id={`${prefix}-${key}`}
        value={form[key] ?? ""}
        maxLength={max}
        readOnly={key === "id" && Boolean(entry)}
        spellCheck={false}
        onChange={(event) => {
          if (key === "id") setIdTouched(true);
          if (key === "path") setPathTouched(true);
          set(key, event.target.value);
        }}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `${prefix}-${key}-error` : hint ? `${prefix}-${key}-hint` : undefined}
      />
      {hint ? (
        <span className="admin-field-hint" id={`${prefix}-${key}-hint`}>
          {hint}
        </span>
      ) : null}
      {errors[key] ? (
        <span className="admin-field-error" id={`${prefix}-${key}-error`}>
          {errors[key]}
        </span>
      ) : null}
    </div>
  );

  async function submit() {
    if (!entry && kind === "page") {
      const created = await run("adding", "Page added. Opening the editor…", () =>
        apiRequest("POST", "/api/admin/listing/pages", { ...form, title }),
      );
      // A new page is empty: go straight to writing it.
      if (created) router.push(`/admin/pages/${encodeURIComponent(form.id)}`);
      return;
    }
    const ok = entry
      ? await run("saving", "Saved.", () => apiRequest("PUT", `/api/admin/listing/entries/${entry.id}`, form))
      : await run("adding", "Link added.", () => apiRequest("POST", "/api/admin/listing/entries", form));
    if (ok) setEditing(null);
  }

  async function remove() {
    const what = kind === "page" ? "page and everything written in it" : "link";
    if (!entry || !window.confirm(`Delete the draft ${what} "${entry.name}"? This can't be undone.`)) return;
    if (await run("deleting", "Deleted.", () => apiRequest("DELETE", `/api/admin/listing/entries/${entry.id}`))) {
      setEditing(null);
    }
  }

  return (
    <form
      className="admin-inline-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="admin-field-row">
        {input("name", "name", siteLimits.entryName)}
        {input("meta", "data column", siteLimits.meta, "e.g. link, MIT. {posts} = post count")}
      </div>
      {isLink ? (
        input("href", "opens", siteLimits.href, "A full web address, opened in a new tab.")
      ) : kind === "page" && !entry ? (
        <div className="admin-field">
          <label htmlFor={`${prefix}-title`}>page title</label>
          <input
            id={`${prefix}-title`}
            value={title}
            maxLength={siteLimits.title}
            onChange={(event) => {
              setTitle(event.target.value);
              setErrors((current) => ({ ...current, title: "" }));
            }}
            aria-invalid={Boolean(errors.title)}
          />
          <span className="admin-field-hint">The heading on the page. You write the page itself next.</span>
          {errors.title ? <span className="admin-field-error">{errors.title}</span> : null}
        </div>
      ) : kind === "page" && entry?.pageId ? (
        <p className="admin-field-hint">
          Opens a Markdown page.{" "}
          <a className="admin-link" href={`/admin/pages/${encodeURIComponent(entry.pageId)}`}>
            edit its content →
          </a>
        </p>
      ) : (
        <p className="admin-field-hint">Opens the built-in {viewLabels[entry?.view ?? ""] ?? "view"}.</p>
      )}
      <div className="admin-field-row admin-field-row--thirds">
        {input("path", "path", siteLimits.path)}
        {input("mode", "mode", 10)}
        {input("id", "id", 64, entry ? "Fixed once created." : undefined)}
      </div>
      <div className="admin-field-row admin-field-row--thirds">
        <div className="admin-field">
          <label htmlFor={`${prefix}-folder`}>folder</label>
          <select
            id={`${prefix}-folder`}
            value={form.folderId ?? ""}
            onChange={(event) => set("folderId", event.target.value || null)}
          >
            <option value="">root</option>
            {listing.folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
          {errors.folderId ? <span className="admin-field-error">{errors.folderId}</span> : null}
        </div>
        <div className="admin-field">
          <label htmlFor={`${prefix}-status`}>status</label>
          <select id={`${prefix}-status`} value={form.status} onChange={(event) => set("status", event.target.value)}>
            <option value="draft">draft · hidden</option>
            <option value="published">published · live</option>
          </select>
        </div>
      </div>
      <div className="admin-actions">
        <button type="submit" className="admin-button admin-button--primary" disabled={busy}>
          {entry ? "save" : isLink ? "add link" : "add page"}
        </button>
        <button type="button" className="admin-button" disabled={busy} onClick={() => setEditing(null)}>
          cancel
        </button>
        {entry && entry.kind !== "view" && entry.status === "draft" ? (
          <button type="button" className="admin-button admin-button--danger" disabled={busy} onClick={() => void remove()}>
            delete
          </button>
        ) : null}
      </div>
    </form>
  );
}

function FolderForm({ ctx, folder }: { ctx: Ctx; folder?: AdminFolder }) {
  const { busy, errors, setErrors, run, setEditing } = ctx;
  const [form, setForm] = useState<FolderInput>(folder ?? { id: "", name: "", meta: null, status: "draft" });
  const set = (key: keyof FolderInput, value: string | null) => {
    setForm((current) => {
      const next = { ...current, [key]: value } as FolderInput;
      if (key === "name" && !folder) next.id = slugify(String(value ?? ""));
      return next;
    });
    setErrors((current) => ({ ...current, [key]: "" }));
  };
  const prefix = `folder-${folder?.id ?? "new"}`;

  async function submit() {
    const ok = folder
      ? await run("saving", "Saved.", () => apiRequest("PUT", `/api/admin/listing/folders/${folder.id}`, form))
      : await run("adding", "Folder added.", () => apiRequest("POST", "/api/admin/listing/folders", form));
    if (ok) setEditing(null);
  }

  async function remove() {
    if (!folder || !window.confirm(`Delete the empty draft folder "${folder.name}"?`)) return;
    if (await run("deleting", "Deleted.", () => apiRequest("DELETE", `/api/admin/listing/folders/${folder.id}`))) {
      setEditing(null);
    }
  }

  return (
    <form
      className="admin-inline-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="admin-field-row admin-field-row--thirds">
        {(["name", "meta", "id"] as const).map((key) => (
          <div className="admin-field" key={key}>
            <label htmlFor={`${prefix}-${key}`}>{key === "meta" ? "data column" : key}</label>
            <input
              id={`${prefix}-${key}`}
              value={form[key] ?? ""}
              readOnly={key === "id" && Boolean(folder)}
              placeholder={key === "name" ? "notes/" : key === "meta" ? "blank = item count" : undefined}
              spellCheck={false}
              onChange={(event) => set(key, event.target.value)}
              aria-invalid={Boolean(errors[key])}
            />
            {errors[key] ? <span className="admin-field-error">{errors[key]}</span> : null}
          </div>
        ))}
      </div>
      <div className="admin-field admin-field--narrow">
        <label htmlFor={`${prefix}-status`}>status</label>
        <select id={`${prefix}-status`} value={form.status} onChange={(event) => set("status", event.target.value)}>
          <option value="draft">draft · hidden, with everything in it</option>
          <option value="published">published · live</option>
        </select>
      </div>
      <div className="admin-actions">
        <button type="submit" className="admin-button admin-button--primary" disabled={busy}>
          {folder ? "save" : "add folder"}
        </button>
        <button type="button" className="admin-button" disabled={busy} onClick={() => setEditing(null)}>
          cancel
        </button>
        {folder && folder.status === "draft" && folder.entryCount === 0 ? (
          <button type="button" className="admin-button admin-button--danger" disabled={busy} onClick={() => void remove()}>
            delete
          </button>
        ) : null}
      </div>
    </form>
  );
}

function EntryRows({ ctx, folderId }: { ctx: Ctx; folderId: string | null }) {
  const { busy, editing, setEditing, listing } = ctx;
  const entriesIn = (id: string | null) => listing.entries.filter((entry) => entry.folderId === id);
  const entries = entriesIn(folderId);
  const ids = entries.map((entry) => entry.id);
  const scope = folderId ?? "root";
  return (
    <>
      <ol className="admin-rows">
        {entries.map((entry, index) => (
          <li key={entry.id}>
            <div className="admin-row">
              <Badge status={entry.status} />
              <span className="admin-row-name">{entry.name}</span>
              <span className="admin-row-meta">
                {entry.kind === "link" ? "link" : entry.kind === "page" ? "page" : viewLabels[entry.view ?? ""] ?? "view"}
              </span>
              <MoveButtons ctx={ctx} scope={scope} ids={ids} index={index} label={entry.name} />
              <button
                type="button"
                className="admin-button admin-button--small"
                disabled={busy}
                aria-expanded={editing?.kind === "entry" && editing.id === entry.id}
                onClick={() =>
                  setEditing(editing?.kind === "entry" && editing.id === entry.id ? null : { kind: "entry", id: entry.id })
                }
              >
                edit
              </button>
            </div>
            {editing?.kind === "entry" && editing.id === entry.id ? <EntryForm ctx={ctx} entry={entry} folderId={folderId} /> : null}
          </li>
        ))}
        {entries.length === 0 ? <li className="admin-empty">Empty.</li> : null}
      </ol>
      {editing?.kind === "new-entry" && editing.folderId === folderId ? (
        <EntryForm ctx={ctx} folderId={folderId} />
      ) : editing?.kind === "new-page" && editing.folderId === folderId ? (
        <EntryForm ctx={ctx} folderId={folderId} newKind="page" />
      ) : (
        <span className="admin-actions">
          <button
            type="button"
            className="admin-button admin-button--small admin-add"
            disabled={busy}
            onClick={() => setEditing({ kind: "new-entry", folderId })}
          >
            + add link
          </button>
          <button
            type="button"
            className="admin-button admin-button--small admin-add"
            disabled={busy}
            onClick={() => setEditing({ kind: "new-page", folderId })}
          >
            + add page
          </button>
        </span>
      )}
    </>
  );
}

export function ListingEditor({ initial }: { initial: AdminListing }) {
  const [listing, setListing] = useState(initial);
  const [editing, setEditing] = useState<Editing>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>({ kind: "idle", text: "" });
  const busy = notice.kind === "busy";

  async function reload() {
    const result = await apiRequest<AdminListing>("GET", "/api/admin/listing");
    if (result.ok) setListing(result.data);
    else setNotice({ kind: "error", text: `Saved, but couldn't reload the listing: ${result.message}` });
  }

  async function run(label: string, done: string, call: () => ReturnType<typeof apiRequest>) {
    setNotice({ kind: "busy", text: `${label}…` });
    setErrors({});
    const result = await call();
    if (!result.ok) {
      setErrors(result.errors ?? {});
      setNotice({ kind: "error", text: result.message });
      return false;
    }
    await reload();
    setNotice((current) => (current.kind === "error" ? current : { kind: "ok", text: done }));
    return true;
  }

  async function move(scope: string, ids: string[], index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    const next = [...ids];
    [next[index], next[target]] = [next[target], next[index]];
    await run("reordering", "Order saved. It's live on the site.", () =>
      apiRequest("PUT", "/api/admin/listing/order", { scope, ids: next }),
    );
  }

  const message = (
    <p
      className={`admin-message${notice.kind === "error" ? " admin-message--error" : notice.kind === "ok" ? " admin-message--ok" : ""}`}
      role="status"
      aria-live="polite"
    >
      {notice.text || "Changes go live as soon as they're saved. Drafts stay hidden from visitors."}
    </p>
  );

  const folderIds = listing.folders.map((folder) => folder.id);
  const ctx: Ctx = { listing, busy, editing, setEditing, errors, setErrors, run, move };

  return (
    <div className="document-body admin-listing">
      {message}

      <section className="admin-section" aria-labelledby="listing-root">
        <h3 id="listing-root">~/r39 · root</h3>
        <EntryRows ctx={ctx} folderId={null} />
      </section>

      {listing.folders.map((folder, index) => (
        <section className="admin-section" key={folder.id} aria-labelledby={`listing-${folder.id}`}>
          <div className="admin-row admin-row--folder">
            <Badge status={folder.status} />
            <h3 className="admin-row-name" id={`listing-${folder.id}`}>
              {folder.name}
            </h3>
            <span className="admin-row-meta">{folder.meta ?? `${folder.entryCount} items`}</span>
            <MoveButtons ctx={ctx} scope="folders" ids={folderIds} index={index} label={folder.name} />
            <button
              type="button"
              className="admin-button admin-button--small"
              disabled={busy}
              aria-expanded={editing?.kind === "folder" && editing.id === folder.id}
              onClick={() =>
                setEditing(editing?.kind === "folder" && editing.id === folder.id ? null : { kind: "folder", id: folder.id })
              }
            >
              edit
            </button>
          </div>
          {editing?.kind === "folder" && editing.id === folder.id ? <FolderForm ctx={ctx} folder={folder} /> : null}
          <EntryRows ctx={ctx} folderId={folder.id} />
        </section>
      ))}

      <section className="admin-section">
        {editing?.kind === "new-folder" ? (
          <FolderForm ctx={ctx} />
        ) : (
          <button
            type="button"
            className="admin-button admin-add"
            disabled={busy}
            onClick={() => setEditing({ kind: "new-folder" })}
          >
            + new folder
          </button>
        )}
      </section>
    </div>
  );
}
