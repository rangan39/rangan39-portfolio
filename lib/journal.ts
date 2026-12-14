export type JournalEntry = {
  slug: string;
  title: string;
  date: string;
  summary: string;
};

export const journalEntries: JournalEntry[] = [
  {
    slug: "quantum-rng-on-real-hardware",
    title: "Measuring Randomness on a Quantum Computer",
    date: "2026-12-14",
    summary:
      "Building a random number generator from qubits, running it 4,096 times on a real IBM quantum computer, and finding where the machine falls short of a fair coin.",
  },
  {
    slug: "neurips-2026-what-counts-as-progress",
    title: "NeurIPS 2026 Retrospective: What Counts as Progress?",
    date: "2026-12-13",
    summary:
      "Four invited talks in Paris prompted a reflection on how to tell meaningful AI progress from benchmark gains and convincing demos.",
  },
];
