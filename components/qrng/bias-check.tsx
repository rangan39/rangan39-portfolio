import { type QrngRun } from "../../lib/qrng";
import {
  chiSquaredLimit,
  chiSquaredPValue,
  criticalZ,
  formatPValue,
  monobitTest,
  significanceLevel,
  stoufferZ,
  twoSidedPValue,
} from "../../lib/qrng-stats";
import { Ext, machineColors, percent } from "./shared";

// Visible range of the chart, as a share of 1s. Real deviations are a few
// percent, so a 0–100% scale would make every dot sit in the same place.
const chartMin = 0.45;
const chartMax = 0.55;
const toChartPercent = (fraction: number) =>
  ((Math.min(Math.max(fraction, chartMin), chartMax) - chartMin) /
    (chartMax - chartMin)) *
  100;

export function BiasDotChart({ runs }: { runs: QrngRun[] }) {
  const { fairCoinStdError } = runs[0].stats;
  const bandLow = toChartPercent(0.5 - criticalZ * fairCoinStdError);
  const bandHigh = toChartPercent(0.5 + criticalZ * fairCoinStdError);
  const middle = toChartPercent(0.5);
  const qubits = [0, 1, 2, 3, 4, 5, 6, 7];
  const sigmasOf = (run: QrngRun, qubit: number) =>
    (run.stats.onesFractionByQubit[qubit] - 0.5) / run.stats.fairCoinStdError;

  return (
    <figure className="qrng-bias">
      <p className="qrng-bias-key">
        Each dot is one machine. The shaded band is where a perfect coin
        lands 99% of the time; a dot outside it fails the 1% cutoff.
      </p>
      {runs.length > 1 && (
        <ul className="qrng-bias-legend" aria-label="Machines">
          {runs.map((run, index) => (
            <li key={run.backend}>
              <span
                className="qrng-bias-swatch"
                style={{ background: machineColors[index % machineColors.length] }}
              />
              {run.backend}
            </li>
          ))}
        </ul>
      )}
      <div className="qrng-bias-axis" aria-hidden="true">
        <span />
        <span className="qrng-bias-scale">
          <span style={{ left: "0%" }}>biased to 0</span>
          <span style={{ left: `${middle}%` }}>50%</span>
          <span style={{ left: "100%" }}>biased to 1</span>
        </span>
        <span />
      </div>
      <ol>
        {qubits.map((qubit) => {
          const isOutside = runs.some((run) => Math.abs(sigmasOf(run, qubit)) > criticalZ);
          return (
            <li
              key={qubit}
              className={isOutside ? "is-outside" : undefined}
              aria-label={`Qubit ${qubit}: ${runs
                .map(
                  (run) =>
                    `${run.backend} ${(run.stats.onesFractionByQubit[qubit] * 100).toFixed(1)}% ones`,
                )
                .join(", ")}`}
            >
              <span>qubit {qubit}</span>
              <span className="qrng-bias-track" aria-hidden="true">
                <span
                  className="qrng-bias-band"
                  style={{ left: `${bandLow}%`, width: `${bandHigh - bandLow}%` }}
                />
                <span className="qrng-bias-mid" style={{ left: `${middle}%` }} />
                {runs.map((run, index) => (
                  <span
                    key={run.backend}
                    className={`qrng-bias-dot${
                      Math.abs(sigmasOf(run, qubit)) > criticalZ ? " is-outside" : ""
                    }`}
                    style={{
                      left: `${toChartPercent(run.stats.onesFractionByQubit[qubit])}%`,
                      background: machineColors[index % machineColors.length],
                    }}
                  />
                ))}
              </span>
              <span className="qrng-bias-values" aria-hidden="true">
                {runs.map((run, index) => (
                  <strong
                    key={run.backend}
                    style={{ color: machineColors[index % machineColors.length] }}
                  >
                    {(run.stats.onesFractionByQubit[qubit] * 100).toFixed(1)}
                  </strong>
                ))}
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

// A probability as a percentage, with enough digits to stay above zero:
// 0.317 -> "32%", 0.0455 -> "5%", 0.0000186 -> "0.002%".
const chanceText = (probability: number) => {
  const percentValue = probability * 100;
  if (percentValue >= 1) return `${Math.round(percentValue)}%`;
  return `${Number(percentValue.toPrecision(1))}%`;
};

// One line of the standard-deviation working, with the left column padded so
// the right-hand values line up in the monospaced block.
const calcLine = (left: string, right: string, width = 14) => `${left.padEnd(width)}${right}\n`;

const qubitIndices = [0, 1, 2, 3, 4, 5, 6, 7];

/** Monobit results for every qubit on every machine, plus the patterns step 4 reports. */
function analyzeBias(runs: QrngRun[]) {
  const cells = runs.flatMap((run) =>
    qubitIndices.map((qubit) => {
      const fraction = run.stats.onesFractionByQubit[qubit];
      return { run, qubit, fraction, ...monobitTest(fraction, run.shots) };
    }),
  );
  const cellFor = (run: QrngRun, qubit: number) =>
    cells.find((cell) => cell.run === run && cell.qubit === qubit)!;
  const testCount = cells.length;
  const correctedLevel = significanceLevel / testCount;

  // Qubits that point the same way on every machine, fail on at least two of
  // them, and stay significant when the machines are pooled.
  const consistentBiases =
    runs.length > 1
      ? qubitIndices.flatMap((qubit) => {
          const qubitCells = runs.map((run) => cellFor(run, qubit));
          const sameDirection =
            qubitCells.every((cell) => cell.z > 0) || qubitCells.every((cell) => cell.z < 0);
          const failing = qubitCells.filter((cell) => cell.biased);
          const pooledP = twoSidedPValue(stoufferZ(qubitCells.map((cell) => cell.z)));
          if (!sameDirection || failing.length < 2 || pooledP >= significanceLevel) return [];
          return [{ qubit, qubitCells, failing, pooledP, towardOne: qubitCells[0].z > 0 }];
        })
      : [];

  return {
    cells,
    cellFor,
    testCount,
    correctedLevel,
    consistentBiases,
    survivesCorrection: cells.filter((cell) => cell.p < correctedLevel),
  };
}

export function BiasCheck({ runs }: { runs: QrngRun[] }) {
  const qubits = qubitIndices;
  const { cells, cellFor, testCount, correctedLevel, consistentBiases, survivesCorrection } =
    analyzeBias(runs);
  const passCount = cells.filter((cell) => !cell.biased).length;
  const biasedCount = testCount - passCount;
  const expectedFalseAlarms = testCount * significanceLevel;
  const chanceOfAnyFalseAlarm = 1 - (1 - significanceLevel) ** testCount;
  const stdError = runs[0].stats.fairCoinStdError;
  const shots = runs[0].shots;
  const variance = 0.25 / shots;
  // Worked example for the ruler explanation: the result furthest from 50%.
  const example = cells.reduce((most, cell) => (Math.abs(cell.z) > Math.abs(most.z) ? cell : most));
  const exampleDistance = Math.abs(example.fraction - 0.5) * 100;
  const passLow = 50 - criticalZ * stdError * 100;
  const passHigh = 50 + criticalZ * stdError * 100;

  return (
    <div className="qrng-check">
      <div className="qrng-method">
        <p className="qrng-label">how I tested for bias</p>
        <p className="qrng-check-note">
          Even a perfect coin drifts from 50% by luck. For{" "}
          {shots.toLocaleString("en-US")} runs, the typical drift is{" "}
          {(stdError * 100).toFixed(2)} percentage points: one{" "}
          <Ext href="https://en.wikipedia.org/wiki/Standard_deviation">standard deviation</Ext>.
          I used the frequency (monobit) test from{" "}
          <Ext href="https://csrc.nist.gov/pubs/sp/800/22/r1/upd1/final">NIST SP 800-22</Ext>,
          the U.S. standard for testing random number generators, which
          measures how many standard deviations each qubit lands from 50%:
        </p>
        <ul className="qrng-check-note">
          <li>
            <strong>No detectable bias:</strong> within {criticalZ.toFixed(2)}{" "}
            of 50% (about {passLow.toFixed(1)}% to {passHigh.toFixed(1)}%). Luck
            alone lands here often, so any bias is too small to detect.
          </li>
          <li>
            <strong>Biased:</strong> further out than that. A perfect coin does
            this less than 1 time in 100.
          </li>
        </ul>

        <details className="qrng-more">
          <summary>How the test works, step by step</summary>
          <p className="qrng-check-note">
            The typical drift isn&apos;t measured; it follows from the
            probability. For anything with two outcomes, like a qubit reading 0
            or 1, the standard deviation of the share of 1s is:
          </p>
          <pre className="qrng-code qrng-calc">
            <code>
              {"standard deviation = √( p × (1 − p) ÷ n )\n\n"}
              <span className="qrng-code-comment">
                {calcLine("p = 0.5", "chance of a 1 for a perfect coin")}
                {calcLine(`n = ${shots.toLocaleString("en-US")}`, "runs per qubit")}
              </span>
              {"\n"}
              {calcLine("p × (1 − p)", "= 0.5 × 0.5 = 0.25")}
              {calcLine(`0.25 ÷ ${shots.toLocaleString("en-US")}`, `= ${variance.toPrecision(2)}`)}
              {calcLine(
                `√${variance.toPrecision(2)}`,
                `≈ ${Math.sqrt(variance).toFixed(4)}, or ${(Math.sqrt(variance) * 100).toFixed(2)} percentage points`,
              ).trimEnd()}
            </code>
          </pre>
          <p className="qrng-check-note">
            Think of that as a ruler: one unit is {(stdError * 100).toFixed(2)}{" "}
            percentage points. The test measures each qubit with it. For
            example, qubit {example.qubit} on {example.run.backend} came out 1{" "}
            {(example.fraction * 100).toFixed(2)}% of the time,{" "}
            {exampleDistance.toFixed(2)} points {example.z < 0 ? "below" : "above"} 50%.
            That&apos;s {exampleDistance.toFixed(2)} ÷{" "}
            {(stdError * 100).toFixed(2)} ≈ {Math.abs(example.z).toFixed(1)} units.
          </p>
          <p className="qrng-check-note">
            Next, it asks how often a perfect coin would land at least that far
            from 50%, in either direction. That chance is the{" "}
            <Ext href="https://en.wikipedia.org/wiki/P-value">p-value</Ext>:
          </p>
          <ul className="qrng-check-note">
            <li>1 unit or more: about {chanceText(twoSidedPValue(1))} of the time</li>
            <li>2 units or more: about {chanceText(twoSidedPValue(2))}</li>
            <li>
              <strong>{criticalZ.toFixed(2)} units or more: 1%, NIST&apos;s cutoff</strong>
            </li>
            <li>
              {Math.abs(example.z).toFixed(1)} units or more, like the example:
              about {chanceText(example.p)}
            </li>
          </ul>
          <p className="qrng-check-note">
            A result with no detectable bias doesn&apos;t prove the qubit is
            perfect, only that any bias is too small to see in{" "}
            {shots.toLocaleString("en-US")} runs.
          </p>
          <p className="qrng-check-note">
            <strong>Testing many qubits at once:</strong> I ran this test{" "}
            {testCount} times ({qubits.length} qubits on {runs.length} machines).
            Even with {testCount} perfect coins, about{" "}
            {expectedFalseAlarms.toFixed(2)} would fail by luck, and there&apos;d
            be a {Math.round(chanceOfAnyFalseAlarm * 100)}% chance of at least
            one failure. The standard way to account for that, the{" "}
            <Ext href="https://en.wikipedia.org/wiki/Bonferroni_correction">Bonferroni correction</Ext>,
            divides the 1% cutoff by {testCount}, giving about{" "}
            {(correctedLevel * 100).toFixed(2)}%. Results below that are the
            strongest evidence. To combine one qubit&apos;s results across
            machines, I used{" "}
            <Ext href="https://en.wikipedia.org/wiki/Fisher%27s_method#Relation_to_Stouffer%27s_Z-score_method">Stouffer&apos;s method</Ext>,
            a standard way to pool independent tests.
          </p>
        </details>
      </div>

      <p className="qrng-label">what I found</p>
      <ol className="qrng-findings">
        <li>
          <strong>
            {passCount} of {testCount} qubits show no detectable bias.
          </strong>{" "}
          {biasedCount === 0
            ? "None fall below the 1% cutoff."
            : `${biasedCount} ${biasedCount === 1 ? "falls" : "fall"} below the 1% cutoff, where luck alone would account for about ${expectedFalseAlarms.toFixed(2)} failures.`}
        </li>
        {consistentBiases.map(({ qubit, qubitCells, failing, pooledP, towardOne }) => {
          const passing = qubitCells.filter((cell) => !cell.biased);
          return (
            <li key={qubit}>
              <strong>
                Qubit {qubit} is biased toward {towardOne ? "1" : "0"} on{" "}
                {failing.length === qubitCells.length
                  ? "every machine"
                  : `${failing.length} of ${qubitCells.length} machines`}
                .
              </strong>{" "}
              {passing.length > 0 &&
                `It leans the same way on ${passing
                  .map((cell) => `${cell.run.backend} (${percent(cell.fraction)})`)
                  .join(" and ")}. `}
              Combined across all {qubitCells.length} machines,{" "}
              {formatPValue(pooledP)}.
            </li>
          );
        })}
        {survivesCorrection.length > 0 && (
          <li>
            <strong>
              {survivesCorrection.length === 1
                ? `The strongest result is qubit ${survivesCorrection[0].qubit} on ${survivesCorrection[0].run.backend}, at ${percent(survivesCorrection[0].fraction)}.`
                : `${survivesCorrection.length} results are strong enough to stand on their own.`}
            </strong>{" "}
            {survivesCorrection.length === 1
              ? `It's the only one that stays biased after correcting for running ${testCount} tests.`
              : `They stay biased after correcting for running ${testCount} tests: ${survivesCorrection
                  .map((cell) => `qubit ${cell.qubit} on ${cell.run.backend} (${percent(cell.fraction)})`)
                  .join(", ")}.`}
          </li>
        )}
      </ol>

      <BiasDotChart runs={runs} />
      <div className="qrng-verdicts">
          <table>
            <caption>How often each qubit came out 1</caption>
            <thead>
              <tr>
                <th scope="col">qubit</th>
                {runs.map((run) => (
                  <th scope="col" key={run.backend}>
                    {run.backend}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {qubits.map((qubit) => (
                <tr key={qubit}>
                  <th scope="row">q{qubit}</th>
                  {runs.map((run) => {
                    const cell = cellFor(run, qubit);
                    return (
                      <td key={run.backend} className={cell.biased ? "is-clear" : undefined}>
                        <strong>{percent(cell.fraction)}</strong>
                        <span>
                          {cell.biased ? `biased to ${cell.z > 0 ? "1" : "0"}` : "no detectable bias"}
                        </span>
                        <span>{formatPValue(cell.p)}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
    </div>
  );
}

/** Step 6: what could cause the biases steps 4 and 5 found. */
export function BiasSource({ runs }: { runs: QrngRun[] }) {
  const consistentBiasesTowardOne = analyzeBias(runs)
    .consistentBiases.filter((pattern) => pattern.towardOne)
    .map((pattern) => pattern.qubit);

  return (
    <div className="qrng-check">
      <ul className="qrng-check-note">
        <li>
          <strong>An imperfect Hadamard gate.</strong> The gate is a carefully
          timed microwave pulse. If it&apos;s slightly off, the qubit lands at
          something like 52/48 instead of 50/50.
        </li>
        <li>
          <strong>Readout errors.</strong> Measuring means reading a tiny, noisy
          electrical signal, and the electronics sometimes mistake a 0 for a 1
          or the other way round.
        </li>
      </ul>
      <p className="qrng-check-note">
        This circuit is about as short as a quantum program gets: one gate, then
        a measurement. With so little in between, most of any bias likely comes
        from those two steps, which makes it a cheap health check for a chip.
      </p>
      {consistentBiasesTowardOne.length > 0 && (
        <p className="qrng-check-note">
          Qubit {consistentBiasesTowardOne.join(" and ")}&apos;s bias toward 1 is
          worth a closer look. A qubit&apos;s 1 state tends to decay back to 0,
          which on its own would bias results toward 0, so the gate&apos;s
          calibration or the readout may play a part. These runs can&apos;t tell
          which. The chips are separate devices that happen to use the same
          qubit numbers, and IBM recalibrates them regularly, so a rerun on
          another day, compared against IBM&apos;s own calibration data, would
          say more.
        </p>
      )}
    </div>
  );
}

export function UniformityCheck({ runs }: { runs: QrngRun[] }) {
  const degreesOfFreedom = runs[0].stats.degreesOfFreedom;
  const limit = Math.round(chiSquaredLimit(degreesOfFreedom));
  const failsUniformity = (run: QrngRun) =>
    chiSquaredPValue(run.stats.chiSquared, degreesOfFreedom) < significanceLevel;
  const expected = runs[0].shots / 256;
  const exampleRun = runs.reduce((most, run) =>
    run.stats.chiSquared > most.stats.chiSquared ? run : most,
  );
  const exampleCounts = exampleRun.stats.valueCounts;
  const mostCount = Math.max(...exampleCounts);
  const leastCount = Math.min(...exampleCounts);
  const mostValue = exampleCounts.indexOf(mostCount);
  const leastValue = exampleCounts.indexOf(leastCount);
  const term = (count: number) => ((count - expected) ** 2 / expected).toFixed(2);
  const workingWidth = 34;

  return (
    <div className="qrng-check">
      <div className="qrng-method">
        <p className="qrng-label">how I tested uniformity</p>
        <p className="qrng-check-note">
          I used{" "}
          <Ext href="https://en.wikipedia.org/wiki/Pearson%27s_chi-squared_test">Pearson&apos;s chi-squared test</Ext>,
          which adds up how far every number&apos;s count lands from {expected}{" "}
          into one score. A perfect generator scores about {degreesOfFreedom},
          not 0, because luck moves every count a little. Using the same 1%
          cutoff as step 4:
        </p>
        <ul className="qrng-check-note">
          <li>
            <strong>Looks uniform:</strong> a score under about {limit}. Luck
            alone lands here often.
          </li>
          <li>
            <strong>Not uniform:</strong> a score above about {limit}. A perfect
            generator does this less than 1 time in 100.
          </li>
        </ul>

        <details className="qrng-more">
          <summary>How the score is calculated</summary>
          <p className="qrng-check-note">
            For each of the 256 numbers, the test takes how far the count landed
            from {expected}, squares that so being over and under both count (and
            big misses count much more than small ones), and divides by{" "}
            {expected} to put every miss on the same scale. Adding all 256
            together gives the score:
          </p>
          <pre className="qrng-code qrng-calc">
            <code>
              {"score = sum of (count − expected)² ÷ expected\n\n"}
              <span className="qrng-code-comment">
                {calcLine(
                  `expected = ${exampleRun.shots.toLocaleString("en-US")} ÷ 256 = ${expected}`,
                  "times per number",
                  workingWidth,
                )}
              </span>
              {"\n"}
              <span className="qrng-code-comment">{`${exampleRun.backend}:\n`}</span>
              {calcLine(
                `number ${mostValue} came up ${mostCount} times`,
                `(${mostCount} − ${expected})² ÷ ${expected} = ${term(mostCount)}`,
                workingWidth,
              )}
              {calcLine(
                `number ${leastValue} came up ${leastCount} times`,
                `(${leastCount} − ${expected})² ÷ ${expected} = ${term(leastCount)}`,
                workingWidth,
              )}
              {calcLine("…add up all 256 numbers", `= ${exampleRun.stats.chiSquared.toFixed(1)}`, workingWidth).trimEnd()}
            </code>
          </pre>
          <p className="qrng-check-note">
            On average each number adds just under 1, so a uniform generator
            scores about {degreesOfFreedom}. That&apos;s {degreesOfFreedom}{" "}
            rather than 256 because the counts must add up to{" "}
            {exampleRun.shots.toLocaleString("en-US")}: once {degreesOfFreedom} of
            them are known, the last one is fixed. Statisticians call this{" "}
            {degreesOfFreedom}{" "}
            <Ext href="https://en.wikipedia.org/wiki/Degrees_of_freedom_(statistics)">degrees of freedom</Ext>.
            Like step 4, the score then becomes a p-value: the chance a perfect
            generator would score at least this high.
          </p>
        </details>
      </div>

      <div className="qrng-number-cards">
        {runs.map((run, index) => {
          const fails = failsUniformity(run);
          const counts = run.stats.valueCounts;
          const tallest = Math.max(...counts, expected * 2);
          return (
            <figure
              key={run.backend}
              className={`qrng-number-card${fails ? " is-uneven" : ""}`}
            >
              <figcaption>
                <span style={{ color: machineColors[index % machineColors.length] }}>
                  {run.backend}
                </span>
                <strong>{fails ? "not uniform" : "looks uniform"}</strong>
                <small>
                  score {Math.round(run.stats.chiSquared)} ·{" "}
                  {formatPValue(chiSquaredPValue(run.stats.chiSquared, degreesOfFreedom))}
                </small>
              </figcaption>
              <svg
                viewBox="0 0 256 60"
                preserveAspectRatio="none"
                role="img"
                aria-label={`How often each number from 0 to 255 came up on ${run.backend}`}
              >
                {counts.map((count, value) => (
                  <rect
                    key={value}
                    x={value}
                    width={0.8}
                    y={60 - (count / tallest) * 60}
                    height={(count / tallest) * 60}
                    fill={machineColors[index % machineColors.length]}
                  />
                ))}
                <line
                  className="qrng-number-expected"
                  x1={0}
                  x2={256}
                  y1={60 - (expected / tallest) * 60}
                  y2={60 - (expected / tallest) * 60}
                />
              </svg>
              <span className="qrng-number-axis" aria-hidden="true">
                <span>0</span>
                <span>255</span>
              </span>
            </figure>
          );
        })}
      </div>
      <p className="qrng-check-note">
        Each bar is one number from 0 to 255, and its height is how many times
        it came up. The dashed line is the {Math.round(expected)} you&apos;d
        expect. The score is how far, in total, the bars sit from that line.
      </p>
      <p className="qrng-check-note">
        {(() => {
          const failing = runs.filter(failsUniformity);
          if (failing.length === 0) {
            return "Every machine's numbers look uniform, even where step 4 found a single biased qubit. A small bias in one qubit gets lost among 256 numbers, which is why both checks matter.";
          }
          const strongestBackend = runs
            .flatMap((run) =>
              run.stats.onesFractionByQubit.map((fraction) => ({
                backend: run.backend,
                distance: Math.abs(monobitTest(fraction, run.shots).z),
              })),
            )
            .reduce((most, cell) => (cell.distance > most.distance ? cell : most)).backend;
          const includesStrongest = failing.some((run) => run.backend === strongestBackend);
          const passingWithBiasedQubit = runs.some(
            (run) =>
              !failing.includes(run) &&
              run.stats.onesFractionByQubit.some((fraction) => monobitTest(fraction, run.shots).biased),
          );
          return `${failing.map((run) => run.backend).join(" and ")} ${
            failing.length === 1 ? "scores" : "score"
          } above ${limit}, so ${failing.length === 1 ? "its" : "their"} numbers are not uniform.${
            includesStrongest
              ? ` ${strongestBackend} is also where step 4 found the strongest qubit bias, which could be the reason, though this test alone can't say.`
              : ""
          }${
            passingWithBiasedQubit
              ? " The other machines look uniform even though some of their qubits failed step 4: a small bias in one qubit is hard to see across 256 numbers, which is why step 4 checks each qubit on its own."
              : ""
          }`;
        })()}
      </p>
    </div>
  );
}
