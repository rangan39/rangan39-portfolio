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
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Play,
  RotateCcw,
} from "lucide-react";
import { PortfolioBackground } from "./portfolio-background";
import { journalEntries } from "../lib/journal";
import { latestQrngRun, qrngJournalSlug, type QrngRun } from "../lib/qrng";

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

function formatRunDate(isoTimestamp: string) {
  return new Date(isoTimestamp).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function toQubitBits(bitstring: string): QubitBits | null {
  if (!/^[01]{8}$/.test(bitstring)) return null;
  return bitstring.split("") as unknown as QubitBits;
}

// Inline link to an outside reference; opens in a new tab so visitors keep their place.
function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="qrng-ref" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

const qrngJournalEntry = journalEntries.find(
  (entry) => entry.slug === qrngJournalSlug,
);

function QuantumRngDocument() {
  const run = latestQrngRun;

  return (
    <>
      <p className="document-eyebrow">project / quantum entropy</p>
      <h2>Quantum RNG</h2>
      <p className="document-lede">
        Computers can&apos;t really pick a random number: they use{" "}
        <Ext href="https://en.wikipedia.org/wiki/Pseudorandom_number_generator">formulas that only look random</Ext>.
        A quantum computer can. Here&apos;s how, using real results from one
        of <Ext href="https://www.ibm.com/quantum">IBM&apos;s machines</Ext>.
      </p>
      {run && run.bits === 8 && run.bitstrings.length > 0 ? (
        <QuantumRngRun run={run} />
      ) : (
        <p className="qrng-preview-note">
          No 8-qubit hardware run has been recorded yet. Run{" "}
          <code>scripts/qrng/qrng.py --hardware --record</code> to add one.
        </p>
      )}
    </>
  );
}

type ReplayStep = {
  phase: QuantumPreviewPhase;
  revealedQubitCount: number;
  title: string;
  detail: string;
};

function buildStepSequence(bitstring: string): ReplayStep[] {
  const measureSteps = [...bitstring].map((bit, position) => ({
    phase: (position === 7 ? "complete" : "measurement") as QuantumPreviewPhase,
    revealedQubitCount: position + 1,
    // Bitstrings are most-significant first, so position 0 is qubit 7.
    title: `Measure q${7 - position}`,
    detail: `Its arrow snaps ${bit === "1" ? "down: it reads 1" : "up: it reads 0"}.`,
  }));
  return [
    {
      phase: "idle",
      revealedQubitCount: 0,
      title: "Start",
      detail: "Every arrow points up: each qubit is a definite 0.",
    },
    {
      phase: "hadamard",
      revealedQubitCount: 0,
      title: "Apply H",
      detail: "The H gate tips each arrow from the top onto the equator.",
    },
    {
      phase: "superposition",
      revealedQubitCount: 0,
      title: "Superposition",
      detail: "On its side, each qubit has an exact 50/50 chance of 0 or 1. Drag to look around.",
    },
    ...measureSteps,
  ];
}

function StepperBar({
  steps,
  index,
  onChange,
}: {
  steps: ReplayStep[];
  index: number;
  onChange: (index: number) => void;
}) {
  const step = steps[index];
  return (
    <div className="qrng-stepper">
      <button
        type="button"
        onClick={() => onChange(index - 1)}
        disabled={index === 0}
        aria-label="Previous step"
      >
        <ChevronLeft aria-hidden="true" size={16} strokeWidth={1.75} />
      </button>
      <div className="qrng-stepper-text" aria-live="polite">
        <span>
          {index + 1} / {steps.length} · {step.title}
        </span>
        <p>{step.detail}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(index + 1)}
        disabled={index === steps.length - 1}
        aria-label="Next step"
      >
        <ChevronRight aria-hidden="true" size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}

const placeValues = [128, 64, 32, 16, 8, 4, 2, 1] as const;

function QuantumRngRun({ run }: { run: QrngRun }) {
  const [shotIndex, setShotIndex] = useState<number | null>(null);
  const [phase, setPhase] = useState<QuantumPreviewPhase>("idle");
  const [revealedQubitCount, setRevealedQubitCount] = useState(0);
  const [BlochSphereView, setBlochSphereView] =
    useState<ComponentType<BlochSphereProps> | null>(null);
  const [sphereLoadError, setSphereLoadError] = useState(false);
  const [isStepMode, setIsStepMode] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const shotBitstring = run.bitstrings[shotIndex ?? 0];
  const shotBits = toQubitBits(shotBitstring) ?? toQubitBits("00000000")!;
  const isLanded = phase === "complete" && shotIndex !== null;
  const isFlipping = phase !== "idle" && phase !== "complete";
  const shotInteger = parseInt(shotBitstring, 2);
  const runDate = formatRunDate(run.recordedAt);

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
    // In step mode the visitor advances the stages, so nothing runs on a timer.
    if (isStepMode || phase === "idle" || phase === "complete") return;

    if (phase === "measurement") {
      const nextRevealedCount = revealedQubitCount + 1;
      const timeout = window.setTimeout(() => {
        setRevealedQubitCount(nextRevealedCount);
        if (nextRevealedCount === shotBits.length) setPhase("complete");
      }, 140);
      return () => window.clearTimeout(timeout);
    }

    const nextPhase = phase === "hadamard" ? "superposition" : "measurement";
    const timeout = window.setTimeout(
      () => setPhase(nextPhase),
      phase === "hadamard" ? 850 : 1300,
    );
    return () => window.clearTimeout(timeout);
  }, [isStepMode, phase, revealedQubitCount, shotBits.length]);

  const flipStatus = {
    idle: "All 8 arrows point up: every qubit is a definite 0.",
    hadamard: "Applying the H gate: tipping each arrow onto its side…",
    superposition: "Each qubit now has an equal chance of 0 or 1.",
    measurement: "Measuring: each arrow snaps up (0) or down (1)…",
    complete: "Measured. Every bit came from a real quantum computer, ibm_fez.",
  }[phase];

  const stepSequence = buildStepSequence(shotBitstring);
  const goToStep = (index: number) => {
    const step = stepSequence[index];
    setStepIndex(index);
    setPhase(step.phase);
    setRevealedQubitCount(step.revealedQubitCount);
  };
  // Chooses which recorded result to show; the bits themselves were measured
  // on hardware, not generated here.
  const pickRecordedShot = () =>
    setShotIndex(Math.floor(Math.random() * run.bitstrings.length));

  const isPlaying = isFlipping && !isStepMode;
  const resetToStart = () => {
    setPhase("idle");
    setRevealedQubitCount(0);
    setStepIndex(0);
  };
  const startPlaying = () => {
    setIsStepMode(false);
    pickRecordedShot();
    setStepIndex(0);
    setRevealedQubitCount(0);
    setPhase("hadamard");
  };
  // Switching into step mode always starts over from all-zero qubits with a
  // fresh recorded result, so the visitor walks through it from the start.
  const startStepping = () => {
    setIsStepMode(true);
    pickRecordedShot();
    resetToStart();
  };

  const modeSwitch = (
    <div className="qrng-mode" role="group" aria-label="Replay a result">
      <button
        type="button"
        aria-pressed={!isStepMode}
        className={!isStepMode ? "is-active" : undefined}
        onClick={startPlaying}
        disabled={isPlaying}
      >
        <Play aria-hidden="true" size={13} strokeWidth={1.75} />
        {isPlaying ? "playing…" : "play"}
      </button>
      <button
        type="button"
        aria-pressed={isStepMode}
        className={isStepMode ? "is-active" : undefined}
        onClick={startStepping}
      >
        <Footprints aria-hidden="true" size={13} strokeWidth={1.75} />
        step through
      </button>
    </div>
  );

  const measureButton = (
    <button
      type="button"
      className="qrng-flip-button"
      onClick={resetToStart}
      disabled={phase === "idle"}
    >
      <RotateCcw aria-hidden="true" size={15} strokeWidth={1.75} />
      reset
    </button>
  );

  const stepperBar = isStepMode ? (
    <StepperBar steps={stepSequence} index={stepIndex} onChange={goToStep} />
  ) : null;

  const isBitShown = (position: number) =>
    isLanded || (phase === "measurement" && position < revealedQubitCount);
  const litValues = placeValues.filter(
    (_, position) => isLanded && shotBitstring[position] === "1",
  );

  return (
    <div className="qrng-story">
      <section className="qrng-step" aria-labelledby="qrng-step-circuit">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 01</span>
          <div>
            <h3 id="qrng-step-circuit">Design the Circuit</h3>
            <p>
              A quantum program is called a{" "}
              <strong><Ext href="https://en.wikipedia.org/wiki/Quantum_circuit">circuit</Ext></strong>. Read it left to
              right, like time passing. Each line is one{" "}
              <Ext href="https://en.wikipedia.org/wiki/Qubit">qubit</Ext>, and every qubit starts at 0. It goes
              through an{" "}
              <strong><Ext href="https://en.wikipedia.org/wiki/Quantum_logic_gate#Hadamard_gate">H gate</Ext></strong>,
              which puts it in a 50/50{" "}
              <Ext href="https://en.wikipedia.org/wiki/Quantum_superposition">superposition</Ext>, and then a{" "}
              <Ext href="https://en.wikipedia.org/wiki/Measurement_in_quantum_mechanics">measurement</Ext> (the meter
              symbol), which turns it into a plain 0 or 1. The
              qubits never interact, so this is eight separate measurements
              that together make one 8-bit number. The dashed line is just a
              divider; it doesn&apos;t do anything.
            </p>
          </div>
        </div>
        <QuantumCircuitDiagram
          phase={phase}
          bitstring={shotBitstring}
          isBitShown={isBitShown}
          controls={
            <div className="qrng-bloch-heading">
              {modeSwitch}
              {measureButton}
            </div>
          }
          toolbar={stepperBar}
        />
      </section>

      <section className="qrng-step" aria-labelledby="qrng-step-hardware">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 02</span>
          <div>
            <h3 id="qrng-step-hardware">Run It on Real Hardware</h3>
            <p>
              The circuit is written in{" "}
              <strong><Ext href="https://www.ibm.com/quantum/qiskit">Qiskit</Ext></strong>,
              IBM&apos;s Python toolkit for quantum computers. Three lines build it; three
              more send it to a real machine. The quantum computer ran it once,
              on one day, and this page replays those results. Nothing on this
              page is live.
            </p>
          </div>
        </div>
        <pre className="qrng-code">
          <code>
            <span className="qrng-code-comment"># build the circuit</span>
            {"\n"}circuit = QuantumCircuit(8)
            {"\n"}circuit.h(range(8))
            {"\n"}circuit.measure_all()
            {"\n\n"}
            <span className="qrng-code-comment">
              # send it to the least busy real IBM machine
            </span>
            {"\n"}backend = service.least_busy(simulator=False)
            {"\n"}compiled = generate_preset_pass_manager(backend=backend).run(circuit)
            {"\n"}job = SamplerV2(mode=backend).run([compiled], shots=
            {run.shots})
          </code>
        </pre>
        <ol className="qrng-pipeline" aria-label="What happens to the circuit">
          {hardwarePipeline(run).map(({ label, description }, index) => (
            <li key={label}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{label}</strong>
              <small>{description}</small>
            </li>
          ))}
        </ol>
        <dl className="qrng-receipt">
          <div>
            <dt>machine</dt>
            <dd>
              IBM Quantum ·{" "}
              <Ext href="https://quantum.cloud.ibm.com/docs/en/ibm-quantum-compute/processor-types">
                {run.backend}
              </Ext>
            </dd>
          </div>
          <div>
            <dt>job id</dt>
            <dd>{run.jobId}</dd>
          </div>
          <div>
            <dt>ran on</dt>
            <dd>{runDate}</dd>
          </div>
          <div>
            <dt>runs</dt>
            <dd>{run.shots.toLocaleString("en-US")}</dd>
          </div>
        </dl>
        <p className="qrng-preview-note">
          Full script:{" "}
          <a
            href="https://github.com/rangan39/rangan39-portfolio/blob/main/scripts/qrng/qrng.py"
            target="_blank"
            rel="noreferrer"
          >
            scripts/qrng/qrng.py
          </a>
        </p>
      </section>

      <section className="qrng-step" aria-labelledby="qrng-step-flip">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 03</span>
          <div>
            <h3 id="qrng-step-flip">Replay a Result</h3>
            <p>
              Pick one of the {run.shots.toLocaleString("en-US")} results{" "}
              {run.backend} recorded and watch how it came out. A qubit is the
              quantum version of a bit. Each arrow below is one qubit, drawn
              on a <Ext href="https://en.wikipedia.org/wiki/Bloch_sphere">Bloch sphere</Ext>: pointing up means 0,
              pointing down means 1. A gate called{" "}
              <strong>H</strong> tips the arrow onto its side, where it&apos;s
              genuinely undecided, with an exact 50/50 chance of either.
              Measuring it makes it snap up or down, and nothing decides which
              until that moment.
            </p>
          </div>
        </div>
        <span className="sr-only" aria-live="polite">
          {flipStatus}
        </span>
        {BlochSphereView ? (
          <BlochSphereView
            phase={phase}
            bits={shotBits}
            revealedQubitCount={revealedQubitCount}
            headerStart={modeSwitch}
            headerAction={measureButton}
            toolbar={stepperBar}
          />
        ) : (
          <figure className="qrng-bloch-card">
            <div className="qrng-bloch-heading">
              <div>
                <span className="qrng-bloch-kicker">8 qubits</span>
              </div>
              {measureButton}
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
          </figure>
        )}
        <div className="qrng-read">
          <p className="qrng-label">reading the result</p>
          <p className="qrng-read-text">
            This is <Ext href="https://en.wikipedia.org/wiki/Binary_number">binary</Ext>: each position is worth
            double the one to its right. Add up the
            positions that came out 1, and the eight bits become one number
            from 0 to 255.
          </p>
        <div className="qrng-decode" aria-label="Bits, place values and total">
          <div className="qrng-decode-row qrng-decode-qubits" aria-hidden="true">
            <span>qubit</span>
            {placeValues.map((value, position) => (
              <span key={value}>q{7 - position}</span>
            ))}
            <span />
          </div>
          <div className="qrng-decode-row qrng-decode-bits">
            <span>bit</span>
            {placeValues.map((value, position) => {
              const shown = isBitShown(position);
              const bit = shotBitstring[position];
              return (
                <strong
                  key={value}
                  className={shown ? (bit === "1" ? "is-one" : "is-zero") : undefined}
                >
                  {shown ? bit : "·"}
                </strong>
              );
            })}
            <span />
          </div>
          <div className="qrng-decode-row qrng-decode-values">
            <span>worth</span>
            {placeValues.map((value, position) => {
              const lit = isBitShown(position) && shotBitstring[position] === "1";
              return (
                <span key={value} className={lit ? "is-lit" : undefined}>
                  {value}
                </span>
              );
            })}
            <span className="qrng-decode-total-label">total</span>
          </div>
          <div className="qrng-decode-row qrng-decode-sum">
            <span>adds</span>
            {placeValues.map((value, position) => {
              const shown = isBitShown(position);
              const lit = shown && shotBitstring[position] === "1";
              return (
                <span key={value} className={lit ? "is-lit" : undefined}>
                  {lit ? `+${value}` : shown ? "—" : ""}
                </span>
              );
            })}
            <strong className="qrng-decode-total" aria-live="polite">
              {isLanded ? shotInteger : "—"}
            </strong>
          </div>
        </div>
        <p className="qrng-sum">
          {isLanded
            ? litValues.length > 1
              ? `${litValues.join(" + ")} = ${shotInteger}`
              : litValues.length === 1
                ? `Only one position is 1, so the number is ${shotInteger}.`
                : "No positions are 1, so the number is 0."
            : "Press play or step through to see a result's number."}
        </p>
        </div>
      </section>

      <section className="qrng-step" aria-labelledby="qrng-step-check">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 04</span>
          <div>
            <h3 id="qrng-step-check">Check: Is It Actually Fair?</h3>
            <p>
              One number can&apos;t prove anything, so I ran the circuit{" "}
              {run.shots.toLocaleString("en-US")} times on {run.backend}. A
              fair coin should come up 1 about half the time, give or take a
              little luck. The shaded band is that normal range of luck: two{" "}
              <Ext href="https://en.wikipedia.org/wiki/Standard_deviation">standard deviations</Ext> either side of
              50%.
            </p>
          </div>
        </div>
        <QubitFairnessChart run={run} />
        <p className="qrng-check-note">
          A second test, the{" "}
          <Ext href="https://en.wikipedia.org/wiki/Pearson%27s_chi-squared_test">chi-squared test</Ext>, looks at
          whole numbers instead of single qubits: across
          all 256 possible values, did each come up about equally often? It
          scored {run.stats.chiSquared}, where a perfectly fair generator
          averages {run.stats.degreesOfFreedom}, so the numbers as a whole look
          random. That test is too coarse to notice one slightly tilted qubit,
          which is why the chart above checks each qubit on its own.
        </p>
      </section>

      <footer className="qrng-footer">
        <a className="qrng-footer-card" href={`#journal/${qrngJournalSlug}`}>
          <span className="qrng-label">journal · the full story</span>
          <strong>{qrngJournalEntry?.title ?? "Read the write-up"}</strong>
          {qrngJournalEntry && <p>{qrngJournalEntry.summary}</p>}
          <span className="qrng-footer-cta">
            read the write-up
            <ArrowRight aria-hidden="true" size={14} strokeWidth={1.75} />
          </span>
        </a>
        <a
          className="qrng-footer-card is-secondary"
          href="https://github.com/rangan39/rangan39-portfolio/blob/main/scripts/qrng/qrng.py"
          target="_blank"
          rel="noreferrer"
        >
          <span className="qrng-label">code</span>
          <strong>scripts/qrng/qrng.py</strong>
          <p>The Qiskit script that ran the circuit and recorded these results.</p>
          <span className="qrng-footer-cta">
            view on github
            <ArrowUpRight aria-hidden="true" size={14} strokeWidth={1.75} />
          </span>
        </a>
      </footer>
    </div>
  );
}

