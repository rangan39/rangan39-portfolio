"use client";

import { useRef, useState } from "react";
import type { MediaItem } from "../../lib/media/library";
import { copyTextToClipboard } from "../../lib/clipboard";
import { apiRequest } from "./api";
import { altFromFileName, uploadImage } from "./image-upload";

type Notice = { kind: "idle" | "busy" | "ok" | "error"; text: string };

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const markdownFor = (item: MediaItem) => `![${altFromFileName(item.originalName)}](${item.url})`;

/** Every uploaded image: upload more, copy Markdown to paste into a page, delete unused ones. */
export function MediaLibrary({ initial }: { initial: MediaItem[] }) {
  const [items, setItems] = useState(initial);
  const [notice, setNotice] = useState<Notice>({ kind: "idle", text: "" });
  const input = useRef<HTMLInputElement>(null);
  const busy = notice.kind === "busy";

  async function reload() {
    const result = await apiRequest<{ items: MediaItem[] }>("GET", "/api/admin/media");
    if (result.ok) setItems(result.data.items);
    else setNotice({ kind: "error", text: `Couldn't refresh the list: ${result.message}` });
  }

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    for (const [index, file] of [...files].entries()) {
      setNotice({ kind: "busy", text: `uploading ${index + 1} of ${files.length}…` });
      const result = await uploadImage(file);
      if (!result.ok) {
        setNotice({ kind: "error", text: `${file.name}: ${result.message}` });
        await reload();
        return;
      }
    }
    if (input.current) input.current.value = "";
    await reload();
    setNotice({ kind: "ok", text: `Uploaded ${files.length} image${files.length === 1 ? "" : "s"}.` });
  }

  async function copy(item: MediaItem) {
    const copied = await copyTextToClipboard(markdownFor(item));
    setNotice(
      copied
        ? { kind: "ok", text: "Markdown copied. Paste it into a post or page body." }
        : { kind: "error", text: `Couldn't copy. Use this: ${markdownFor(item)}` },
    );
  }

  async function remove(item: MediaItem) {
    if (!window.confirm(`Delete ${item.originalName}? This can't be undone.`)) return;
    setNotice({ kind: "busy", text: "deleting…" });
    const result = await apiRequest("DELETE", `/api/admin/media/${item.key}`);
    if (!result.ok) {
      setNotice({ kind: "error", text: result.message });
      return;
    }
    await reload();
    setNotice({ kind: "ok", text: "Deleted." });
  }

  return (
    <div className="document-body admin-listing">
      <div className="admin-media-toolbar">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          hidden
          onChange={(event) => void upload(event.target.files)}
        />
        <button
          type="button"
          className="admin-button admin-button--primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          upload images
        </button>
        <span className="admin-field-hint">PNG, JPEG, WebP or GIF, up to 5 MB. Anyone with an image&apos;s link can view it.</span>
      </div>

      <p
        className={`admin-message${notice.kind === "error" ? " admin-message--error" : notice.kind === "ok" ? " admin-message--ok" : ""}`}
        role="status"
        aria-live="polite"
      >
        {notice.text}
      </p>

      {items.length === 0 ? (
        <p className="admin-empty">No images yet.</p>
      ) : (
        <ul className="admin-media-grid">
          {items.map((item) => (
            <li key={item.key}>
              {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails of arbitrary uploads */}
              <img src={item.url} alt={item.originalName} loading="lazy" />
              <span className="admin-media-name" title={item.originalName}>
                {item.originalName}
              </span>
              <span className="admin-field-hint">
                {formatSize(item.size)} · {item.uploadedAt.slice(0, 10)}
              </span>
              <span className="admin-media-actions">
                <button type="button" className="admin-button admin-button--small" disabled={busy} onClick={() => void copy(item)}>
                  copy markdown
                </button>
                <button
                  type="button"
                  className="admin-button admin-button--small admin-button--danger"
                  disabled={busy}
                  onClick={() => void remove(item)}
                >
                  delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
