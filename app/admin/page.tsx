import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import Link from "next/link";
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
    <main className="archive-shell">
      <section className="vault" aria-label="r39 admin">
        <div className="vault-bar">
          <span className="vault-path">
            <Link className="vault-root-link" href="/">
              ~/r39
            </Link>
            <span className="vault-current-path">/admin</span>
          </span>
          <span className="vault-kind">admin</span>
        </div>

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

            <p className="document-copy">
              Editing arrives in phase 4. For now this page proves sign-in works.
            </p>

            {admin.signOutUrl ? (
              <a className="document-action" href={admin.signOutUrl}>
                <span>sign out</span>
                <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <p className="document-copy">
                Local dev: there&apos;s no Cloudflare Access sign-in here, so
                there&apos;s nothing to sign out of.
              </p>
            )}
          </div>
        </article>

        <div className="vault-footer" aria-hidden="true">
          <span>{admin.email}</span>
          <span className="vault-signal">
            <i />
            ready
          </span>
        </div>
      </section>
    </main>
  );
}
