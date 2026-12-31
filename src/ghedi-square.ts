import type * as THREE from "three";
import type { Point } from "./geo";
import { BRONZE, Prop } from "./monuments";
import { shrub, trimmed } from "./street";
import type { Works } from "./town-code";

const BRICKS = "#b3936c",
  MARBLE = "#e9e6dc",
  GREY = "#8b8d86",
  STONES = "#c9c7be";

export const FALLEN: Point = [-1203.1, -16378.8];
const TURN = -0.06;

/** Infantryman with a dagger held to his chest, his mother seated beside. */
function sacrificio(m: Prop) {
  const y = 1.45,
    dark = "#3f4a44";
  m.box(-0.35, 0.16, 0, 0.95, 0.2, 0.95, MARBLE);
  m.box(-0.35, 0.36, 0, 0.8, 1.1, 0.8, "#f3f1ea", 0.04);
  m.box(0.55, 0.16, 0.1, 0.8, 0.55, 0.85, "#f3f1ea", 0.03);
  for (const k of [-0.11, 0.11])
    m.bar([-0.35 + k, y, 0], [-0.35 + k * 0.8, y + 0.95, 0], 0.1, 0.13, dark);
  m.box(-0.35, y + 0.55, -0.02, 0.5, 0.95, 0.34, BRONZE, 0.03);
  m.ball(-0.35, y + 1.72, 0.03, 0.15, dark);
  for (const k of [-1, 1]) {
    m.bar(
      [-0.35 + k * 0.27, y + 1.42, 0],
      [-0.35 + k * 0.3, y + 1.08, 0.12],
      0.085,
      0.075,
      BRONZE,
      6,
    );
    m.bar(
      [-0.35 + k * 0.3, y + 1.08, 0.12],
      [-0.35, y + 1.25, 0.27],
      0.075,
      0.06,
      BRONZE,
      6,
    );
  }
  m.bar([-0.35, y + 0.98, 0.3], [-0.35, y + 1.42, 0.28], 0.015, 0.03, dark, 5);
  const s = 0.71;
  m.box(0.55, s, 0.12, 0.72, 0.62, 0.78, BRONZE, 0.1);
  m.box(0.5, s + 0.55, 0, 0.46, 0.6, 0.36, BRONZE, 0.07);
  m.ball(0.42, s + 1.28, 0.06, 0.15, dark);
  m.box(0.42, s + 1.2, -0.05, 0.3, 0.26, 0.2, BRONZE, 0.05);
  m.bar([0.32, s + 1.05, 0.08], [-0.02, s + 1.15, 0.12], 0.07, 0.05, BRONZE, 6);
  // Laurel wreath with its ribbon, leaning on the plinth.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.ball(
      -0.3 + Math.sin(a) * 0.36,
      0.6 + Math.cos(a) * 0.36,
      0.56,
      0.12,
      i % 3 ? "#3f6b3a" : "#b8582f",
    );
  }
  ["#2f8f4a", "#f2f2ee", "#c23b35"].forEach((color, i) =>
    m.box(-0.39 + i * 0.09, 0.3, 0.68, 0.09, 0.55, 0.02, color),
  );
}

/** Memorial by Bernardino Boifava (1924) in front of its brick arcade. */
function memorial({ at, nav }: Works) {
  const layers = at(FALLEN),
    m = new Prop(layers, FALLEN, TURN);
  m.box(0, 0, 0.6, 8.6, 0.16, 8.4, STONES);
  m.box(0, 0, 5, 5, 0.1, 0.5, "#d6d3c8");
  sacrificio(m);
  nav.addObstacle(m.spot(0.05, 0.1), 1.05);
  // Six arches on a shallow curve, a tablet with the names in each.
  const R = 11,
    n = 6,
    step = 0.128;
  const on = (k: number): [Point, number] => {
    const a = (k - (n - 1) / 2) * step;
    return [m.spot(Math.sin(a) * R, R - 4.9 - Math.cos(a) * R), TURN - a];
  };
  for (let k = 0; k < n; k++) {
    const [p, heading] = on(k);
    const wall = new Prop(layers, p, heading, "brick");
    wall.arch(0.72, 0.5, 1.75, 2.85, -0.2, 0.2, BRICKS);
    wall.box(0, 0, 0, 1, 0.55, 0.36, BRICKS);
    const trim = new Prop(layers, p, heading);
    trim.box(0, 2.85, 0, 1.5, 0.1, 0.52, "#9a7a55");
    trim.box(0, 0.55, 0, 1, 0.06, 0.42, "#cfcabd");
    trim.box(0, 0.61, 0, 0.78, 1.45, 0.14, GREY);
    for (let i = 0; i < 7; i++)
      trim.box(0, 0.78 + i * 0.17, 0, 0.6, 0.05, 0.17, "#6d706b");
    nav.addWall(trim.spot(-0.75, 0), trim.spot(0.75, 0));
  }
  for (const k of [-1, 1]) {
    const [p, heading] = on(k < 0 ? -0.86 : n - 0.14);
    new Prop(layers, p, heading, "brick").box(0, 0, 0, 0.5, 2.95, 0.5, BRICKS);
    // Brick beds with the flagpoles on their white blocks.
    const x = k * 3.1,
      z = 4.4;
    new Prop(layers, FALLEN, TURN, "brick").box(x, 0, z, 2, 0.42, 1.5, BRICKS);
    m.box(x, 0.42, z, 1.7, 0.03, 1.2, "#dcd9cf");
    m.box(x, 0.42, z, 0.62, 0.7, 0.62, "#f3f1ea", 0.06);
    m.flag(x, z, 7.5);
    nav.addObstacle(m.spot(x, z), 0.95);
    shrub(at, m.spot(k * 1.9, 0.6), 0.32, ["#e2b33c", "#d9572f"]);
    trimmed(at, nav, m.spot(k * 4.5, -3.2), m.spot(k * 4.5, 3.6), 0.95);
  }
}

