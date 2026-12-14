import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "../../../components/admin/admin-shell";
import { requireAdmin } from "../../../lib/auth/admin";
import { listPostsForAdmin } from "../../../lib/content/admin-repository";

export const metadata: Metadata = {
  title: "journal · admin",
  robots: { index: false, follow: false },
};

export default async function AdminJournalPage() {
  const admin = await requireAdmin();
  const posts = await listPostsForAdmin(env.DB);
  const drafts = posts.filter((post) => post.status === "draft").length;

  return (
    <AdminShell
      crumbs={[{ label: "admin", href: "/admin" }, { label: "journal" }]}
      kind="directory"
      footer={`${posts.length} posts / ${drafts} drafts · ${admin.email}`}
    >
      <article className="document-view directory-terminal">
        <div className="admin-toolbar">
          <p className="document-eyebrow admin-toolbar-title">journal / all posts</p>
          <Link className="admin-button admin-button--primary" href="/admin/journal/new">
            new post
          </Link>
        </div>
        <div className="directory-view directory-view--terminal">
          <div className="listing-head" aria-hidden="true">
            <span>status</span>
            <span>title</span>
            <span>date</span>
            <span />
          </div>
          {posts.length === 0 ? (
            <p className="admin-empty">No posts yet. Start one with “new post”.</p>
          ) : (
            posts.map((post) => (
              <Link
                className="file-row"
                href={`/admin/journal/${encodeURIComponent(post.slug)}`}
                key={post.slug}
                aria-label={`Edit ${post.title} (${post.status})`}
              >
                <span className={`entry-mode status-badge status-badge--${post.status}`}>
                  {post.status === "published" ? "live" : "draft"}
                </span>
                <span className="entry-name">{post.title}</span>
                <span className="entry-meta">{post.date}</span>
                <span className="entry-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            ))
          )}
        </div>
      </article>
    </AdminShell>
  );
}
