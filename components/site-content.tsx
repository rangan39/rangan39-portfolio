"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SiteContent } from "../lib/content/types";

const SiteContentContext = createContext<SiteContent | null>(null);

export function SiteContentProvider({
  site,
  children,
}: {
  site: SiteContent;
  children: ReactNode;
}) {
  return (
    <SiteContentContext.Provider value={site}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent(): SiteContent {
  const site = useContext(SiteContentContext);
  if (!site) {
    throw new Error(
      "useSiteContent() was called outside <SiteContentProvider>. Render the component inside PortfolioExplorer.",
    );
  }
  return site;
}
