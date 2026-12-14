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

const runs = recordedRuns as QrngRun[];

export const latestQrngRun: QrngRun | null = runs.at(-1) ?? null;

export const qrngJournalSlug = "quantum-rng-on-real-hardware";