function hardwarePipeline(run: QrngRun) {
  return [
    { label: "Write", description: "Build the circuit in Python" },
    {
      label: "Compile",
      description: `Rewrite it for the chip's own gates and wiring (depth ${run.transpiledDepth})`,
    },
    { label: "Queue", description: "Wait in line at IBM's data center" },
    {
      label: "Run",
      description: `Execute it ${run.shots.toLocaleString("en-US")} times on ${run.backend}`,
    },
    { label: "Record", description: "Save every result for this page" },
  ];
}

const circuitRowGap = 34;
const circuitTop = 24;
const circuitColumns = { label: 8, start: 78, hadamard: 160, barrier: 230, measure: 310, end: 520 };

function QuantumCircuitDiagram({
  phase,
  bitstring,
  isBitShown,
  controls,
  toolbar,
}: {
  phase: QuantumPreviewPhase;
  bitstring: string;
  isBitShown: (position: number) => boolean;
  controls?: ReactNode;
  toolbar?: ReactNode;
}) {
  const qubits = [0, 1, 2, 3, 4, 5, 6, 7];
  const height = circuitTop + qubits.length * circuitRowGap + 46;
  const classicalY = circuitTop + qubits.length * circuitRowGap + 10;
  const hadamardActive = phase === "hadamard" || phase === "superposition";
  const measureActive = phase === "measurement";

  return (
    <figure className="qrng-circuit">
      {controls}
      {toolbar}
      <div className="qrng-circuit-plot">
      <svg
        viewBox={`0 0 560 ${height}`}
        role="img"
        aria-label="Circuit: each of 8 qubits starts at 0, goes through an H gate, then is measured into one of 8 classical bits."
      >
        <rect
          className={`qrng-circuit-highlight${hadamardActive ? " is-active" : ""}`}
          x={circuitColumns.hadamard - 24}
          y={circuitTop - 18}
          width={48}
          height={qubits.length * circuitRowGap + 4}
        />
        <rect
          className={`qrng-circuit-highlight${measureActive ? " is-active" : ""}`}
          x={circuitColumns.measure - 24}
          y={circuitTop - 18}
          width={48}
          height={qubits.length * circuitRowGap + 4}
        />
        {qubits.map((qubit) => {
          const y = circuitTop + qubit * circuitRowGap;
          // Bitstrings are most-significant first, so qubit 0 is the last character.
          const position = 7 - qubit;
          const shown = isBitShown(position);
          return (
            <g key={qubit}>
              <text className="qrng-circuit-label" x={circuitColumns.label} y={y + 4}>
                q[{qubit}]
              </text>
              <text className="qrng-circuit-ket" x={circuitColumns.start - 30} y={y + 4}>
                |0⟩
              </text>
              <line className="qrng-circuit-wire" x1={circuitColumns.start} x2={circuitColumns.measure + 14} y1={y} y2={y} />
              <rect className="qrng-circuit-gate" x={circuitColumns.hadamard - 13} y={y - 13} width={26} height={26} />
              <text className="qrng-circuit-gate-text" x={circuitColumns.hadamard} y={y + 4}>
                H
              </text>
              <rect className="qrng-circuit-gate is-measure" x={circuitColumns.measure - 13} y={y - 13} width={26} height={26} />
              <path
                className="qrng-circuit-meter"
                d={`M ${circuitColumns.measure - 8} ${y + 5} A 8 8 0 0 1 ${circuitColumns.measure + 8} ${y + 5} M ${circuitColumns.measure} ${y + 5} L ${circuitColumns.measure + 6} ${y - 6}`}
              />
              <line
                className="qrng-circuit-classical"
                x1={circuitColumns.measure + 13}
                x2={circuitColumns.end - 40}
                y1={y}
                y2={y}
              />
              <text className="qrng-circuit-result-label" x={circuitColumns.end - 32} y={y + 4}>
                bit {qubit}
              </text>
              <text
                className={`qrng-circuit-result${
                  shown ? (bitstring[position] === "1" ? " is-one" : " is-zero") : ""
                }`}
                x={circuitColumns.end + 22}
                y={y + 4}
              >
                {shown ? bitstring[position] : "·"}
              </text>
            </g>
          );
        })}
        <line
          className="qrng-circuit-barrier"
          x1={circuitColumns.barrier}
          x2={circuitColumns.barrier}
          y1={circuitTop - 16}
          y2={circuitTop + 7 * circuitRowGap + 16}
        />
        <text className="qrng-circuit-column" x={circuitColumns.start - 30} y={classicalY + 14}>
          start
        </text>
        <text className="qrng-circuit-column" x={circuitColumns.hadamard} y={classicalY + 14} textAnchor="middle">
          ① H gate
        </text>
        <text className="qrng-circuit-column" x={circuitColumns.measure} y={classicalY + 14} textAnchor="middle">
          ② measure
        </text>
        <text className="qrng-circuit-column" x={circuitColumns.end - 32} y={classicalY + 14}>
          ③ result
        </text>
      </svg>
      </div>
    </figure>
  );
}