export const FOUNTAIN: Point = [-1211.4, -16281.9];
const SLANT = -0.08,
  HALF = 7.1;

/** Long pink basin; water comes over the white wall at its back. */
function fountain({ at, nav }: Works) {
  const layers = at(FOUNTAIN),
    m = new Prop(layers, FOUNTAIN, SLANT);
  const PINK = "#cfa594",
    CAP = "#efe9df";
  m.box(0, 0.02, 0, HALF * 2 - 0.4, 0.34, 3.4, "#6fa5b0");
  for (const z of [-1.8, 1.8]) {
    m.box(0, 0, z, HALF * 2, 0.55, 0.36, PINK);
    m.box(0, 0.55, z, HALF * 2 + 0.1, 0.08, 0.46, CAP);
  }
  for (const x of [-HALF, HALF]) {
    m.box(x, 0, 0, 0.36, 0.55, 3.9, PINK);
    m.box(x, 0.55, 0, 0.46, 0.08, 4, CAP);
  }
  m.box(0, 0, -2.55, 9.4, 1.45, 1.3, "#efece3");
  m.box(0, 1.45, -2.2, 6.4, 0.06, 0.7, "#8fbcc6");
  m.box(0, 1.45, -3.02, 9.4, 0.18, 0.35, CAP);
  // The sheet of water between hanging greenery.
  m.box(0, 1.4, -1.86, 5.4, 0.1, 0.12, "#d9d5ca");
  m.box(0, 0.36, -1.83, 5.2, 1.06, 0.05, "#a9cfd8");
  for (let i = 0; i < 8; i++) {
    const x = (i < 4 ? -4.5 : 2.9) + (i % 4) * 0.55;
    m.box(x, 0.75 - (i % 3) * 0.12, -1.86, 0.5, 0.95, 0.3, "#3f6a35", 0.05);
  }
  for (const k of [-1, 1]) {
    // Pebbled ends with an olive and a cordyline.
    m.box(k * 5.9, 0.3, 0, 2, 0.2, 3.2, "#d8d6ce");
    m.bar([k * 6.2, 0.4, -0.4], [k * 6.1, 1.5, -0.3], 0.12, 0.07, "#7a6a52", 6);
    m.ball(k * 6.1, 1.95, -0.3, 0.75, "#7f9470");
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      m.bar(
        [k * 5.5, 0.45, 0.9],
        [k * 5.5 + Math.sin(a) * 0.6, 1.25, 0.9 + Math.cos(a) * 0.5],
        0.07,
        0.01,
        "#6d7f3d",
        4,
      );
    }
  }
  const ring = [
    m.spot(-HALF - 0.2, -3.2),
    m.spot(HALF + 0.2, -3.2),
    m.spot(HALF + 0.2, 2),
    m.spot(-HALF - 0.2, 2),
  ];
  ring.forEach((p, i) => nav.addWall(p, ring[(i + 1) % 4]));
}

type Spray = (
  scene: THREE.Scene,
  p: Point,
  count: number,
  drop: (seconds: number, i: number) => [number, number, number],
) => (seconds: number, viewer: Point) => void;
/** Five jets along the basin and the drops of the fall. */
export function playGhediFountain(scene: THREE.Scene, spray: Spray) {
  return spray(scene, FOUNTAIN, 110, (seconds, i) => {
    const k = (seconds * 0.85 + i * 0.137) % 1;
    const jet = i % 5;
    const [x, y, z] =
      i < 70
        ? [
            -3.6 + jet * 1.8 + ((i % 7) - 3) * 0.05 * k,
            0.36 + (jet % 2 ? 5.2 : 6.6) * (k - k * k),
            0.3 + ((i % 3) - 1) * 0.12 * k,
          ]
        : [-2.6 + (i - 70) * 0.133, 1.45 - k * k * 1.1, -1.75 + k * 0.45];
    return [Math.hypot(x, z), y, Math.atan2(x, z) + SLANT];
  });
}

export function addGhediSquare(works: Works) {
  memorial(works);
  fountain(works);
}
