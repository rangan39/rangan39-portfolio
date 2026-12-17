"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import * as THREE from "three";

export type BlochSpherePhase =
  | "idle"
  | "hadamard"
  | "superposition"
  | "measurement"
  | "complete";

type QubitBit = "0" | "1";
export type QubitBits = readonly [
  QubitBit,
  QubitBit,
  QubitBit,
  QubitBit,
  QubitBit,
  QubitBit,
  QubitBit,
  QubitBit,
];

export type BlochSphereProps = {
  phase: BlochSpherePhase;
  bits: QubitBits;
  revealedQubitCount: number;
  /** Rendered at the right of the header, e.g. the button that runs the circuit. */
  headerAction?: ReactNode;
  /** Rendered at the left of the header in place of the default label. */
  headerStart?: ReactNode;
  /** Rendered between the header and the spheres, e.g. step-by-step controls. */
  toolbar?: ReactNode;
};

type Vector = readonly [number, number, number];
type QubitState = { vector: Vector; label: string; color: string };

const sphereRadius = 0.72;
const arrowHeadLength = 0.16;

function getQubitPosition(index: number, compact: boolean) {
  const columns = compact ? 2 : 4;
  const rows = 8 / columns;
  const columnSpacing = compact ? 1.75 : 2.45;
  const rowSpacing = compact ? 2.1 : 2.5;

  return {
    x: ((index % columns) - (columns - 1) / 2) * columnSpacing,
    y: ((rows - 1) / 2 - Math.floor(index / columns)) * rowSpacing,
  };
}

function getQubitState(
  phase: BlochSpherePhase,
  index: number,
  bit: QubitBit,
  revealedQubitCount: number,
): QubitState {
  if (phase === "hadamard" || phase === "superposition") {
    return { vector: [1, 0, 0], label: "|+⟩", color: "#ffb000" };
  }

  const isRevealed =
    phase === "complete" ||
    (phase === "measurement" && index < revealedQubitCount);

  if (!isRevealed) {
    return phase === "idle"
      ? { vector: [0, 0, 1], label: "|0⟩", color: "#ffb000" }
      : { vector: [1, 0, 0], label: "|+⟩", color: "#ffb000" };
  }

  return {
    vector: bit === "1" ? [0, 0, -1] : [0, 0, 1],
    label: `|${bit}⟩`,
    color: bit === "1" ? "#34d399" : "#38bdf8",
  };
}

function worldDirection([x, y, z]: Vector) {
  return new THREE.Vector3(x, z, y).normalize();
}

function createSphereGrid() {
  const group = new THREE.Group();
  const material = new THREE.LineBasicMaterial({
    color: "#747d83",
    transparent: true,
    opacity: 0.62,
  });
  const steps = 48;

  const addLoop = (points: THREE.Vector3[]) => {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    group.add(new THREE.LineLoop(geometry, material));
  };

  for (let meridian = 0; meridian < 6; meridian += 1) {
    const longitude = (Math.PI * meridian) / 6;
    const points: THREE.Vector3[] = [];

    for (let step = 0; step < steps; step += 1) {
      const latitude = (Math.PI * step) / steps;
      points.push(
        new THREE.Vector3(
          sphereRadius * Math.sin(latitude) * Math.cos(longitude),
          sphereRadius * Math.cos(latitude),
          sphereRadius * Math.sin(latitude) * Math.sin(longitude),
        ),
      );
    }

    addLoop(points);
  }

  for (const latitude of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
    const points: THREE.Vector3[] = [];

    for (let step = 0; step < steps; step += 1) {
      const longitude = (2 * Math.PI * step) / steps;
      points.push(
        new THREE.Vector3(
          sphereRadius * Math.sin(latitude) * Math.cos(longitude),
          sphereRadius * Math.cos(latitude),
          sphereRadius * Math.sin(latitude) * Math.sin(longitude),
        ),
      );
    }

    addLoop(points);
  }

  return { group, material };
}

