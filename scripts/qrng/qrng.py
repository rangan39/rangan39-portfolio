"""Quantum random number generator: 8 qubits, Hadamard, measure.

Each qubit is put into equal superposition with a Hadamard gate and measured,
so every bit is the outcome of a quantum measurement. On real hardware that
outcome is not determined in advance; on the local simulator it is ordinary
pseudo-randomness, which is useful for checking the circuit but not for entropy.

Usage:
    python qrng.py                         # 8-bit number on the local simulator
    python qrng.py --bits 16 --count 5
    python qrng.py --hardware --count 4096 --record [--backend ibm_kingston]
        # run on the least busy IBM Quantum device and write the run to
        # lib/qrng-runs.json, which the portfolio's Quantum RNG page reads.

Hardware runs need an IBM Quantum account saved once with
QiskitRuntimeService.save_account(...). Credentials are never written here.
"""

import argparse
import json
import math
from datetime import datetime, timezone
from pathlib import Path

from qiskit import QuantumCircuit
from qiskit.primitives import StatevectorSampler

RUNS_FILE = Path(__file__).resolve().parents[2] / "lib" / "qrng-runs.json"


def build_circuit(num_bits: int) -> QuantumCircuit:
    circuit = QuantumCircuit(num_bits)
    circuit.h(range(num_bits))
    circuit.measure_all()
    return circuit


def run_local(circuit: QuantumCircuit, shots: int) -> tuple[list[str], dict]:
    result = StatevectorSampler().run([circuit], shots=shots).result()
    return result[0].data.meas.get_bitstrings(), {"provider": "local", "backend": "statevector_sampler"}


def run_hardware(circuit: QuantumCircuit, shots: int, backend_name: str | None = None) -> tuple[list[str], dict]:
    from qiskit.transpiler.preset_passmanagers import generate_preset_pass_manager
    from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2

    service = QiskitRuntimeService()
    backend = (
        service.backend(backend_name)
        if backend_name
        else service.least_busy(operational=True, simulator=False)
    )
    print(f"Running on {backend.name} (may wait in queue)...")
    isa_circuit = generate_preset_pass_manager(backend=backend, optimization_level=1).run(circuit)
    job = SamplerV2(mode=backend).run([isa_circuit], shots=shots)
    print(f"Submitted job {job.job_id()}")
    result = job.result()
    physical_qubits = list(isa_circuit.layout.final_index_layout()) if isa_circuit.layout else None
    metadata = {
        "provider": "ibm",
        "backend": backend.name,
        "jobId": job.job_id(),
        "physicalQubits": physical_qubits,
        "transpiledDepth": isa_circuit.depth(),
    }
    return result[0].data.meas.get_bitstrings(), metadata


def summarize(bitstrings: list[str], num_bits: int) -> dict:
    """Per-qubit bias and a chi-squared uniformity check over all 2^n values."""
    shots = len(bitstrings)
    # Qiskit bitstrings put qubit 0 on the right, so index from the end.
    ones_fraction = [
        sum(bitstring[num_bits - 1 - qubit] == "1" for bitstring in bitstrings) / shots
        for qubit in range(num_bits)
    ]
    value_counts = [0] * (2**num_bits)
    for bitstring in bitstrings:
        value_counts[int(bitstring, 2)] += 1
    expected = shots / 2**num_bits
    chi_squared = sum((count - expected) ** 2 / expected for count in value_counts)
    total_ones = sum(fraction * shots for fraction in ones_fraction)
    return {
        "onesFractionByQubit": [round(fraction, 4) for fraction in ones_fraction],
        "overallOnesFraction": round(total_ones / (shots * num_bits), 4),
        "chiSquared": round(chi_squared, 2),
        "degreesOfFreedom": 2**num_bits - 1,
        # Standard error of a fair coin's ones-fraction for this many shots.
        "fairCoinStdError": round(math.sqrt(0.25 / shots), 4),
        "valueCounts": value_counts,
    }


def record_run(bitstrings: list[str], metadata: dict, num_bits: int) -> None:
    runs = json.loads(RUNS_FILE.read_text()) if RUNS_FILE.exists() else []
    runs.append(
        {
            **metadata,
            "recordedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "bits": num_bits,
            "shots": len(bitstrings),
            "stats": summarize(bitstrings, num_bits),
            "bitstrings": bitstrings,
        }
    )
    RUNS_FILE.write_text(json.dumps(runs, indent=2) + "\n")
    print(f"Recorded {len(bitstrings)} shots to {RUNS_FILE}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Quantum random number generator")
    parser.add_argument("--bits", type=int, default=8, help="bits per number (default 8)")
    parser.add_argument("--count", type=int, default=1, help="how many numbers / shots (default 1)")
    parser.add_argument("--hardware", action="store_true", help="use real IBM Quantum hardware")
    parser.add_argument("--record", action="store_true", help="append the run to lib/qrng-runs.json")
    parser.add_argument("--backend", help="IBM machine to use, e.g. ibm_kingston (default: least busy)")
    args = parser.parse_args()

    if args.bits < 1 or args.count < 1:
        parser.error("--bits and --count must be at least 1")
    if args.backend and not args.hardware:
        parser.error("--backend only applies to hardware runs; add --hardware")
    if args.record and not args.hardware:
        parser.error("--record only saves hardware runs; add --hardware")

    circuit = build_circuit(args.bits)
    print(circuit.draw())
    if args.hardware:
        bitstrings, metadata = run_hardware(circuit, args.count, args.backend)
    else:
        bitstrings, metadata = run_local(circuit, args.count)

    if args.record:
        record_run(bitstrings, metadata, args.bits)
        stats = summarize(bitstrings, args.bits)
        print(f"Ones fraction by qubit: {stats['onesFractionByQubit']}")
        print(f"Chi-squared: {stats['chiSquared']} on {stats['degreesOfFreedom']} degrees of freedom")
        return

    width = len(str(2**args.bits - 1))
    for bitstring in bitstrings:
        print(f"{int(bitstring, 2):>{width}}  ({bitstring})")


if __name__ == "__main__":
    main()
