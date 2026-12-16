import { journalPostHref } from "../../lib/content/routes";
import { qrngJournalSlug, type QrngRun } from "../../lib/qrng";
import { Ext, machineColors, percent } from "./shared";

// Visible range of the chart, as a share of 1s. Real deviations are a few
// percent, so a 0–100% scale would make every dot sit in the same place.
const chartMin = 0.45;
const chartMax = 0.55;
const toChartPercent = (fraction: number) =>
  ((Math.min(Math.max(fraction, chartMin), chartMax) - chartMin) /
    (chartMax - chartMin)) *
  100;

export function FairnessDotChart({ runs }: { runs: QrngRun[] }) {
  const { fairCoinStdError } = runs[0].stats;
  const bandLow = toChartPercent(0.5 - 2 * fairCoinStdError);
  const bandHigh = toChartPercent(0.5 + 2 * fairCoinStdError);
  const middle = toChartPercent(0.5);
  const qubits = [0, 1, 2, 3, 4, 5, 6, 7];
  const sigmasOf = (run: QrngRun, qubit: number) =>
    (run.stats.onesFractionByQubit[qubit] - 0.5) / run.stats.fairCoinStdError;

  return (
    <figure className="qrng-fairness">
      <p className="qrng-fairness-key">
        Each dot is one machine. The shaded band is what ordinary luck looks
        like; a dot outside it means that qubit leans.
      </p>
      {runs.length > 1 && (
        <ul className="qrng-fairness-legend" aria-label="Machines">
          {runs.map((run, index) => (
            <li key={run.backend}>
              <span
                className="qrng-fairness-swatch"
                style={{ background: machineColors[index % machineColors.length] }}
              />
              {run.backend}
            </li>
          ))}
        </ul>
      )}
      <div className="qrng-fairness-axis" aria-hidden="true">
        <span />
        <span className="qrng-fairness-scale">
          <span style={{ left: "0%" }}>leans to 0</span>
          <span style={{ left: `${middle}%` }}>50%</span>
          <span style={{ left: "100%" }}>leans to 1</span>
        </span>
        <span />
      </div>
      <ol>
        {qubits.map((qubit) => {
          const isOutside = runs.some((run) => Math.abs(sigmasOf(run, qubit)) > 2);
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
              <span className="qrng-fairness-track" aria-hidden="true">
                <span
                  className="qrng-fairness-band"
                  style={{ left: `${bandLow}%`, width: `${bandHigh - bandLow}%` }}
                />
                <span className="qrng-fairness-mid" style={{ left: `${middle}%` }} />
                {runs.map((run, index) => (
                  <span
                    key={run.backend}
                    className={`qrng-fairness-dot${
                      Math.abs(sigmasOf(run, qubit)) > 2 ? " is-outside" : ""
                    }`}
                    style={{
                      left: `${toChartPercent(run.stats.onesFractionByQubit[qubit])}%`,
                      background: machineColors[index % machineColors.length],
                    }}
                  />
                ))}
              </span>
              <span className="qrng-fairness-values" aria-hidden="true">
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

// Wilson–Hilferty approximation: turns a chi-squared score into a z-score,
// accurate enough at 255 degrees of freedom to say pass or fail at p < 0.05.
function chiSquaredFails(chiSquared: number, degreesOfFreedom: number) {
  const k = degreesOfFreedom;
  const z =
    (Math.cbrt(chiSquared / k) - (1 - 2 / (9 * k))) / Math.sqrt(2 / (9 * k));
  return z > 1.645;
}

type Verdict = "fair" | "slight" | "clear";

// Distance from 50% in standard deviations: within 2 is ordinary luck,
// past 3 happens by luck less than about 3 times in 1,000.
function verdictFor(sigmas: number): Verdict {
  const distance = Math.abs(sigmas);
  if (distance > 3) return "clear";
  if (distance > 2) return "slight";
  return "fair";
}

export function FairnessCheck({ runs }: { runs: QrngRun[] }) {
  const qubits = [0, 1, 2, 3, 4, 5, 6, 7];
  const cells = runs.flatMap((run) =>
    qubits.map((qubit) => {
      const fraction = run.stats.onesFractionByQubit[qubit];
      const sigmas = (fraction - 0.5) / run.stats.fairCoinStdError;
      return { run, qubit, fraction, sigmas, verdict: verdictFor(sigmas) };
    }),
  );
  const cellFor = (run: QrngRun, qubit: number) =>
    cells.find((cell) => cell.run === run && cell.qubit === qubit)!;
  const fairCount = cells.filter((cell) => cell.verdict === "fair").length;
  const consistentLeans =
    runs.length > 1
      ? qubits.filter((qubit) => {
          const sigmas = runs.map((run) => cellFor(run, qubit).sigmas);
          return sigmas.every((sigma) => sigma > 2) || sigmas.every((sigma) => sigma < -2);
        })
      : [];
  const strongest = cells.reduce((most, cell) =>
    Math.abs(cell.sigmas) > Math.abs(most.sigmas) ? cell : most,
  );
  const stdError = runs[0].stats.fairCoinStdError;

  return (
    <div className="qrng-check">
      <p className="qrng-label">what I found</p>
      <ol className="qrng-findings">
        <li>
          <strong>Most qubits are fair.</strong> Of the {cells.length} qubits
          checked ({qubits.length} on each of {runs.length} machines),{" "}
          {fairCount} came out 1 close enough to half the time that ordinary
          luck explains the difference.
        </li>
        {consistentLeans.map((qubit) => {
          const towardOne = cellFor(runs[0], qubit).sigmas > 0;
          return (
            <li key={qubit}>
              <strong>
                Qubit {qubit} leans toward {towardOne ? "1" : "0"} on every
                machine.
              </strong>{" "}
              It came out 1 between{" "}
              {percent(Math.min(...runs.map((run) => cellFor(run, qubit).fraction)))} and{" "}
              {percent(Math.max(...runs.map((run) => cellFor(run, qubit).fraction)))} of
              the time. Each time on its own could be luck; every time in a row
              almost certainly isn&apos;t.
            </li>
          );
        })}
        {strongest.verdict === "clear" && (
          <li>
            <strong>
              The biggest tilt is qubit {strongest.qubit} on {strongest.run.backend}.
            </strong>{" "}
            {strongest.sigmas > 0
              ? `It came out 1 ${percent(strongest.fraction)} of the time, noticeably more than half.`
              : `It came out 1 only ${percent(strongest.fraction)} of the time, noticeably less than half.`}{" "}
            Each machine is its own chip with its own small imperfections.
          </li>
        )}
      </ol>

      <FairnessDotChart runs={runs} />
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
                    const direction = cell.sigmas > 0 ? "1" : "0";
                    return (
                      <td key={run.backend} className={`is-${cell.verdict}`}>
                        <strong>{percent(cell.fraction)}</strong>
                        <span>
                          {cell.verdict === "fair"
                            ? "fair"
                            : cell.verdict === "slight"
                              ? `slight lean to ${direction}`
                              : `clear lean to ${direction}`}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      <details className="qrng-how">
        <summary>How I decided what counts as fair</summary>
        <p>
          Even a perfect coin won&apos;t land on exactly 50% heads. Flip one{" "}
          {runs[0].shots.toLocaleString("en-US")} times and it typically lands
          within about {(stdError * 100).toFixed(1)} points of 50%. That typical
          wobble is called one{" "}
          <Ext href="https://en.wikipedia.org/wiki/Standard_deviation">standard deviation</Ext>.
        </p>
        <ul>
          <li>
            <strong>Fair:</strong> within two standard deviations (about{" "}
            {(2 * stdError * 100).toFixed(1)} points). A fair coin lands here 95%
            of the time.
          </li>
          <li>
            <strong>Slight lean:</strong> two to three standard deviations
            away. Could be luck: across {cells.length} checks, one or two
            should land here by chance alone.
          </li>
          <li>
            <strong>Clear lean:</strong> more than three away. Luck does that
            less than 3 times in 1,000.
          </li>
        </ul>
      </details>

      <a className="qrng-check-more" href={journalPostHref(qrngJournalSlug)}>
        Why do real machines tilt? Read the write-up →
      </a>
    </div>
  );
}

// The chi-squared score below which a fair generator lands 95% of the time
// (Wilson–Hilferty inverse at z = 1.645).
function chiSquaredFairLimit(degreesOfFreedom: number) {
  const k = degreesOfFreedom;
  return k * (1 - 2 / (9 * k) + 1.645 * Math.sqrt(2 / (9 * k))) ** 3;
}

export function WholeNumberCheck({ runs }: { runs: QrngRun[] }) {
  const degreesOfFreedom = runs[0].stats.degreesOfFreedom;
  const limit = Math.round(chiSquaredFairLimit(degreesOfFreedom));
  const expected = runs[0].shots / 256;

  return (
    <div className="qrng-check">
      <div className="qrng-number-cards">
        {runs.map((run, index) => {
          const fails = chiSquaredFails(run.stats.chiSquared, degreesOfFreedom);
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
                <strong>{fails ? "uneven" : "looks even"}</strong>
                <small>score {Math.round(run.stats.chiSquared)}</small>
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
        expect. To turn this into one score, the{" "}
        <Ext href="https://en.wikipedia.org/wiki/Pearson%27s_chi-squared_test">chi-squared test</Ext>{" "}
        adds up how far every bar is from the line. A fair generator scores
        about {degreesOfFreedom}, and stays under about {limit} 95% of the time.
        Above that, the numbers are uneven.
      </p>
      <p className="qrng-check-note">
        {(() => {
          const failing = runs.filter((run) =>
            chiSquaredFails(run.stats.chiSquared, degreesOfFreedom),
          );
          if (failing.length === 0) {
            return "Every machine's numbers look even, even where step 4 found a single leaning qubit. A small tilt in one qubit gets lost among 256 numbers, which is why both checks matter.";
          }
          return `${failing.map((run) => run.backend).join(" and ")} ${
            failing.length === 1 ? "scores" : "score"
          } above ${limit}: ${failing.length === 1 ? "its" : "their"} biggest qubit tilt from step 4 is strong enough to make whole numbers uneven too. The other machines look even, even with their smaller tilts, which is why step 4 checks each qubit on its own.`;
        })()}
      </p>
    </div>
  );
}
