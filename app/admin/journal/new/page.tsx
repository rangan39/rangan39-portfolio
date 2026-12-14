import type { Metadata } from "next";
import { AdminShell } from "../../../../components/admin/admin-shell";
import { PostEditor } from "../../../../components/admin/post-editor";
import { requireAdmin } from "../../../../lib/auth/admin";

export const metadata: Metadata = {
  title: "new post · admin",
  robots: { index: false, follow: false },
};

export default async function NewPostPage() {
  const admin = await requireAdmin();

  return (
    <AdminShell
      crumbs={[
        { label: "admin", href: "/admin" },
        { label: "journal", href: "/admin/journal" },
        { label: "new" },
      ]}
      kind="md"
      footer={`new post · ${admin.email}`}
      wide
    >
      <PostEditor
        mode="create"
        initial={{
          slug: "",
          title: "",
          date: new Date().toISOString().slice(0, 10),
          summary: "",
          bodyMarkdown: "",
          status: "draft",
        }}
      />
    </AdminShell>
  );
}