// Visible range of the chart, as a share of 1s. Real deviations are a few
// percent, so a 0–100% scale would make every bar look identical.
const chartMin = 0.45;
const chartMax = 0.55;
const toChartPercent = (fraction: number) =>
  ((Math.min(Math.max(fraction, chartMin), chartMax) - chartMin) /
    (chartMax - chartMin)) *
  100;

function QubitFairnessChart({ run }: { run: QrngRun }) {
  const { onesFractionByQubit, fairCoinStdError } = run.stats;
  // Two standard errors either side of 50% covers ~95% of fair-coin luck.
  const bandLow = toChartPercent(0.5 - 2 * fairCoinStdError);
  const bandHigh = toChartPercent(0.5 + 2 * fairCoinStdError);
  const middle = toChartPercent(0.5);
  const qubits = onesFractionByQubit.map((fraction, qubit) => ({
    qubit,
    fraction,
    sigmas: (fraction - 0.5) / fairCoinStdError,
  }));
  const mostBiased = qubits.reduce((worst, current) =>
    Math.abs(current.sigmas) > Math.abs(worst.sigmas) ? current : worst,
  );
  const hasOutlier = Math.abs(mostBiased.sigmas) > 3;
  const otherOutside = qubits
    .filter(
      ({ qubit, sigmas }) => qubit !== mostBiased.qubit && Math.abs(sigmas) > 2,
    )
    .map(({ qubit }) => qubit);

  return (
    <figure className="qrng-fairness">
      <div className="qrng-fairness-axis" aria-hidden="true">
        <span />
        <span className="qrng-fairness-scale">
          <span style={{ left: "0%" }}>45%</span>
          <span style={{ left: `${middle}%` }}>50%</span>
          <span style={{ left: "100%" }}>55%</span>
        </span>
        <span />
      </div>
      <ol>
        {qubits.map(({ qubit, fraction, sigmas }) => {
          const isOutside = Math.abs(sigmas) > 2;
          const position = toChartPercent(fraction);
          return (
            <li
              key={qubit}
              className={isOutside ? "is-outside" : undefined}
              aria-label={`Qubit ${qubit}: ${(fraction * 100).toFixed(1)}% ones, ${
                isOutside ? "outside" : "within"
              } the normal range of luck`}
            >
              <span>qubit {qubit}</span>
              <span className="qrng-fairness-track" aria-hidden="true">
                <span
                  className="qrng-fairness-band"
                  style={{ left: `${bandLow}%`, width: `${bandHigh - bandLow}%` }}
                />
                <span
                  className="qrng-fairness-mid"
                  style={{ left: `${middle}%` }}
                />
                <span
                  className="qrng-fairness-dot"
                  style={{ left: `${position}%` }}
                />
              </span>
              <strong>{(fraction * 100).toFixed(1)}%</strong>
            </li>
          );
        })}
      </ol>
      <figcaption>
        {hasOutlier ? (
          <>
            Most qubits land inside the band, like fair coins.{" "}
            <strong>Qubit {mostBiased.qubit}</strong> came out 1{" "}
            {(mostBiased.fraction * 100).toFixed(1)}% of the time, far enough
            from 50% that luck is very unlikely to explain it. It&apos;s a sign
            of small imperfections in the hardware.{" "}
            {otherOutside.length > 0 &&
              `Qubit ${otherOutside.join(" and ")} ${
                otherOutside.length === 1 ? "also sits" : "also sit"
              } just outside the band. `}
            <a href={`#journal/${qrngJournalSlug}`}>Why does this happen? →</a>
          </>
        ) : (
          "Every qubit lands inside the band, just like a fair coin would."
        )}
      </figcaption>
    </figure>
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
