"use client";

import { useState } from "react";
import { type QrngRun } from "../../lib/qrng";
import { percent } from "./shared";
import { FairnessDotChart } from "./fairness";

type CleanedQubit = { fraction: number; kept: number; sigmas: number };

// Von Neumann extractor on one qubit's results, in the order they were measured:
// pair consecutive shots; 10 -> 1, 01 -> 0, 00 and 11 are discarded.
function vonNeumann(bits: number[]) {
  const output: number[] = [];
  for (let index = 0; index + 1 < bits.length; index += 2) {
    if (bits[index] !== bits[index + 1]) output.push(bits[index]);
  }
  return output;
}

const qubitStream = (run: QrngRun, qubit: number) =>
  // Bitstrings are most-significant first, so qubit q is character 7 - q.
  run.bitstrings.map((bitstring) => (bitstring[7 - qubit] === "1" ? 1 : 0));

function cleanRun(run: QrngRun): CleanedQubit[] {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((qubit) => {
    const output = vonNeumann(qubitStream(run, qubit));
    const fraction = output.reduce((sum, bit) => sum + bit, 0) / output.length;
    return {
      fraction,
      kept: output.length,
      sigmas: (fraction - 0.5) / Math.sqrt(0.25 / output.length),
    };
  });
}

export function TiltFix({ runs }: { runs: QrngRun[] }) {
  const [showCleaned, setShowCleaned] = useState(true);
  const cleaned = runs.map((run) => ({ run, qubits: cleanRun(run) }));

  // Demo on the most tilted qubit across all machines.
  const worst = runs
    .flatMap((run) =>
      run.stats.onesFractionByQubit.map((fraction, qubit) => ({
        run,
        qubit,
        fraction,
        sigmas: (fraction - 0.5) / run.stats.fairCoinStdError,
      })),
    )
    .reduce((most, cell) => (Math.abs(cell.sigmas) > Math.abs(most.sigmas) ? cell : most));
  const demoBits = qubitStream(worst.run, worst.qubit).slice(0, 32);
  const demoPairs = Array.from({ length: demoBits.length / 2 }, (_, index) => [
    demoBits[2 * index],
    demoBits[2 * index + 1],
  ]);
  const demoOutput = demoPairs.filter(([first, second]) => first !== second);
  const worstCleaned = cleaned.find(({ run }) => run === worst.run)!.qubits[worst.qubit];

  const totalBits = runs.reduce((sum, run) => sum + run.shots * 8, 0);
  const totalKept = cleaned.reduce(
    (sum, { qubits }) => sum + qubits.reduce((qubitSum, qubit) => qubitSum + qubit.kept, 0),
    0,
  );
  const worstAfter = Math.max(
    ...cleaned.flatMap(({ qubits }) => qubits.map((qubit) => Math.abs(qubit.sigmas))),
  );

  // Chart input: the cleaned bits drawn the same way as step 4.
  const chartRuns: QrngRun[] = showCleaned
    ? cleaned.map(({ run, qubits }) => ({
        ...run,
        stats: {
          ...run.stats,
          onesFractionByQubit: qubits.map((qubit) => qubit.fraction),
          fairCoinStdError: Math.sqrt(
            0.25 / (qubits.reduce((sum, qubit) => sum + qubit.kept, 0) / qubits.length),
          ),
        },
      }))
    : runs;

  return (
    <div className="qrng-check">
      <div className="qrng-pairs">
        <p className="qrng-label">
          the first {demoBits.length} results of qubit {worst.qubit} on {worst.run.backend},
          the most tilted qubit
        </p>
        <ol aria-label="Pairs of results and what each becomes">
          {demoPairs.map(([first, second], index) => {
            const kept = first !== second;
            return (
              <li key={index} className={kept ? "is-kept" : "is-dropped"}>
                <span>
                  {first}
                  {second}
                </span>
                <strong>{kept ? first : "✕"}</strong>
              </li>
            );
          })}
        </ol>
        <p className="qrng-check-note">
          {demoPairs.length} pairs became {demoOutput.length} bits:{" "}
          <code>{demoOutput.map(([first]) => first).join("")}</code>. Across all{" "}
          {worst.run.shots.toLocaleString("en-US")} results, this qubit went from
          coming out 1 {percent(worst.fraction)} of the time to{" "}
          {percent(worstCleaned.fraction)}.
        </p>
      </div>

      <div className="qrng-mode qrng-before-after" role="group" aria-label="Show bits">
        <button
          type="button"
          aria-pressed={!showCleaned}
          className={!showCleaned ? "is-active" : undefined}
          onClick={() => setShowCleaned(false)}
        >
          before
        </button>
        <button
          type="button"
          aria-pressed={showCleaned}
          className={showCleaned ? "is-active" : undefined}
          onClick={() => setShowCleaned(true)}
        >
          after the fix
        </button>
      </div>
      <FairnessDotChart runs={chartRuns} />

      <p className="qrng-check-note">
        <strong>The cost:</strong> it kept {totalKept.toLocaleString("en-US")} of{" "}
        {totalBits.toLocaleString("en-US")} bits ({Math.round((totalKept / totalBits) * 100)}%).
        Most pairs are <code>00</code> or <code>11</code> and get thrown away, so
        fair bits are slower to make. The band is wider after the fix because
        there are fewer bits, so luck has more room.
      </p>
      <p className="qrng-check-note">
        <strong>The catch:</strong> the trick assumes each result is independent
        of the last and the tilt stays the same. After the fix, the most
        tilted qubit sits at {worstAfter.toFixed(1)} standard deviations from
        50%,{" "}
        {worstAfter > 2.5
          ? "near the edge of ordinary luck for this many checks. That could be chance, or a tilt that drifted during the run, which the trick can't remove. Real generators add stronger extractors for exactly this reason."
          : "within ordinary luck for this many checks."}
      </p>
    </div>
  );
}
