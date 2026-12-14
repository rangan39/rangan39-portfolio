import { env } from "cloudflare:workers";
import type { Metadata } from "next";
import { AdminShell } from "../../../components/admin/admin-shell";
import { MediaLibrary } from "../../../components/admin/media-library";
import { requireAdmin } from "../../../lib/auth/admin";
import { listMedia } from "../../../lib/media/library";

export const metadata: Metadata = {
  title: "images · admin",
  robots: { index: false, follow: false },
};

export default async function AdminMediaPage() {
  const admin = await requireAdmin();

  const items = await listMedia(env.MEDIA);

  return (
    <AdminShell
      crumbs={[{ label: "admin", href: "/admin" }, { label: "images" }]}
      kind="directory"
      footer={`${items.length} images · ${admin.email}`}
    >
      <article className="document-view">
        <MediaLibrary initial={items} />
      </article>
    </AdminShell>
  );
}
