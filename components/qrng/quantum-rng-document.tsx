import { latestQrngRunPerBackend } from "../../lib/qrng";
import { Ext } from "./shared";
import { QuantumRngRun } from "./quantum-rng-run";

export function QuantumRngDocument() {
  const runs = latestQrngRunPerBackend;

  return (
    <>
      <p className="document-eyebrow">project / quantum entropy</p>
      <h2>Quantum RNG</h2>
      <p className="document-lede">
        Computers can&apos;t really pick a random number: they use{" "}
        <Ext href="https://en.wikipedia.org/wiki/Pseudorandom_number_generator">formulas that only look random</Ext>.
        A quantum computer can. Here&apos;s how, using real results from{" "}
        {runs.length > 1 ? `${runs.length} of ` : "one of "}
        <Ext href="https://www.ibm.com/quantum">IBM&apos;s quantum computers</Ext>.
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
