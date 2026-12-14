import { type ReactNode } from "react";
import { type BlochSpherePhase, type QubitBits } from "./bloch-sphere";

export type QuantumPreviewPhase = BlochSpherePhase;

export function formatRunDate(isoTimestamp: string) {
  return new Date(isoTimestamp).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function toQubitBits(bitstring: string): QubitBits | null {
  if (!/^[01]{8}$/.test(bitstring)) return null;
  return bitstring.split("") as unknown as QubitBits;
}

// Inline link to an outside reference; opens in a new tab so visitors keep their place.
export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="qrng-ref" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

export const machineColors = ["#ffb000", "#34d399", "#7dd3fc", "#f472b6"];

export const percent = (fraction: number) => `${(fraction * 100).toFixed(1)}%`;
