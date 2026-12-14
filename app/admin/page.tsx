import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "../../components/admin/admin-shell";
import { requireAdmin } from "../../lib/auth/admin";
import { getContentCounts } from "../../lib/content/repository";

export const metadata: Metadata = {
  title: "admin",
  robots: { index: false, follow: false },
};

const tableLabels = {
  folders: "folders",
  entries: "entries",
  journal_posts: "journal posts",
} as const;

export default async function AdminPage() {
  const admin = await requireAdmin();
  const counts = await getContentCounts(env.DB);

  return (
    <AdminShell crumbs={[{ label: "admin" }]} kind="admin" footer={admin.email}>
      <article className="document-view">
        <div className="document-body">
          <p className="document-eyebrow">admin / signed in</p>
          <h2>Admin</h2>
          <p className="document-lede">
            Signed in as <strong>{admin.email}</strong>.
          </p>

          <dl className="document-record">
            {Object.entries(tableLabels).map(([table, label]) => {
              const { published, draft } = counts[table as keyof typeof tableLabels];
              return (
                <div key={table}>
                  <dt>{label}</dt>
                  <dd>{`${published} published · ${draft} draft`}</dd>
                </div>
              );
            })}
          </dl>

          <div className="document-actions">
            <Link className="document-action" href="/admin/journal">
              <span>edit journal posts</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="document-action" href="/admin/listing">
              <span>edit the listing: entries, folders, order</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="document-action" href="/admin/about">
              <span>edit about.txt</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="document-action" href="/admin/contacts">
              <span>edit email.txt</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="document-action" href="/admin/media">
              <span>images</span>
              <span aria-hidden="true">→</span>
            </Link>
            {admin.signOutUrl ? (
              <a className="document-action" href={admin.signOutUrl}>
                <span>sign out</span>
                <span aria-hidden="true">↗</span>
              </a>
            ) : null}
          </div>

          {admin.signOutUrl ? null : (
            <p className="document-copy">
              Local dev: there&apos;s no Cloudflare Access sign-in here, so
              there&apos;s nothing to sign out of.
            </p>
          )}
        </div>
      </article>
    </AdminShell>
  );
}
