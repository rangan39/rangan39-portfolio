import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminShell } from "../../../components/admin/admin-shell";
import { PageEditor } from "../../../components/admin/page-editor";
import { requireAdmin } from "../../../lib/auth/admin";
import { getPageForAdmin, listPageRevisions } from "../../../lib/content/site-admin-repository";

export const metadata: Metadata = {
  title: "about.txt · admin",
  robots: { index: false, follow: false },
};

export default async function AdminAboutPage() {
  const admin = await requireAdmin();
  const page = await getPageForAdmin(env.DB, "about");
  if (!page) notFound();
  const revisions = await listPageRevisions(env.DB, "about");

  return (
    <AdminShell
      crumbs={[{ label: "admin", href: "/admin" }, { label: "about.txt" }]}
      kind="txt"
      footer={`about.txt · ${admin.email}`}
      wide
    >
      <PageEditor
        pageId="about"
        initialRevisions={revisions}
        eyebrow="about.txt"
        initial={{ title: null, ledeMarkdown: page.ledeMarkdown, bodyMarkdown: page.bodyMarkdown }}
      />
    </AdminShell>
  );
}
