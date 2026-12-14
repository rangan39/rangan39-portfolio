"use client";

import { useState } from "react";
import { siteLimits, type ContactInput } from "../../lib/content/site-validation";
import { apiRequest } from "./api";

type Notice = { kind: "idle" | "saving" | "ok" | "error"; text: string };

/** Edits the label and address of the two inboxes on email.txt. */
export function ContactsEditor({ initial }: { initial: ContactInput[] }) {
  const [contacts, setContacts] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>({ kind: "idle", text: "" });
  const dirty = JSON.stringify(contacts) !== JSON.stringify(saved);

  function update(type: ContactInput["type"], key: "label" | "address", value: string) {
    setContacts((current) => current.map((contact) => (contact.type === type ? { ...contact, [key]: value } : contact)));
    setErrors((current) => ({ ...current, [`${type}.${key}`]: "" }));
  }

  async function save() {
    setNotice({ kind: "saving", text: "saving…" });
    setErrors({});
    const result = await apiRequest<{ contacts: ContactInput[] }>("PUT", "/api/admin/contacts", { contacts });
    if (!result.ok) {
      setErrors(result.errors ?? {});
      setNotice({ kind: "error", text: result.message });
      return;
    }
    setContacts(result.data.contacts);
    setSaved(result.data.contacts);
    setNotice({ kind: "ok", text: "Saved. email.txt shows the new details now." });
  }

  return (
    <form
      className="document-body admin-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <p className="document-eyebrow">contact / email</p>
      {contacts.map((contact) => (
        <fieldset className="admin-fieldset" key={contact.type}>
          <legend>{contact.type} inbox</legend>
          {(["label", "address"] as const).map((key) => {
            const errorKey = `${contact.type}.${key}`;
            const id = `contact-${contact.type}-${key}`;
            return (
              <div className="admin-field" key={key}>
                <label htmlFor={id}>{key}</label>
                <input
                  id={id}
                  type={key === "address" ? "email" : "text"}
                  value={contact[key]}
                  maxLength={key === "label" ? siteLimits.contactLabel : siteLimits.address}
                  onChange={(event) => update(contact.type, key, event.target.value)}
                  aria-invalid={Boolean(errors[errorKey])}
                  aria-describedby={errors[errorKey] ? `${id}-error` : undefined}
                  autoComplete="off"
                />
                {errors[errorKey] ? (
                  <span className="admin-field-error" id={`${id}-error`}>
                    {errors[errorKey]}
                  </span>
                ) : null}
              </div>
            );
          })}
        </fieldset>
      ))}
      <div className="admin-actions">
        <button type="submit" className="admin-button admin-button--primary" disabled={!dirty || notice.kind === "saving"}>
          save
        </button>
      </div>
      <p
        className={`admin-message${notice.kind === "error" ? " admin-message--error" : notice.kind === "ok" ? " admin-message--ok" : ""}`}
        role="status"
        aria-live="polite"
      >
        {notice.text || (errors.contacts ?? "")}
      </p>
    </form>
  );
}