function SphereGrid() {
  const grid = useMemo(() => createSphereGrid(), []);

  useEffect(
    () => () => {
      grid.group.traverse((object) => {
        if (object instanceof THREE.Line) object.geometry.dispose();
      });
      grid.material.dispose();
    },
    [grid],
  );

  return <primitive object={grid.group} dispose={null} />;
}

function HadamardPath() {
  const line = useMemo(() => {
    const points: THREE.Vector3[] = [];

    for (let step = 0; step <= 32; step += 1) {
      const angle = (Math.PI * step) / 32;
      const cosine = Math.cos(angle);
      points.push(
        new THREE.Vector3(
          sphereRadius * (1 - cosine) / 2,
          sphereRadius * (1 + cosine) / 2,
          -sphereRadius * Math.sin(angle) / Math.sqrt(2),
        ),
      );
    }

    // WebGL ignores line widths above 1px, so draw the path as a thin tube.
    const curve = new THREE.CatmullRomCurve3(points);
    const geometry = new THREE.TubeGeometry(curve, 64, 0.022, 8, false);
    const material = new THREE.MeshBasicMaterial({
      color: "#ffb000",
      transparent: true,
      opacity: 0.85,
    });

    return new THREE.Mesh(geometry, material);
  }, []);

  useEffect(
    () => () => {
      line.geometry.dispose();
      line.material.dispose();
    },
    [line],
  );

  return <primitive object={line} dispose={null} />;
}

function QubitLabel({ text, color }: { text: string; color: string }) {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext("2d");

    if (!context) return null;

    context.font = '44px "Geist Mono", monospace';
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = color;
    context.fillText(text, canvas.width / 2, canvas.height / 2);

    const labelTexture = new THREE.CanvasTexture(canvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    return labelTexture;
  }, [color, text]);

  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture) return null;

  return (
    <sprite
      position={[0, sphereRadius + 0.36, 0]}
      scale={[1.65, 0.41, 1]}
      renderOrder={10}
    >
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}

function QubitSphere({
  index,
  phase,
  bit,
  revealedQubitCount,
}: {
  index: number;
  phase: BlochSpherePhase;
  bit: QubitBit;
  revealedQubitCount: number;
}) {
  const arrow = useRef<THREE.Group>(null);
  const animationStart = useRef<number | null>(null);
  const { size } = useThree();
  const state = getQubitState(phase, index, bit, revealedQubitCount);
  const position = getQubitPosition(index, size.width < 600);
  const [vectorX, vectorY, vectorZ] = state.vector;

  useEffect(() => {
    animationStart.current = null;
    if (phase === "hadamard" || !arrow.current) return;
    arrow.current.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      worldDirection([vectorX, vectorY, vectorZ]),
    );
  }, [phase, vectorX, vectorY, vectorZ]);

  useFrame(({ clock }) => {
    if (phase !== "hadamard" || !arrow.current) return;

    if (animationStart.current === null) {
      animationStart.current = clock.elapsedTime;
    }

    const progress = THREE.MathUtils.clamp(
      (clock.elapsedTime - animationStart.current) / 0.76,
      0,
      1,
    );
    const angle = Math.PI * progress;
    const cosine = Math.cos(angle);
    const direction = new THREE.Vector3(
      (1 - cosine) / 2,
      (1 + cosine) / 2,
      -Math.sin(angle) / Math.sqrt(2),
    ).normalize();

    arrow.current.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction,
    );
  });

  if (!position) return null;

  return (
    <group position={[position.x, position.y, 0]}>
      <mesh>
        <sphereGeometry args={[sphereRadius, 32, 24]} />
        <meshBasicMaterial
          color="#26343b"
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <SphereGrid />
      {(phase === "hadamard" || phase === "superposition") && (
        <HadamardPath />
      )}
      <group ref={arrow}>
        {/* A pure state is a unit vector, so the cone's tip sits exactly on the surface. */}
        <mesh position={[0, (sphereRadius - arrowHeadLength) / 2, 0]}>
          <cylinderGeometry
            args={[0.018, 0.018, sphereRadius - arrowHeadLength, 8]}
          />
          <meshBasicMaterial color={state.color} />
        </mesh>
        <mesh position={[0, sphereRadius - arrowHeadLength / 2, 0]}>
          <coneGeometry args={[0.08, arrowHeadLength, 12]} />
          <meshBasicMaterial color={state.color} />
        </mesh>
      </group>
      {/* Bits arrive most-significant first, so the leftmost sphere is qubit 7. */}
      <QubitLabel
        text={`q[${7 - index}] · ${state.label}`}
        color={state.color}
      />
    </group>
  );
}

