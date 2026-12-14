import recordedRuns from "./qrng-runs.json";

// Written by scripts/qrng/qrng.py --hardware --record. Edit by re-running the
// script, not by hand, so every number on the page traces back to a real job.
export type QrngRun = {
  provider: string;
  backend: string;
  jobId: string;
  physicalQubits: number[] | null;
  transpiledDepth: number;
  recordedAt: string;
  bits: number;
  shots: number;
  stats: {
    onesFractionByQubit: number[];
    overallOnesFraction: number;
    chiSquared: number;
    degreesOfFreedom: number;
    fairCoinStdError: number;
    valueCounts: number[];
  };
  bitstrings: string[];
};

const runs = (recordedRuns as QrngRun[]).filter(
  (run) => run.bits === 8 && run.bitstrings.length > 0,
);

/** Every recorded 8-qubit run, oldest first. */
export const allQrngRuns: QrngRun[] = runs;

/** The most recent run on each machine, ordered by machine name. */
export const latestQrngRunPerBackend: QrngRun[] = [
  ...runs
    .reduce((latest, run) => {
      const current = latest.get(run.backend);
      if (!current || run.recordedAt > current.recordedAt) {
        latest.set(run.backend, run);
      }
      return latest;
    }, new Map<string, QrngRun>())
    .values(),
].sort((first, second) => first.backend.localeCompare(second.backend));

export const latestQrngRun: QrngRun | null = runs.at(-1) ?? null;

export const qrngJournalSlug = "quantum-rng-on-real-hardware";
