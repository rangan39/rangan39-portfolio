import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import { AdminShell } from "../../../components/admin/admin-shell";
import { ListingEditor } from "../../../components/admin/listing-editor";
import { requireAdmin } from "../../../lib/auth/admin";
import { getListingForAdmin } from "../../../lib/content/site-admin-repository";

export const metadata: Metadata = {
  title: "listing · admin",
  robots: { index: false, follow: false },
};

export default async function AdminListingPage() {
  const admin = await requireAdmin();
  const listing = await getListingForAdmin(env.DB);
  const drafts = [...listing.folders, ...listing.entries].filter((item) => item.status === "draft").length;

  return (
    <AdminShell
      crumbs={[{ label: "admin", href: "/admin" }, { label: "listing" }]}
      kind="index"
      footer={`${listing.entries.length} entries / ${listing.folders.length} folders / ${drafts} drafts · ${admin.email}`}
    >
      <article className="document-view">
        <ListingEditor initial={listing} />
      </article>
    </AdminShell>
  );
}
