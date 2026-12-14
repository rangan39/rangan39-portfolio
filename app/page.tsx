import { env } from "cloudflare:workers";
import { ProseDocument } from "../components/documents/prose-document";
import { PortfolioExplorer } from "../components/portfolio-explorer";
import { getPage, getPublishedSite, visibleViews } from "../lib/content/repository";

export default async function Home() {
  const site = await getPublishedSite(env.DB);
  // Only send about.txt's text when its entry is visible.
  const aboutPage = visibleViews(site).has("about") ? await getPage(env.DB, "about") : null;

  return (
    <PortfolioExplorer
      site={site}
      about={
        aboutPage ? <ProseDocument eyebrow="about.txt" page={aboutPage} /> : null
      }
    />
  );
}
