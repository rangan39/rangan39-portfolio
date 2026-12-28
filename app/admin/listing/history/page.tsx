import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "../../../../components/admin/admin-shell";
import { requireAdmin } from "../../../../lib/auth/admin";
import { listListingChanges, type ListingChange } from "../../../../lib/content/site-admin-repository";

export const metadata: Metadata = {
  title: "listing history · admin",
  robots: { index: false, follow: false },
};

type Row = Record<string, unknown>;

const show = (value: unknown) =>
  value === null || value === undefined || value === "" ? "—" : typeof value === "string" ? value : JSON.stringify(value);

// Fields worth showing; position changes show up as reorders instead.
const fieldLabels: Record<string, string> = {
  name: "name",
  status: "status",
  folderId: "folder",
  href: "opens",
  meta: "data",
  path: "path",
  mode: "mode",
};

/** One line per changed field, e.g. "status: draft → published". */
function describe(change: ListingChange): string[] {
  const before = (change.before ?? {}) as Row;
  const after = (change.after ?? {}) as Row;
  switch (change.action) {
    case "created":
      return [`added ${show(after.name)}${after.status ? ` as ${show(after.status)}` : ""}`];
    case "deleted":
      return [`deleted ${show(before.name)}`];
    case "reordered": {
      const order = (ids: unknown) => (Array.isArray(ids) ? ids.join(", ") : "—");
      return [`order: ${order(change.before)} → ${order(change.after)}`];
    }
    case "updated": {
      const lines = Object.entries(fieldLabels)
        .filter(([key]) => show(before[key]) !== show(after[key]))
        .map(([key, label]) => `${label}: ${show(before[key])} → ${show(after[key])}`);
      return lines.length > 0 ? lines : ["saved with no visible changes"];
    }
  }
}

function targetLabel(change: ListingChange) {
  if (change.action === "reordered") {
    return change.targetKind === "folder" ? "folders" : change.targetId === "root" ? "root entries" : `${change.targetId}/ entries`;
  }
  const row = ((change.after ?? change.before) ?? {}) as Row;
  return `${change.targetKind} ${show(row.name ?? change.targetId)}`;
}

export default async function ListingHistoryPage() {
  const admin = await requireAdmin();
  const changes = await listListingChanges(env.DB, 200);

  return (
    <AdminShell
      crumbs={[
        { label: "admin", href: "/admin" },
        { label: "listing", href: "/admin/listing" },
        { label: "history" },
      ]}
      kind="log"
      footer={`${changes.length} recent changes · ${admin.email}`}
    >
      <article className="document-view">
        <div className="document-body admin-listing">
          <p className="document-eyebrow">listing / change log</p>
          <p className="admin-field-hint">
            Every change to entries and folders, newest first (last 200).{" "}
            <Link className="admin-link" href="/admin/listing">
              back to the listing →
            </Link>
          </p>
          {changes.length === 0 ? (
            <p className="admin-empty">No changes yet. Edits made from now on will appear here.</p>
          ) : (
            <ol className="admin-log">
              {changes.map((change) => (
                <li key={change.id}>
                  <span className="admin-history-time">{change.changedAt.slice(0, 16).replace("T", " ")} UTC</span>
                  <span className={`admin-log-action admin-log-action--${change.action}`}>{change.action}</span>
                  <span className="admin-log-target">{targetLabel(change)}</span>
                  <span className="admin-log-by">{change.changedBy}</span>
                  <ul className="admin-log-details">
                    {describe(change).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      </article>
    </AdminShell>
  );
}
