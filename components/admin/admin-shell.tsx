import Link from "next/link";
import type { ReactNode } from "react";

export type Crumb = { label: string; href?: string };

/** The vault frame for admin pages: a path breadcrumb, a kind label, a footer. */
export function AdminShell({
  crumbs,
  kind,
  footer,
  wide = false,
  children,
}: {
  crumbs: Crumb[];
  kind: string;
  footer: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main className={`archive-shell${wide ? " archive-shell--wide" : ""}`}>
      <section className="vault" aria-label="r39 admin">
        <div className="vault-bar">
          <nav className="vault-path" aria-label="Breadcrumb">
            <Link className="vault-root-link" href="/">
              ~/r39
            </Link>
            {crumbs.map((crumb) =>
              crumb.href ? (
                <Link className="vault-current-path" href={crumb.href} key={crumb.label}>
                  /{crumb.label}
                </Link>
              ) : (
                <span className="admin-crumb-current" key={crumb.label} aria-current="page">
                  /{crumb.label}
                </span>
              ),
            )}
          </nav>
          <span className="vault-kind">{kind}</span>
        </div>

        {children}

        <div className="vault-footer" aria-hidden="true">
          <span>{footer}</span>
          <span className="vault-signal">
            <i />
            ready
          </span>
        </div>
      </section>
    </main>
  );
}
