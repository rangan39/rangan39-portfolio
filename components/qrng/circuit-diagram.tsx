import { type ReactNode } from "react";
import { type QuantumPreviewPhase } from "./shared";

const circuitRowGap = 34;
const circuitTop = 24;
const circuitColumns = { label: 8, start: 78, hadamard: 160, barrier: 230, measure: 310, end: 520 };

export function QuantumCircuitDiagram({
  phase,
  bitstring,
  isBitShown,
  controls,
  toolbar,
}: {
  phase: QuantumPreviewPhase;
  bitstring: string;
  isBitShown: (position: number) => boolean;
  controls?: ReactNode;
  toolbar?: ReactNode;
}) {
  const qubits = [0, 1, 2, 3, 4, 5, 6, 7];
  const height = circuitTop + qubits.length * circuitRowGap + 46;
  const classicalY = circuitTop + qubits.length * circuitRowGap + 10;
  const hadamardActive = phase === "hadamard" || phase === "superposition";
  const measureActive = phase === "measurement";

  return (
    <figure className="qrng-circuit">
      {controls}
      {toolbar}
      <div className="qrng-circuit-plot">
      <svg
        viewBox={`0 0 560 ${height}`}
        role="img"
        aria-label="Circuit: each of 8 qubits starts at 0, goes through a Hadamard gate, then is measured into one of 8 classical bits."
      >
        <rect
          className={`qrng-circuit-highlight${hadamardActive ? " is-active" : ""}`}
          x={circuitColumns.hadamard - 24}
          y={circuitTop - 18}
          width={48}
          height={qubits.length * circuitRowGap + 4}
        />
        <rect
          className={`qrng-circuit-highlight${measureActive ? " is-active" : ""}`}
          x={circuitColumns.measure - 24}
          y={circuitTop - 18}
          width={48}
          height={qubits.length * circuitRowGap + 4}
        />
        {qubits.map((qubit) => {
          const y = circuitTop + qubit * circuitRowGap;
          // Bitstrings are most-significant first, so qubit 0 is the last character.
          const position = 7 - qubit;
          const shown = isBitShown(position);
          return (
            <g key={qubit}>
              <text className="qrng-circuit-label" x={circuitColumns.label} y={y + 4}>
                q[{qubit}]
              </text>
              <text className="qrng-circuit-ket" x={circuitColumns.start - 30} y={y + 4}>
                |0⟩
              </text>
              <line className="qrng-circuit-wire" x1={circuitColumns.start} x2={circuitColumns.measure + 14} y1={y} y2={y} />
              <rect className="qrng-circuit-gate" x={circuitColumns.hadamard - 13} y={y - 13} width={26} height={26} />
              <text className="qrng-circuit-gate-text" x={circuitColumns.hadamard} y={y + 4}>
                H
              </text>
              <rect className="qrng-circuit-gate is-measure" x={circuitColumns.measure - 13} y={y - 13} width={26} height={26} />
              <path
                className="qrng-circuit-meter"
                d={`M ${circuitColumns.measure - 8} ${y + 5} A 8 8 0 0 1 ${circuitColumns.measure + 8} ${y + 5} M ${circuitColumns.measure} ${y + 5} L ${circuitColumns.measure + 6} ${y - 6}`}
              />
              <line
                className="qrng-circuit-classical"
                x1={circuitColumns.measure + 13}
                x2={circuitColumns.end - 40}
                y1={y}
                y2={y}
              />
              <text className="qrng-circuit-result-label" x={circuitColumns.end - 32} y={y + 4}>
                bit {qubit}
              </text>
              <text
                className={`qrng-circuit-result${
                  shown ? (bitstring[position] === "1" ? " is-one" : " is-zero") : ""
                }`}
                x={circuitColumns.end + 22}
                y={y + 4}
              >
                {shown ? bitstring[position] : "·"}
              </text>
            </g>
          );
        })}
        <line
          className="qrng-circuit-barrier"
          x1={circuitColumns.barrier}
          x2={circuitColumns.barrier}
          y1={circuitTop - 16}
          y2={circuitTop + 7 * circuitRowGap + 16}
        />
        <text className="qrng-circuit-column" x={circuitColumns.start - 30} y={classicalY + 14}>
          start
        </text>
        <text className="qrng-circuit-column" x={circuitColumns.hadamard} y={classicalY + 14} textAnchor="middle">
          ① Hadamard
        </text>
        <text className="qrng-circuit-column" x={circuitColumns.measure} y={classicalY + 14} textAnchor="middle">
          ② measure
        </text>
        <text className="qrng-circuit-column" x={circuitColumns.end - 32} y={classicalY + 14}>
          ③ result
        </text>
      </svg>
      </div>
    </figure>
  );
}
