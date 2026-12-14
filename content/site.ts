/**
 * Seed data for the D1 content tables. `npm run db:seed:local` loads it with
 * INSERT OR IGNORE, so rows already in the database (edited through the
 * admin) are never overwritten. Markdown bodies live next to this file in
 * `pages/` and `journal/`.
 */
import type { ContentStatus, ViewId } from "../lib/content/types";

export type SeedEntry = {
  id: string;
  name: string;
  path: string;
  mode: string;
  /** "{posts}" is replaced by the published journal post count. */
  meta: string;
  status: ContentStatus;
  target: { kind: "link"; href: string } | { kind: "view"; view: ViewId };
};

export type SeedFolder = {
  id: string;
  name: string;
  /** Omit to show "<n> items". "{posts}" works here too. */
  meta?: string;
  status: ContentStatus;
  children: SeedEntry[];
};

export type SeedPost = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  status: ContentStatus;
};

export const rootEntries: SeedEntry[] = [
  {
    id: "about",
    name: "about.txt",
    path: "~/r39/about.txt",
    mode: "-rw",
    meta: "0.8k",
    status: "published",
    target: { kind: "view", view: "about" },
  },
  {
    id: "github",
    name: "github.url",
    path: "~/r39/github.url",
    mode: "-rw",
    meta: "link",
    status: "published",
    target: { kind: "link", href: "https://github.com/rangan39" },
  },
  {
    id: "linkedin",
    name: "linkedin.url",
    path: "~/r39/linkedin.url",
    mode: "-rw",
    meta: "link",
    status: "published",
    target: {
      kind: "link",
      href: "https://www.linkedin.com/in/gaurav-ranganath/",
    },
  },
  {
    id: "email",
    name: "email.txt",
    path: "~/r39/email.txt",
    mode: "-rw",
    meta: "2 inboxes",
    status: "published",
    target: { kind: "view", view: "email" },
  },
];

export const folders: SeedFolder[] = [
  {
    id: "projects",
    name: "projects/",
    status: "published",
    children: [
      {
        id: "debianGuide",
        name: "debian-os-bootable-usb-guide.git",
        path: "~/r39/projects/debian-os-bootable-usb-guide",
        mode: "-rw",
        meta: "MIT",
        status: "published",
        target: {
          kind: "link",
          href: "https://github.com/rangan39/debian-os-bootable-usb-guide",
        },
      },
      {
        id: "minecraftSkill",
        name: "minecraft-server-skill.git",
        path: "~/r39/projects/minecraft-server-skill",
        mode: "-rw",
        meta: "MIT",
        status: "published",
        target: {
          kind: "link",
          href: "https://github.com/rangan39/minecraft-server-skill",
        },
      },
      {
        id: "quantumRng",
        name: "quantum-rng.app",
        path: "~/r39/projects/quantum-rng.app",
        mode: "-rwx",
        meta: "prototype",
        status: "published",
        target: { kind: "view", view: "quantumRng" },
      },
    ],
  },
  {
    id: "journal",
    name: "journal/",
    meta: "{posts} entries",
    status: "published",
    children: [
      {
        id: "journal",
        name: "index.md",
        path: "~/r39/journal/index.md",
        mode: "-rw",
        meta: "{posts} entries",
        status: "published",
        target: { kind: "view", view: "journal" },
      },
    ],
  },
];

/** Bodies are read from `journal/<slug>.md`. */
export const journalPosts: SeedPost[] = [
  {
    slug: "quantum-rng-on-real-hardware",
    title: "Measuring Randomness on a Quantum Computer",
    date: "2026-12-14",
    summary:
      "Building a random number generator from qubits, running it on three of IBM's quantum computers, and finding where each machine falls short of a fair coin.",
    status: "published",
  },
  {
    slug: "neurips-2026-what-counts-as-progress",
    title: "NeurIPS 2026 Retrospective: What Counts as Progress?",
    date: "2026-12-13",
    summary:
      "Four invited talks in Paris prompted a reflection on how to tell meaningful AI progress from benchmark gains and convincing demos.",
    status: "published",
  },
];

/** Bodies are read from `pages/<id>.md`: first paragraph is the lede. */
export const pageIds = ["about"];

export const contacts = [
  { type: "personal", label: "personal", address: "gaurav.ranganath@gmail.com" },
  { type: "work", label: "work", address: "gaurav@radical.vc" },
] as const;
