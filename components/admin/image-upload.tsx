"use client";

import { useRef, useState } from "react";
import type { ApiResult } from "./api";

export type UploadedImage = { key: string; url: string; contentType: string; size: number };

const acceptedTypes = "image/png,image/jpeg,image/webp,image/gif";

/** Sends one file to the admin media API as the raw request body. */
export async function uploadImage(file: File): Promise<ApiResult<UploadedImage>> {
  let response: Response;
  try {
    response = await fetch("/api/admin/media", {
      method: "POST",
      headers: {
        "content-type": file.type || "application/octet-stream",
        "x-file-name": encodeURIComponent(file.name),
      },
      body: file,
    });
  } catch (error) {
    return { ok: false, status: 0, message: `Couldn't reach the server: ${(error as Error).message}.` };
  }
  let body: { error?: string } & Partial<UploadedImage>;
  try {
    body = await response.json();
  } catch {
    return {
      ok: false,
      status: response.status,
      message:
        response.status === 401 || response.status === 403
          ? "Your admin session has ended. Reload the page to sign in again."
          : `Unexpected response (${response.status}).`,
    };
  }
  return response.ok
    ? { ok: true, data: body as UploadedImage }
    : { ok: false, status: response.status, message: body.error ?? `Upload failed (${response.status}).` };
}

/** Alt text from a file name: "my-photo_1.png" → "my photo 1". Editable afterwards. */
export function altFromFileName(name: string) {
  return name.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " ").replace(/[[\]]/g, "").trim() || "image";
}

/** Puts `text` at the textarea's cursor (or the end) and returns the new value. */
export function insertAtCursor(textarea: HTMLTextAreaElement | null, value: string, text: string) {
  const start = textarea?.selectionStart ?? value.length;
  const end = textarea?.selectionEnd ?? value.length;
  const before = value.slice(0, start);
  const needsBreak = before.length > 0 && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
  return `${before}${needsBreak}${text}\n\n${value.slice(end).replace(/^\n+/, "")}`;
}

/**
 * "insert image": pick one or more images, upload them, and hand back the
 * Markdown to insert. Errors are shown next to the button.
 */
export function InsertImageButton({ onInsert }: { onInsert: (markdown: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "error"; text: string }>({ kind: "idle", text: "" });

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const inserted: string[] = [];
    for (const [index, file] of [...files].entries()) {
      setStatus({ kind: "busy", text: `uploading ${index + 1} of ${files.length}…` });
      const result = await uploadImage(file);
      if (!result.ok) {
        setStatus({ kind: "error", text: `${file.name}: ${result.message}` });
        if (inserted.length) onInsert(inserted.join("\n\n"));
        return;
      }
      inserted.push(`![${altFromFileName(file.name)}](${result.data.url})`);
    }
    onInsert(inserted.join("\n\n"));
    setStatus({ kind: "idle", text: "" });
    if (input.current) input.current.value = "";
  }

  return (
    <span className="admin-image-insert">
      <input
        ref={input}
        type="file"
        accept={acceptedTypes}
        multiple
        hidden
        onChange={(event) => void handleFiles(event.target.files)}
      />
      <button
        type="button"
        className="admin-button admin-button--small"
        disabled={status.kind === "busy"}
        onClick={() => input.current?.click()}
      >
        insert image
      </button>
      {status.text ? (
        <span className={status.kind === "error" ? "admin-field-error" : "admin-field-hint"} role="status">
          {status.text}
        </span>
      ) : null}
    </span>
  );
}
