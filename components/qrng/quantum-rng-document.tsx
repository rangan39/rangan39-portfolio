import { latestQrngRunPerBackend } from "../../lib/qrng";
import { Ext } from "./shared";
import { QuantumRngRun } from "./quantum-rng-run";

export function QuantumRngDocument() {
  const runs = latestQrngRunPerBackend;

  return (
    <>
      <p className="document-eyebrow">project / quantum rng</p>
      <h2>Truly Random, Slightly Biased: Measuring Qubit Bias on IBM Quantum Hardware</h2>
      <p className="document-lede">
        I built a quantum random number generator and ran it{" "}
        {runs[0] ? `${runs[0].shots.toLocaleString("en-US")} times ` : ""}on{" "}
        {runs.length > 1 ? `each of ${runs.length} ` : "an "}
        <Ext href="https://www.ibm.com/quantum">
          {runs.length > 1 ? "IBM quantum computers" : "IBM quantum computer"}
        </Ext>
        . The
        results are unpredictable, as quantum physics promises, but not
        perfectly 50/50: some qubits come out biased toward 0 or 1 more
        often than chance alone would explain.
      </p>
      <p className="qrng-intro">
        Most random numbers in software come from a{" "}
        <Ext href="https://en.wikipedia.org/wiki/Pseudorandom_number_generator">pseudo-random number generator</Ext>,
        a formula that turns a starting value, called a{" "}
        <Ext href="https://en.wikipedia.org/wiki/Random_seed">seed</Ext>, into numbers that
        look random. Because it&apos;s a formula, anyone who knows it and the
        seed can reproduce every number. A qubit is different, even from a
        coin flip. A coin&apos;s result is already settled before it lands; we
        just can&apos;t work it out. With a qubit, as far as quantum mechanics and{" "}
        <Ext href="https://en.wikipedia.org/wiki/Bell_test">decades of experiments</Ext>{" "}
        can tell, there&apos;s nothing to work out: the result isn&apos;t
        settled until it&apos;s measured. That&apos;s what makes a qubit a natural source of
        randomness, and also a useful way to examine the machine doing the
        measuring.
      </p>
      {runs.length > 0 ? (
        <QuantumRngRun runs={runs} />
      ) : (
        <p className="qrng-preview-note">
          No 8-qubit hardware run has been recorded yet. Run{" "}
          <code>scripts/qrng/qrng.py --hardware --record</code> to add one.
        </p>
      )}
    </>
  );
}
