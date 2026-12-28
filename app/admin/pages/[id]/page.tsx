import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminShell } from "../../../../components/admin/admin-shell";
import { PageEditor } from "../../../../components/admin/page-editor";
import { requireAdmin } from "../../../../lib/auth/admin";
import { getEntryForAdmin, getPageForAdmin, listPageRevisions } from "../../../../lib/content/site-admin-repository";

export const metadata: Metadata = {
  title: "page · admin",
  robots: { index: false, follow: false },
};

export default async function AdminProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (id === "about") redirect("/admin/about");

  const page = await getPageForAdmin(env.DB, id);
  if (!page || !page.entryId) notFound();
  const entry = await getEntryForAdmin(env.DB, page.entryId);
  if (!entry) notFound();
  const revisions = await listPageRevisions(env.DB, id);

  return (
    <AdminShell
      crumbs={[
        { label: "admin", href: "/admin" },
        { label: "listing", href: "/admin/listing" },
        { label: entry.name },
      ]}
      kind="md"
      footer={`${entry.status === "published" ? "live" : "draft"} · ${entry.path} · ${admin.email}`}
      wide
    >
      <PageEditor
        pageId={id}
        initialRevisions={revisions}
        eyebrow={entry.name}
        initial={{ title: page.title, ledeMarkdown: page.ledeMarkdown, bodyMarkdown: page.bodyMarkdown }}
        project
      />
    </AdminShell>
  );
}
