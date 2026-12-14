import { env } from "cloudflare:workers";
import { ProseDocument } from "../components/documents/prose-document";
import { PortfolioExplorer } from "../components/portfolio-explorer";
import { getPage, getPublishedSite } from "../lib/content/repository";

export default async function Home() {
  const [site, aboutPage] = await Promise.all([
    getPublishedSite(env.DB),
    getPage(env.DB, "about"),
  ]);

  return (
    <PortfolioExplorer
      site={site}
      about={
        aboutPage ? <ProseDocument eyebrow="about.txt" page={aboutPage} /> : null
      }
    />
  );
}
