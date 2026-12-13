"use client";

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import type {
  BlochSphereProps,
  BlochSpherePhase,
  QubitBits,
} from "./bloch-sphere";
import { PortfolioBackground } from "./portfolio-background";
import { journalEntries } from "../lib/journal";

const JournalDocument = lazy(() =>
  import("./journal-document").then(({ JournalDocument: Component }) => ({
    default: Component,
  })),
);

type FileId =
  | "about"
  | "github"
  | "linkedin"
  | "email"
  | "debianGuide"
  | "minecraftSkill"
  | "quantumRng"
  | "journal";

type GroupId = "projects" | "journal";
const indexHref = "/";

type FileRecord = {
  id: FileId;
  name: string;
  path: string;
  mode: string;
  meta: string;
  href?: string;
};

type FileGroup = {
  id: GroupId;
  name: string;
  meta: string;
  children: FileRecord[];
};

const aboutFile: FileRecord = {
  id: "about",
  name: "about.txt",
  path: "~/r39/about.txt",
  mode: "-rw",
  meta: "0.8k",
};

const githubFile: FileRecord = {
  id: "github",
  name: "github.url",
  path: "~/r39/github.url",
  mode: "-rw",
  meta: "link",
  href: "https://github.com/rangan39",
};

const linkedinFile: FileRecord = {
  id: "linkedin",
  name: "linkedin.url",
  path: "~/r39/linkedin.url",
  mode: "-rw",
  meta: "link",
  href: "https://www.linkedin.com/in/gaurav-ranganath/",
};

const emailFile: FileRecord = {
  id: "email",
  name: "email.txt",
  path: "~/r39/email.txt",
  mode: "-rw",
  meta: "2 inboxes",
};

const groups: FileGroup[] = [
  {
    id: "projects",
    name: "projects/",
    meta: "3 items",
    children: [
      {
        id: "debianGuide",
        name: "debian-os-bootable-usb-guide.git",
        path: "~/r39/projects/debian-os-bootable-usb-guide",
        mode: "-rw",
        meta: "MIT",
        href: "https://github.com/rangan39/debian-os-bootable-usb-guide",
      },
      {
        id: "minecraftSkill",
        name: "minecraft-server-skill.git",
        path: "~/r39/projects/minecraft-server-skill",
        mode: "-rw",
        meta: "MIT",
        href: "https://github.com/rangan39/minecraft-server-skill",
      },
      {
        id: "quantumRng",
        name: "quantum-rng.app",
        path: "~/r39/projects/quantum-rng.app",
        mode: "-rwx",
        meta: "prototype",
      },
    ],
  },
  {
    id: "journal",
    name: "journal/",
    meta: `${journalEntries.length} entries`,
    children: [
      {
        id: "journal",
        name: "index.md",
        path: "~/r39/journal/index.md",
        mode: "-rw",
        meta: `${journalEntries.length} entries`,
      },
    ],
  },
];

const files = [
  aboutFile,
  githubFile,
  linkedinFile,
  emailFile,
  ...groups.flatMap((group) => group.children),
];

function getFile(id: FileId) {
  return files.find((file) => file.id === id) ?? aboutFile;
}

function getParentPathHref(fileId: FileId) {
  if (fileId === "journal") return "#journal";
  if (fileId === "quantumRng") return "#projects";
  return indexHref;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API can be unavailable or blocked (older browsers,
    // permission policy, insecure context) — fall back to the
    // execCommand approach before giving up.
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const succeeded = document.execCommand("copy");
    document.body.removeChild(textarea);
    return succeeded;
  } catch {
    return false;
  }
}

function ExternalAction({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a className="document-action" href={href} target="_blank" rel="noreferrer">
      <span>{children}</span>
      <span aria-hidden="true">↗</span>
    </a>
  );
}

