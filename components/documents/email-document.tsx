"use client";

import { useEffect, useRef, useState } from "react";
import { copyTextToClipboard } from "../../lib/clipboard";
import type { EmailContact } from "../../lib/content/types";
import { useSiteContent } from "../site-content";

type CopyStatus = "idle" | "copied" | "error";
type EmailType = EmailContact["type"];

const copyStatusResetMs = 1800;

function copyButtonLabel(status: CopyStatus, idleLabel: string) {
  if (status === "copied") return "copied";
  if (status === "error") return "couldn't copy — select manually";
  return idleLabel;
}

export function EmailDocument() {
  const { contacts } = useSiteContent();
  const [statuses, setStatuses] = useState<Record<EmailType, CopyStatus>>({
    personal: "idle",
    work: "idle",
  });
  const resetTimers = useRef(new Set<number>());

  useEffect(() => {
    const timers = resetTimers.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  async function copyAddress(type: EmailType, address: string) {
    const succeeded = await copyTextToClipboard(address);
    setStatuses((current) => ({
      ...current,
      [type]: succeeded ? "copied" : "error",
    }));
    const timer = window.setTimeout(() => {
      resetTimers.current.delete(timer);
      setStatuses((current) => ({ ...current, [type]: "idle" }));
    }, copyStatusResetMs);
    resetTimers.current.add(timer);
  }

  return (
    <>
      <p className="document-eyebrow">contact / email</p>
      <h2>Contact</h2>
      <p className="document-lede">Choose the right inbox.</p>
      <div className="email-options">
        {contacts.map(({ type, label, address }, index) => (
          <section className="email-option" key={type}>
            <div className="email-option-heading">
              <span className="email-option-label">{label}</span>
              <span className="email-option-index" aria-hidden="true">
                0{index + 1}
              </span>
            </div>
            <a className="email-address" href={`mailto:${address}`}>
              {address}
            </a>
            <button
              type="button"
              className="email-copy"
              onClick={() => copyAddress(type, address)}
            >
              <span>{copyButtonLabel(statuses[type], "copy address")}</span>
              <span aria-hidden="true">
                {statuses[type] === "copied"
                  ? "✓"
                  : statuses[type] === "error"
                    ? "!"
                    : "＋"}
              </span>
            </button>
            <span className="sr-only" aria-live="polite">
              {statuses[type] === "copied"
                ? `${label} email address copied to clipboard.`
                : statuses[type] === "error"
                  ? `Couldn't copy the ${label} email address automatically. Please select and copy it manually.`
                  : ""}
            </span>
          </section>
        ))}
      </div>
    </>
  );
}
