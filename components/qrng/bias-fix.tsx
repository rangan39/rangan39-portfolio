"use client";

import { useState } from "react";
import { type QrngRun } from "../../lib/qrng";
import { formatPValue, significanceLevel, twoSidedPValue } from "../../lib/qrng-stats";
import { percent } from "./shared";
import { BiasDotChart } from "./bias-check";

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

export function BiasFix({ runs }: { runs: QrngRun[] }) {
  const [showCleaned, setShowCleaned] = useState(true);
  const cleaned = runs.map((run) => ({ run, qubits: cleanRun(run) }));

  // Demo on the most biased qubit across all machines.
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
  const worstAfter = cleaned
    .flatMap(({ run, qubits }) =>
      qubits.map((cleanedQubit, qubit) => ({
        run,
        qubit,
        before: run.stats.onesFractionByQubit[qubit],
        ...cleanedQubit,
      })),
    )
    .reduce((most, cell) => (Math.abs(cell.sigmas) > Math.abs(most.sigmas) ? cell : most));
  const checkCount = runs.length * 8;
  const worstAfterP = twoSidedPValue(worstAfter.sigmas);
  // Chance that at least one of the checks lands this far out by luck alone.
  const chanceAnyThisFar = 1 - (1 - worstAfterP) ** checkCount;
  const survivesCorrection = worstAfterP < significanceLevel / checkCount;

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
          the most biased qubit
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
      <BiasDotChart runs={chartRuns} />

      <p className="qrng-check-note">
        <strong>The cost:</strong> it kept {totalKept.toLocaleString("en-US")} of{" "}
        {totalBits.toLocaleString("en-US")} bits ({Math.round((totalKept / totalBits) * 100)}%).
        At least half the pairs are <code>00</code> or <code>11</code> and get
        thrown away, and each kept pair turns two results into one bit, so
        unbiased bits are slower to make. The band is wider after the fix because
        there are fewer bits, so luck has more room.
      </p>
      <p className="qrng-check-note">
        <strong>The catch:</strong> look at qubit {worstAfter.qubit} on{" "}
        {worstAfter.run.backend}. It came out 1 {percent(worstAfter.before)} of
        the time before the fix and {percent(worstAfter.fraction)} after (
        {formatPValue(worstAfterP)}),{" "}
        {worstAfterP < significanceLevel
          ? "past the 1% cutoff from step 4"
          : "inside the 1% cutoff from step 4"}
        . The fix didn&apos;t add a bias: if each result is independent of
        the last, its output is unbiased no matter what goes in. But it kept only{" "}
        {worstAfter.kept.toLocaleString("en-US")} bits for this qubit, so luck
        has more room, and with {checkCount} qubits checked, one landing this
        far out happens about 1 time in{" "}
        {Math.max(1, Math.round(1 / chanceAnyThisFar))} by chance alone.{" "}
        {survivesCorrection
          ? "It also survives the Bonferroni correction, which is rare enough to suspect something real: results that depend on the one before, or a bias that drifted during the run. The trick can't remove either, which is why real generators use stronger extractors."
          : "It doesn't survive the Bonferroni correction, so it's most likely luck. If it isn't, the cause would be results that depend on the one before, or a bias that drifted during the run. The trick can't remove either, which is why real generators use stronger extractors."}
      </p>
    </div>
  );
}