function AboutDocument() {
  return (
    <>
      <p className="document-eyebrow">about.txt</p>
      <p className="document-lede">
        As an AI Engineer at{" "}
        <a href="https://radical.vc" target="_blank" rel="noreferrer">
          Radical Ventures
        </a>
        , I build internal tools and agentic systems that improve how the firm
        operates, makes decisions, and supports founders.
      </p>
      <div className="document-copy">
        <p>
          I grew up in{" "}
          <a
            href="https://en.wikipedia.org/wiki/Brampton"
            target="_blank"
            rel="noreferrer"
          >
            Brampton, ON
          </a>
          . Before Radical, I was a two-time founder and early engineer across
          AI startups, working on model routing, transparency, and applied AI.
          I built LLM routing systems at{" "}
          <a href="https://withmartian.com/" target="_blank" rel="noreferrer">
            Martian
          </a>{" "}
          (employee #3) where I co-authored{" "}
          <a
            href="https://scholar.google.ca/citations?view_op=view_citation&user=7PSm--MAAAAJ&citation_for_view=7PSm--MAAAAJ:u-x6o8ySG0sC"
            target="_blank"
            rel="noreferrer"
          >
            RouterBench
          </a>{" "}
          (450+ citations), and
          led DeepView,{" "}
          <a href="https://stratum.gs/" target="_blank" rel="noreferrer">
            Stratum AI
          </a>
          &apos;s real-time geospatial intelligence platform.
        </p>
        <p>
          Outside of work, I mentor builders through{" "}
          <a href="https://makeuoft.ca/" target="_blank" rel="noreferrer">
            MakeUofT
          </a>
          ,{" "}
          <a href="https://uofthacks.com/" target="_blank" rel="noreferrer">
            UofTHacks
          </a>
          ,{" "}
          <a
            href="https://www.ieeetoronto.ca/students/"
            target="_blank"
            rel="noreferrer"
          >
            IEEE Student Branches
          </a>{" "}
          and other early technical communities. I care most about building
          practical AI systems, keeping them secure, and supporting ambitious
          founders.
        </p>
      </div>
    </>
  );
}

function LinkedInDocument() {
  return (
    <>
      <p className="document-eyebrow">work / external record</p>
      <h2>LinkedIn</h2>
      <p className="document-lede">The professional trail.</p>
      <dl className="document-record">
        <div>
          <dt>network</dt>
          <dd>linkedin</dd>
        </div>
        <div>
          <dt>record</dt>
          <dd>public profile</dd>
        </div>
      </dl>
      <ExternalAction href="https://www.linkedin.com/in/gaurav-ranganath/">
        open linkedin
      </ExternalAction>
    </>
  );
}

type CopyStatus = "idle" | "copied" | "error";
type EmailType = "personal" | "work";
type QuantumPreviewPhase = BlochSpherePhase;
const quantumProviders = [
  { id: "ibm", name: "IBM Quantum Cloud" },
  { id: "amazon-braket", name: "Amazon Braket" },
  { id: "azure-quantum", name: "Azure Quantum" },
] as const;
type QuantumProviderId = (typeof quantumProviders)[number]["id"];
const exampleBits: QubitBits = ["1", "0", "1", "1", "1", "0", "0", "1"];

function QuantumRngDocument() {
  const [selectedProvider, setSelectedProvider] =
    useState<QuantumProviderId>("ibm");
  const [previewPhase, setPreviewPhase] =
    useState<QuantumPreviewPhase>("idle");
  const [revealedQubitCount, setRevealedQubitCount] = useState(0);
  const [previewCopyStatus, setPreviewCopyStatus] =
    useState<CopyStatus>("idle");
  const [BlochSphereView, setBlochSphereView] =
    useState<ComponentType<BlochSphereProps> | null>(null);
  const [sphereLoadError, setSphereLoadError] = useState(false);
  const exampleBitstring = exampleBits.join("");
  const exampleInteger = parseInt(exampleBitstring, 2);
  const exampleHex = `0x${exampleInteger.toString(16).toUpperCase().padStart(2, "0")}`;
  const isPreviewComplete = previewPhase === "complete";

  useEffect(() => {
    let active = true;

    void import("./bloch-sphere")
      .then(({ default: Component }) => {
        if (active) setBlochSphereView(() => Component);
      })
      .catch(() => {
        if (active) setSphereLoadError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (previewPhase === "idle" || previewPhase === "complete") return;

    if (previewPhase === "measurement") {
      const nextRevealedCount = revealedQubitCount + 1;
      const timeout = window.setTimeout(
        () => {
          setRevealedQubitCount(nextRevealedCount);
          if (nextRevealedCount === exampleBits.length) {
            setPreviewPhase("complete");
          }
        },
        110,
      );
      return () => window.clearTimeout(timeout);
    }

    const nextPhase =
      previewPhase === "hadamard" ? "superposition" : "measurement";
    const timeout = window.setTimeout(
      () => setPreviewPhase(nextPhase),
      previewPhase === "hadamard" ? 850 : 1500,
    );
    return () => window.clearTimeout(timeout);
  }, [previewPhase, revealedQubitCount]);

  const stages: {
    phase: QuantumPreviewPhase;
    label: string;
    title: string;
    description: string;
  }[] = [
    {
      phase: "idle",
      label: "01 · initialize",
      title: "Ground state |0⟩",
      description: "Qubits prepared at north pole",
    },
    {
      phase: "hadamard",
      label: "02 · gate pulse",
      title: "Hadamard (H)",
      description: "Rotating vectors to equator |+⟩",
    },
    {
      phase: "superposition",
      label: "03 · execution preview",
      title: "Superposition",
      description: "Illustrative state; no QPU job",
    },
    {
      phase: "measurement",
      label: "04 · readout",
      title: "Wavefunction collapse",
      description: "Example bits revealed",
    },
  ];
  const activeStageIndex = {
    idle: 0,
    hadamard: 1,
    superposition: 2,
    measurement: 3,
    complete: 3,
  }[previewPhase];
  const previewDescription = {
    idle: "Preview ready. No quantum job has been submitted.",
    hadamard: "Illustrating Hadamard gates across eight qubits.",
    superposition: "Showing an illustrative superposition. No job is running.",
    measurement: "Revealing example bits, not quantum measurement results.",
    complete: "Preview complete. The displayed bitstring is illustrative only.",
  }[previewPhase];
  const previewStatus = {
    idle: "STATUS: IDLE",
    hadamard: "STATUS: APPLYING H",
    superposition: "STATUS: SUPERPOSITION PREVIEW",
    measurement: "STATUS: READOUT PREVIEW",
    complete: "STATUS: ILLUSTRATIVE READOUT",
  }[previewPhase];
  const previewStatusDescription = {
    idle: "Ready to preview the circuit lifecycle.",
    hadamard: "Applying Hadamard gates in the visualization.",
    superposition: "Illustrative equal-amplitude state; no QPU job is queued.",
    measurement: "Showing a fixed example bitstring, not a measured result.",
    complete: "Example readout complete. No quantum sample was generated.",
  }[previewPhase];

  return (
    <>
      <p className="document-eyebrow">project / quantum entropy</p>
      <h2>Quantum RNG</h2>
      <p className="document-lede">
        A prototype for generating random numbers from quantum measurements.
      </p>
      <section
        className="qrng-preview"
        aria-label="Quantum circuit lifecycle preview"
      >
        <div className="qrng-preview-heading">
          <div>
            <p className="qrng-label">circuit visualization</p>
            <h3>Eight qubits, one value</h3>
          </div>
          <div className="qrng-preview-actions">
            <div className="qrng-provider-field">
              <label className="qrng-label" htmlFor="qrng-provider">
                provider
              </label>
              <select
                className="qrng-provider-select"
                id="qrng-provider"
                value={selectedProvider}
                onChange={(event) => {
                  const provider = quantumProviders.find(
                    ({ id }) => id === event.currentTarget.value,
                  );
                  if (provider) setSelectedProvider(provider.id);
                }}
              >
                {quantumProviders.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name}
                  </option>
                ))}
              </select>
              <span className="qrng-status">
                <i aria-hidden="true" />
                not connected
              </span>
            </div>
            <button
              type="button"
              className="qrng-preview-button"
              onClick={() => {
                setRevealedQubitCount(0);
                setPreviewCopyStatus("idle");
                setPreviewPhase("hadamard");
              }}
              disabled={
                previewPhase !== "idle" && previewPhase !== "complete"
              }
              aria-describedby="qrng-preview-note"
            >
              {previewPhase === "complete"
                ? "replay preview"
                : previewPhase === "idle"
                  ? "preview lifecycle"
                  : "preview running"}
              <span aria-hidden="true">↻</span>
            </button>
          </div>
        </div>
        <section className="qrng-output" aria-label="Final number preview">
          <div className="qrng-output-heading">
            <div>
              <p className="qrng-label">output / preview only</p>
              <p className="qrng-output-caption">
                {isPreviewComplete
                  ? "Fixed illustrative value — not quantum output."
                  : "Complete the lifecycle preview to reveal an example value."}
              </p>
            </div>
            <button
              type="button"
              className="qrng-copy"
              disabled={!isPreviewComplete}
              onClick={async () => {
                const copied = await copyTextToClipboard(
                  String(exampleInteger),
                );
                setPreviewCopyStatus(copied ? "copied" : "error");
              }}
            >
              {copyButtonLabel(previewCopyStatus, "copy preview integer")}
            </button>
          </div>
          <div className="qrng-result-grid">
            <div className="qrng-result-card">
              <span>base-10 integer</span>
              <strong className="qrng-result-decimal">
                {isPreviewComplete ? exampleInteger : "—"}
              </strong>
              <small>Range: 0–255</small>
            </div>
            <div className="qrng-result-card">
              <span>raw bitstring (MSB→LSB)</span>
              <strong className="qrng-result-binary">
                {isPreviewComplete ? exampleBitstring : "--------"}
              </strong>
              <small>1 shot · 8 bits</small>
            </div>
            <div className="qrng-result-card">
              <span>hexadecimal</span>
              <strong className="qrng-result-hex">
                {isPreviewComplete ? exampleHex : "0x—"}
              </strong>
              <small>1 byte</small>
            </div>
          </div>
          <span className="sr-only" aria-live="polite">
            {previewCopyStatus === "copied"
              ? "Example integer copied to clipboard."
              : previewCopyStatus === "error"
                ? "Couldn't copy the example integer."
                : ""}
          </span>
        </section>
        <div className="qrng-preview-status">
          <div>
            <span className="qrng-preview-badge">{previewStatus}</span>
            <span className="qrng-preview-status-description">
              {previewStatusDescription}
            </span>
          </div>
          <span className="qrng-circuit-expression">
            Circuit: |0⟩ → [H] → [M]
          </span>
        </div>
        <ol className="qrng-stage-grid" aria-label="Circuit stages">
          {stages.map((stage, index) => (
            <li
              className={`qrng-stage ${
                index === activeStageIndex
                  ? "is-active"
                  : index < activeStageIndex
                    ? "is-complete"
                    : ""
              }`}
              key={stage.phase}
              aria-current={index === activeStageIndex ? "step" : undefined}
            >
              <span>{stage.label}</span>
              <strong>{stage.title}</strong>
              <small>{stage.description}</small>
            </li>
          ))}
        </ol>
        {BlochSphereView ? (
          <BlochSphereView
            phase={previewPhase}
            bits={exampleBits}
            revealedQubitCount={revealedQubitCount}
          />
        ) : (
          <figure className="qrng-bloch-card">
            <div className="qrng-bloch-heading">
              <div>
                <span className="qrng-bloch-kicker">qubit register</span>
                <strong>Eight qubits · one sphere each</strong>
              </div>
            </div>
            <div className="qrng-bloch-plot-wrap">
              <span
                className={
                  sphereLoadError ? "qrng-bloch-error" : "qrng-bloch-loading"
                }
                role={sphereLoadError ? "alert" : undefined}
              >
                {sphereLoadError
                  ? "The 3D visualization could not load."
                  : "Loading 3D visualization…"}
              </span>
            </div>
            <figcaption className="qrng-bloch-caption">
              <span>North: |0⟩ · South: |1⟩</span>
              <a
                href="https://github.com/kherb27/Blochy"
                target="_blank"
                rel="noreferrer"
              >
                based on Blochy (MIT)
              </a>
            </figcaption>
          </figure>
        )}
        <p className="qrng-preview-note" id="qrng-preview-note">
          This is a fixed example bitstring for animation only. It does not
          submit a quantum job or generate entropy.
        </p>
        <span className="sr-only" aria-live="polite">
          {previewDescription}
        </span>
      </section>
    </>
  );
}

