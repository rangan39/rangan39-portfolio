import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import { AdminShell } from "../../../components/admin/admin-shell";
import { ContactsEditor } from "../../../components/admin/contacts-editor";
import { requireAdmin } from "../../../lib/auth/admin";
import { listContactsForAdmin } from "../../../lib/content/site-admin-repository";

export const metadata: Metadata = {
  title: "email.txt · admin",
  robots: { index: false, follow: false },
};

export default async function AdminContactsPage() {
  const admin = await requireAdmin();
  const contacts = await listContactsForAdmin(env.DB);

  return (
    <AdminShell
      crumbs={[{ label: "admin", href: "/admin" }, { label: "email.txt" }]}
      kind="txt"
      footer={`email.txt · ${admin.email}`}
    >
      <article className="document-view">
        <ContactsEditor initial={contacts} />
      </article>
    </AdminShell>
  );
}
