import { ExplorerRoute, explorerMetadata } from "../../../components/explorer-route";

// A journal post: /journal/<slug>. Any other two-part path is a 404.
type Props = { params: Promise<{ id: string; slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { id, slug } = await params;
  return explorerMetadata([id, slug]);
}

export default async function JournalPostPage({ params }: Props) {
  const { id, slug } = await params;
  return <ExplorerRoute segments={[id, slug]} />;
}