function copyButtonLabel(status: CopyStatus, idleLabel: string) {
  if (status === "copied") return "copied";
  if (status === "error") return "couldn't copy — select manually";
  return idleLabel;
}

function EmailDocument({
  statuses,
  copyAddress,
}: {
  statuses: Record<EmailType, CopyStatus>;
  copyAddress: (type: EmailType, address: string) => Promise<void>;
}) {
  const contacts: { type: EmailType; label: string; address: string }[] = [
    {
      type: "personal",
      label: "personal",
      address: "gaurav.ranganath@gmail.com",
    },
    { type: "work", label: "work", address: "gaurav@radical.vc" },
  ];

  return (
    <>
      <p className="document-eyebrow">contact / email</p>
      <h2>Contact</h2>
      <p className="document-lede">Choose the right inbox.</p>
      <div className="email-options">
        {contacts.map(({ type, label, address }, index) => (
          <section className="email-option" key={type}>
            <div className="email-option-heading">
              <span className="email-option-label">{label}</span>
              <span className="email-option-index" aria-hidden="true">
                0{index + 1}
              </span>
            </div>
            <a className="email-address" href={`mailto:${address}`}>
              {address}
            </a>
            <button
              type="button"
              className="email-copy"
              onClick={() => copyAddress(type, address)}
            >
              <span>{copyButtonLabel(statuses[type], "copy address")}</span>
              <span aria-hidden="true">
                {statuses[type] === "copied"
                  ? "✓"
                  : statuses[type] === "error"
                    ? "!"
                    : "＋"}
              </span>
            </button>
            <span className="sr-only" aria-live="polite">
              {statuses[type] === "copied"
                ? `${label} email address copied to clipboard.`
                : statuses[type] === "error"
                  ? `Couldn't copy the ${label} email address automatically. Please select and copy it manually.`
                  : ""}
            </span>
          </section>
        ))}
      </div>
    </>
  );
}

