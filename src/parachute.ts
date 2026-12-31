import * as THREE from "three";
import type { Point } from "./geo";

/** Metres per second, going down under the canopy. */
const SINK = 6;
const DIVE = 13;
const GRAVITY = 14;

/** Whoever has left a jet, until their feet touch something. */
export type Drop = {
  y: number;
  climb: number;
  velocity: Point;
  /** From 0, packed, to 1. */
  open: number;
};
/** Thrown up by the seat, with the speed of the jet. */
export const eject = (y: number, velocity: Point): Drop => ({
  y: y + 1.5,
  climb: 24,
  velocity,
  open: 0,
});
/** `steer` is where one pulls the cords, up to a length of 1. */
export function descend(d: Drop, steer: Point, dive: boolean, dt: number) {
  if (d.climb < 4) d.open = Math.min(1, d.open + dt / 0.8);
  const ease = 1 - Math.exp(-(0.6 + d.open) * dt);
  const reach = 7 * d.open;
  d.velocity = [
    d.velocity[0] + (steer[0] * reach - d.velocity[0]) * ease,
    d.velocity[1] + (steer[1] * reach - d.velocity[1]) * ease,
  ];
  const slowest = -(dive ? DIVE : SINK) / Math.max(0.2, d.open);
  if (d.climb > slowest) d.climb = Math.max(slowest, d.climb - GRAVITY * dt);
  else d.climb += (slowest - d.climb) * (1 - Math.exp(-6 * dt));
  d.y += d.climb * dt;
}

const GORES = 12;
/** A striped canopy and its cords, above whoever hangs from it. */
export function createParachute(): THREE.Group {
  const position: number[] = [],
    color: number[] = [],
    cords: number[] = [];
  const at = (i: number, ring: number): [number, number, number] => {
    const a = (i / GORES) * Math.PI * 2;
    const r = [0.25, 1.7, 2.6][ring],
      y = [6.6, 6.1, 4.9][ring];
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let i = 0; i < GORES; i++) {
    const tint = new THREE.Color(i % 2 ? "#f1ede2" : "#e2762c");
    for (const ring of [0, 1]) {
      const [a, b, c, d] = [
        at(i, ring),
        at(i + 1, ring),
        at(i + 1, ring + 1),
        at(i, ring + 1),
      ];
      position.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let k = 0; k < 6; k++) color.push(tint.r, tint.g, tint.b);
    }
    cords.push(...at(i, 2), i % 6 < 3 ? 0.2 : -0.2, 1.4, 0);
  }
  const canopy = new THREE.BufferGeometry();
  canopy.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(position, 3),
  );
  canopy.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  canopy.computeVertexNormals();
  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.Float32BufferAttribute(cords, 3));
  const cloth = new THREE.Mesh(
    canopy,
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    }),
  );
  cloth.castShadow = true;
  const group = new THREE.Group();
  group.add(
    cloth,
    new THREE.LineSegments(
      lines,
      new THREE.LineBasicMaterial({ color: "#d8d4c8" }),
    ),
  );
  group.visible = false;
  return group;
}