function FitCamera() {
  const { camera, size } = useThree();

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || !size.width || !size.height) {
      return;
    }

    const compact = size.width < 600;
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov =
      2 * Math.atan(Math.tan(verticalFov / 2) * (size.width / size.height));
    const frameHeight = compact ? 8.2 : 4.7;
    const frameWidth = compact ? 3.6 : 10.4;
    const verticalDistance = frameHeight / (2 * Math.tan(verticalFov / 2));
    const horizontalDistance =
      frameWidth / (2 * Math.tan(horizontalFov / 2));

    camera.position.set(0, 0, Math.max(verticalDistance, horizontalDistance) * 1.12);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.height, size.width]);

  return null;
}

function CameraControls() {
  const { camera, gl } = useThree();
  const controls = useMemo(
    () => {
      const instance = new OrbitControls(camera, gl.domElement);
      instance.enablePan = false;
      instance.enableZoom = false;
      instance.enableDamping = true;
      instance.minPolarAngle = Math.PI * 0.18;
      instance.maxPolarAngle = Math.PI * 0.82;
      instance.target.set(0, 0, 0);
      return instance;
    },
    [camera, gl.domElement],
  );

  useEffect(() => () => controls.dispose(), [controls]);

  useFrame(() => controls.update());
  return null;
}

export default function BlochSphere({
  phase,
  bits,
  revealedQubitCount,
  headerAction,
  headerStart,
  toolbar,
}: BlochSphereProps) {
  const states = bits.map((bit, index) =>
    getQubitState(phase, index, bit, revealedQubitCount),
  );
  const stateDescription = states
    .map((state, index) => `q${index} ${state.label}`)
    .join(", ");

  return (
    <figure className="qrng-bloch-card">
      <div className="qrng-bloch-heading">
        {headerStart ?? (
          <div>
            <span className="qrng-bloch-kicker">8 qubits · drag to rotate</span>
          </div>
        )}
        {headerAction}
      </div>
      {toolbar}
      <div className="qrng-bloch-plot-wrap">
        <div
          className="qrng-bloch-plot"
          role="img"
          aria-label={`Interactive Bloch spheres. ${stateDescription}`}
        >
          <Canvas
            camera={{ position: [0, 0, 12], fov: 36, near: 0.1, far: 100 }}
            dpr={[1, 2]}
            gl={{ alpha: true, antialias: true }}
            fallback={
              <p className="qrng-bloch-error" role="alert">
                WebGL is unavailable, so the 3D sphere preview cannot render.
              </p>
            }
          >
            <FitCamera />
            <CameraControls />
            {bits.map((bit, index) => (
              <QubitSphere
                key={index}
                index={index}
                phase={phase}
                bit={bit}
                revealedQubitCount={revealedQubitCount}
              />
            ))}
          </Canvas>
        </div>
      </div>
      <figcaption className="qrng-bloch-caption">
        <span>
          {phase === "idle"
            ? "Every qubit starts pointing up: a definite 0"
            : phase === "hadamard"
              ? "The Hadamard gate tips each arrow onto its side"
              : phase === "superposition"
                ? "On its side: ideally an equal chance of 0 or 1"
                : "Measured: each arrow snapped up (0) or down (1)"}
        </span>
        <span className="qrng-bloch-credit">
          drag to rotate ·{" "}
        <a
          href="https://github.com/kherb27/Blochy"
          target="_blank"
          rel="noreferrer"
        >
          based on Blochy (MIT)
        </a>
        </span>
      </figcaption>
    </figure>
  );
}