function fileContent(
  id: FileId,
  emailCopyStatuses: Record<EmailType, CopyStatus>,
  copyEmailAddress: (type: EmailType, address: string) => Promise<void>,
) {
  switch (id) {
    case "linkedin":
      return <LinkedInDocument />;
    case "quantumRng":
      return <QuantumRngDocument />;
    case "journal":
      return (
        <Suspense fallback={<p className="document-lede">Loading journal…</p>}>
          <JournalDocument />
        </Suspense>
      );
    case "email":
      return (
        <EmailDocument
          statuses={emailCopyStatuses}
          copyAddress={copyEmailAddress}
        />
      );
    default:
      return <AboutDocument />;
  }
}

export function PortfolioExplorer() {
  const [activeFileId, setActiveFileId] = useState<FileId | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<GroupId | null>(null);
  const [emailCopyStatuses, setEmailCopyStatuses] = useState<
    Record<EmailType, CopyStatus>
  >({
    personal: "idle",
    work: "idle",
  });

  const activeFile = activeFileId ? getFile(activeFileId) : null;
  const activeGroup = activeGroupId
    ? groups.find((group) => group.id === activeGroupId) ?? null
    : null;

  const returnToIndex = useCallback(() => {
    window.location.hash = "";
  }, []);

  useEffect(() => {
    function syncFileFromHistory() {
      const fileId = window.location.hash.slice(1);
      if (fileId.startsWith("journal/")) {
        setActiveFileId("journal");
        setActiveGroupId(null);
        return;
      }
      if (
        fileId === "about" ||
        fileId === "email" ||
        fileId === "quantumRng" ||
        fileId === "journal"
      ) {
        setActiveFileId(fileId);
        setActiveGroupId(null);
        return;
      }

      const group = groups.find((item) => item.id === fileId);
      setActiveFileId(null);
      setActiveGroupId(group?.id ?? null);
    }

    syncFileFromHistory();
    window.addEventListener("hashchange", syncFileFromHistory);
    return () => window.removeEventListener("hashchange", syncFileFromHistory);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && (activeFileId || activeGroupId)) {
        returnToIndex();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeFileId, activeGroupId, returnToIndex]);

  async function copyEmailAddress(type: EmailType, address: string) {
    const succeeded = await copyTextToClipboard(address);
    setEmailCopyStatuses((current) => ({
      ...current,
      [type]: succeeded ? "copied" : "error",
    }));
    window.setTimeout(
      () =>
        setEmailCopyStatuses((current) => ({
          ...current,
          [type]: "idle",
        })),
      1800,
    );
  }

  return (
    <main className="archive-shell">
      {!activeFile && !activeGroup && <PortfolioBackground />}
      <section className="vault" aria-label="r39 filesystem">
        <div className="vault-bar">
          <span className="vault-path">
            {activeFile || activeGroup ? (
              <>
                <a
                  className="vault-root-link"
                  href={indexHref}
                  aria-label="Return to index"
                >
                  ~/r39
                </a>
                <a
                  className="vault-current-path"
                  href={activeFile ? getParentPathHref(activeFile.id) : indexHref}
                >
                  {activeFile
                    ? activeFile.path.replace("~/r39", "")
                    : `/${activeGroup?.name}`}
                </a>
              </>
            ) : (
              <>
                <span aria-hidden="true">~</span>/r39
              </>
            )}
          </span>
          <span className="vault-kind">
            {activeFile
              ? activeFile.name.split(".").at(-1)
              : activeGroup
                ? "directory"
                : "index"}
          </span>
        </div>

        {activeFile ? (
          <article className="document-view">
            <div
              className={`document-body${
                activeFile.name.endsWith(".app") ? " document-body--app" : ""
              }`}
            >
              {fileContent(activeFile.id, emailCopyStatuses, copyEmailAddress)}
            </div>
          </article>
        ) : activeGroup ? (
          <article className="document-view directory-terminal">
            <div className="directory-view directory-view--terminal">
              <div className="listing-head" aria-hidden="true">
                <span>mode</span>
                <span>name</span>
                <span>data</span>
                <span />
              </div>
              {activeGroup.children.map((file) => {
                const rowContent = (
                  <>
                    <span className="entry-mode">{file.mode}</span>
                    <span className="entry-name">{file.name}</span>
                    <span className="entry-meta">{file.meta}</span>
                    <span className="entry-arrow" aria-hidden="true">
                      {file.href ? "↗" : "→"}
                    </span>
                  </>
                );

                return file.href ? (
                  <a
                    className="file-row"
                    href={file.href}
                    key={file.id}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${file.name}`}
                  >
                    {rowContent}
                  </a>
                ) : (
                  <a
                    className="file-row"
                    href={`#${file.id}`}
                    key={file.id}
                    aria-label={`Open ${file.name}`}
                  >
                    {rowContent}
                  </a>
                );
              })}
            </div>
          </article>
        ) : (
          <div className="directory-view">
            <div className="listing-head" aria-hidden="true">
              <span>mode</span>
              <span>name</span>
              <span>data</span>
              <span />
            </div>

            <a
              className="file-row"
              href={`#${aboutFile.id}`}
              aria-label={`Open ${aboutFile.name}`}
            >
              <span className="entry-mode">{aboutFile.mode}</span>
              <span className="entry-name">{aboutFile.name}</span>
              <span className="entry-meta">{aboutFile.meta}</span>
              <span className="entry-arrow" aria-hidden="true">
                →
              </span>
            </a>

            <a
              className="file-row"
              href={githubFile.href}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${githubFile.name}`}
            >
              <span className="entry-mode">{githubFile.mode}</span>
              <span className="entry-name">{githubFile.name}</span>
              <span className="entry-meta">{githubFile.meta}</span>
              <span className="entry-arrow" aria-hidden="true">
                ↗
              </span>
            </a>

            <a
              className="file-row"
              href={linkedinFile.href}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${linkedinFile.name}`}
            >
              <span className="entry-mode">{linkedinFile.mode}</span>
              <span className="entry-name">{linkedinFile.name}</span>
              <span className="entry-meta">{linkedinFile.meta}</span>
              <span className="entry-arrow" aria-hidden="true">
                ↗
              </span>
            </a>

            <a
              className="file-row"
              href={`#${emailFile.id}`}
              aria-label={`Open ${emailFile.name}`}
            >
              <span className="entry-mode">{emailFile.mode}</span>
              <span className="entry-name">{emailFile.name}</span>
              <span className="entry-meta">{emailFile.meta}</span>
              <span className="entry-arrow" aria-hidden="true">
                →
              </span>
            </a>

            {groups.map((group) => {
              return (
                <a
                  className="file-row folder-row"
                  key={group.id}
                  href={`#${group.id}`}
                >
                  <span className="entry-mode">drw</span>
                  <span className="entry-name">{group.name}</span>
                  <span className="entry-meta">{group.meta}</span>
                  <span className="entry-arrow" aria-hidden="true">
                    →
                  </span>
                </a>
              );
            })}
          </div>
        )}

        <div className="vault-footer" aria-hidden="true">
          <span>
            {activeFile
              ? activeFile.name
              : activeGroup
                ? `${activeGroup.meta} / ${activeGroup.name}`
                : `${4 + groups.length} items / ${files.length} files`}
          </span>
          <span className="vault-signal">
            <i />
            ready
          </span>
        </div>
      </section>

    </main>
  );
}
