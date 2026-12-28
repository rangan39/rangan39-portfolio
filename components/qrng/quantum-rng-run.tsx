"use client";

import { useEffect, useState, type ComponentType } from "react";
import { type BlochSphereProps } from "./bloch-sphere";
import { ArrowUpRight, ChevronLeft, ChevronRight, Footprints, Play, RotateCcw } from "lucide-react";
import { type QrngRun } from "../../lib/qrng";
import { type QuantumPreviewPhase, formatRunDate, toQubitBits, Ext } from "./shared";
import { QuantumCircuitDiagram } from "./circuit-diagram";
import { BiasCheck, BiasSource, UniformityCheck } from "./bias-check";
import { BiasFix } from "./bias-fix";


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
      title: "Apply the Hadamard gate",
      detail: "The Hadamard gate tips each arrow from the top onto the equator.",
    },
    {
      phase: "superposition",
      revealedQubitCount: 0,
      title: "Superposition",
      detail: "On its side, each qubit ideally has a 50/50 chance of 0 or 1. Drag to look around.",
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

export function QuantumRngRun({ runs }: { runs: QrngRun[] }) {
  const [backend, setBackend] = useState(runs[0].backend);
  const run = runs.find((candidate) => candidate.backend === backend) ?? runs[0];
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
    hadamard: "Applying the Hadamard gate: tipping each arrow onto its side…",
    superposition: "Each qubit now ideally has an equal chance of 0 or 1.",
    measurement: "Measuring: each arrow snaps up (0) or down (1)…",
    complete: `Measured. Every bit came from a real quantum computer, ${run.backend}.`,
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
  const machinePicker =
    runs.length > 1 ? (
      <div className="qrng-machine-picker">
        <span className="qrng-label">choose a machine</span>
        <div className="qrng-mode" role="group" aria-label="Quantum computer">
          {runs.map((candidate) => (
            <button
              key={candidate.backend}
              type="button"
              aria-pressed={candidate.backend === run.backend}
              className={candidate.backend === run.backend ? "is-active" : undefined}
              onClick={() => {
                if (candidate.backend === run.backend) return;
                // A new machine means new results: start over from all-zero qubits.
                setBackend(candidate.backend);
                setShotIndex(null);
                setIsStepMode(false);
                resetToStart();
              }}
            >
              {candidate.backend}
            </button>
          ))}
        </div>
      </div>
    ) : null;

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
              through a{" "}
              <strong><Ext href="https://en.wikipedia.org/wiki/Quantum_logic_gate#Hadamard_gate">Hadamard gate</Ext></strong>{" "}
              (the <strong>H</strong> box),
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
              IBM&apos;s Python toolkit for quantum computers. A laptop simulator
              can run it too, but a simulator picks its 0s and 1s with an
              ordinary formula, which is the very thing this is meant to avoid.
              So three lines build the circuit, and three more send it to a real
              machine. I ran the same circuit once on{" "}
              {runs.length > 1 ? `each of ${runs.length} IBM machines` : run.backend},
              and this page replays those results. Nothing on this page is
              live.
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
              # send it to a real IBM machine
            </span>
            {"\n"}backend = service.backend({`"${run.backend}"`})
            {"\n"}compiled = generate_preset_pass_manager(backend=backend).run(circuit)
            {"\n"}job = SamplerV2(mode=backend).run([compiled], shots=
            {run.shots})
          </code>
        </pre>
        <ol className="qrng-pipeline" aria-label="What happens to the circuit">
          {hardwarePipeline(run, runs.length).map(({ label, description }, index) => (
            <li key={label}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{label}</strong>
              <small>{description}</small>
            </li>
          ))}
        </ol>
        <div className="qrng-receipts">
          <table>
            <thead>
              <tr>
                <th scope="col">machine</th>
                <th scope="col">job id</th>
                <th scope="col">ran on</th>
                <th scope="col">runs</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((candidate) => (
                <tr key={candidate.jobId}>
                  <td>
                    <Ext href="https://quantum.cloud.ibm.com/docs/en/ibm-quantum-compute/processor-types">
                      {candidate.backend}
                    </Ext>
                  </td>
                  <td>{candidate.jobId}</td>
                  <td>{formatRunDate(candidate.recordedAt)}</td>
                  <td>{candidate.shots.toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
              Pick a machine, then replay one of the{" "}
              {run.shots.toLocaleString("en-US")} results it recorded and watch
              how it came out. A qubit is the
              quantum version of a bit. Each arrow below is one qubit, drawn
              on a <Ext href="https://en.wikipedia.org/wiki/Bloch_sphere">Bloch sphere</Ext>: pointing up means 0,
              pointing down means 1. The <strong>Hadamard gate</strong> tips
              the arrow onto its side, where, ideally,
              it has a 50/50 chance of either. Measuring it makes it snap up
              or down, and in standard quantum mechanics the outcome isn&apos;t
              set until that moment.
            </p>
          </div>
        </div>
        {machinePicker}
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
            <h3 id="qrng-step-check">Check: Is Each Qubit Unbiased?</h3>
            <p>
              If a qubit is unbiased, it should come out 1 about half the
              time, like a fair coin. One result can&apos;t show that, so I ran
              the circuit {run.shots.toLocaleString("en-US")} times on{" "}
              {runs.length > 1 ? `each of ${runs.length} machines` : run.backend}{" "}
              and counted.
            </p>
          </div>
        </div>
        <BiasCheck runs={runs} />
      </section>

      <section className="qrng-step" aria-labelledby="qrng-step-numbers">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 05</span>
          <div>
            <h3 id="qrng-step-numbers">Check: Are the Numbers Uniform?</h3>
            <p>
              Step 4 checked each qubit on its own. This checks the finished
              numbers. There are 256 possible numbers (0 to 255), so in{" "}
              {run.shots.toLocaleString("en-US")} runs each should come up about{" "}
              {Math.round(run.shots / 256)} times. Not exactly, since luck
              bounces the counts around, but none should be wildly over or
              under.
            </p>
          </div>
        </div>
        <UniformityCheck runs={runs} />
      </section>

      <section className="qrng-step" aria-labelledby="qrng-step-source">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 06</span>
          <div>
            <h3 id="qrng-step-source">Where Does the Bias Come From?</h3>
            <p>
              The physics is still random; the bias comes from the machine.
              Two things can push a qubit off 50/50:
            </p>
          </div>
        </div>
        <BiasSource runs={runs} />
      </section>

      <section className="qrng-step" aria-labelledby="qrng-step-fix">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 07</span>
          <div>
            <h3 id="qrng-step-fix">Remove the Bias</h3>
            <p>
              A biased qubit can still give unbiased bits with a trick
              from 1951, the{" "}
              <Ext href="https://en.wikipedia.org/wiki/Randomness_extractor#Von_Neumann_extractor">von Neumann extractor</Ext>
              . Take a qubit&apos;s results two at a time. If the pair is{" "}
              <code>01</code>, write down 0. If it&apos;s <code>10</code>,
              write down 1. If it&apos;s <code>00</code> or <code>11</code>,
              throw it away. Even if 1s are more common, <code>01</code> and{" "}
              <code>10</code> are equally likely as long as each result is
              independent of the one before, so the output is unbiased under that
              assumption.
            </p>
          </div>
        </div>
        <BiasFix runs={runs} />
      </section>

      <section className="qrng-step" aria-labelledby="qrng-step-uses">
        <div className="qrng-step-heading">
          <span className="qrng-step-number">step 08</span>
          <div>
            <h3 id="qrng-step-uses">What It&apos;s Good For</h3>
            <p>
              The randomness itself is real, but a random number from a cloud
              quantum computer is rarely the most useful thing here. What the
              experiment measures is.
            </p>
          </div>
        </div>
        <div className="qrng-uses qrng-check">
          <p className="qrng-label">where it helps</p>
          <ul className="qrng-check-note">
            <li>
              <strong>Checking hardware.</strong> With just one gate and a
              measurement, the results mostly reflect state preparation and
              readout, which most quantum programs rely on. Running
              this before choosing a machine, or daily on the same one, shows
              which qubits are biased and whether that drifts.
            </li>
            <li>
              <strong>Public randomness.</strong> Some jobs need random numbers
              everyone can see but nobody could have rigged: lottery draws,
              picking which records get audited, assigning people in a trial.
              The{" "}
              <Ext href="https://csrc.nist.gov/projects/interoperable-randomness-beacons">NIST randomness beacon</Ext>{" "}
              publishes numbers for exactly this. These runs come with job IDs
              and timestamps, but you still have to trust IBM and me. Removing
              that trust is what{" "}
              <strong>certified randomness</strong> does: a 2025 experiment by
              Quantinuum and JPMorgan used a quantum computer to produce random
              numbers that can be checked mathematically, not taken on faith.
            </li>
            <li>
              <strong>Judging quantum randomness claims.</strong> The checks on
              this page (bias per bit, uniformity of the numbers, the cost of
              cleaning up) are the same questions to ask of any product sold as
              &ldquo;quantum random.&rdquo;
            </li>
          </ul>
          <p className="qrng-label">where it doesn&apos;t</p>
          <ul className="qrng-check-note">
            <li>
              <strong>Passwords and encryption keys.</strong> Keys need to be
              secret, not just unpredictable. These bits passed through
              IBM&apos;s systems and are now published on this page.
            </li>
            <li>
              <strong>Everyday randomness.</strong> Your computer&apos;s own
              generator is already unpredictable enough for nearly everything,
              and far faster: one unbiased bit here cost a trip through a queue at
              IBM&apos;s data center.
            </li>
          </ul>
          <p className="qrng-check-note">
            <strong>Next:</strong> rerun on another day to see whether the biases
            from step 4 are still there, compare each bias against IBM&apos;s published
            calibration data for that day, and try a stronger extractor than von
            Neumann&apos;s.
          </p>
        </div>
      </section>

      <footer className="qrng-footer">
        <a
          className="qrng-footer-card"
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

function hardwarePipeline(run: QrngRun, machineCount: number) {
  return [
    { label: "Write", description: "Build the circuit in Python" },
    {
      label: "Compile",
      description: `Rewrite it for the chip's own gates and wiring (depth ${run.transpiledDepth})`,
    },
    { label: "Queue", description: "Wait in line at IBM's data center" },
    {
      label: "Run",
      description:
        machineCount > 1
          ? `Execute it ${run.shots.toLocaleString("en-US")} times on each of ${machineCount} machines`
          : `Execute it ${run.shots.toLocaleString("en-US")} times on ${run.backend}`,
    },
    { label: "Record", description: "Save every result for this page" },
  ];
}
