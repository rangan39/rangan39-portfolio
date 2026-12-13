export type JournalEntry = {
  slug: string;
  title: string;
  date: string;
  summary: string;
};

export const journalEntries: JournalEntry[] = [
  {
    slug: "neurips-2026-what-counts-as-progress",
    title: "NeurIPS 2026 Retrospective: What Counts as Progress?",
    date: "2026-12-13",
    summary:
      "Four invited talks in Paris prompted a reflection on how to tell meaningful AI progress from benchmark gains and convincing demos.",
  },
];
