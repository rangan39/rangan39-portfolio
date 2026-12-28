import { ExplorerRoute, explorerMetadata } from "../../components/explorer-route";

// An entry or folder: /about, /quantumRng, /projects, /journal.
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  return explorerMetadata([id]);
}

export default async function EntryPage({ params }: Props) {
  const { id } = await params;
  return <ExplorerRoute segments={[id]} />;
}
