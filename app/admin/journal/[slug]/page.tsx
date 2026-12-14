import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminShell } from "../../../../components/admin/admin-shell";
import { PostEditor } from "../../../../components/admin/post-editor";
import { requireAdmin } from "../../../../lib/auth/admin";
import { getPostForAdmin, listRevisions } from "../../../../lib/content/admin-repository";

export const metadata: Metadata = {
  title: "edit post · admin",
  robots: { index: false, follow: false },
};

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const admin = await requireAdmin();
  const { slug } = await params;
  const post = await getPostForAdmin(env.DB, slug);
  if (!post) notFound();
  const revisions = await listRevisions(env.DB, slug);

  return (
    <AdminShell
      crumbs={[
        { label: "admin", href: "/admin" },
        { label: "journal", href: "/admin/journal" },
        { label: post.slug },
      ]}
      kind="md"
      footer={`${post.status === "published" ? "live" : "draft"} · updated ${post.updatedAt.slice(0, 16).replace("T", " ")} UTC · ${admin.email}`}
      wide
    >
      {/* key: a fresh editor per post, so state never leaks between posts */}
      <PostEditor key={post.slug} mode="edit" initial={post} initialRevisions={revisions} />
    </AdminShell>
  );
}
