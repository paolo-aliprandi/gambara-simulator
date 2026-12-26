import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { trimmed, type At } from "./street";

/** Little sanctuary where Via Lamarmora meets Via Montello. */
export const MADONNINA: Point = [-44.7, 194];
/** Towards the junction. */
const HEADING = 1.08;
/** Orange speed camera, at the way into Piazza Avis. */
export const SPEED_CAMERA: Point = [-41, 179.7];

const PLASTER = "#f3eee2",
  WHITE = "#fbfaf5",
  ORANGE = "#ee5a2c",
  FLOWERS = ["#d2495a", "#e58a3a", "#e7a6b8", "#f3d24f"];
/** Clipped hedges around the garden, open towards the square. */
const HEDGES: Point[][] = [
  [
    [-45.5, 182.9],
    [-42, 181.6],
    [-32.9, 198.1],
    [-35.4, 200.8],
    [-38.2, 203.8],
    [-51.6, 203.8],
    [-55.7, 198.9],
    [-55.8, 195.5],
    [-52, 189.4],
  ],
];

function sanctuary(at: At, nav: Navigation) {
  const m = new Prop(at(MADONNINA), MADONNINA, HEADING);
  m.box(0, 0, 0.2, 5, 0.18, 2.6, "#cfc8b8");
  // Blue niche behind a round arch, between two low curved wings.
  m.box(0, 0.18, -0.6, 2.7, 2.6, 0.3, "#6f9fcb");
  m.box(0, 0.18, -0.8, 2.9, 2.82, 0.14, PLASTER);
  m.arch(1.45, 0.75, 2, 3, -0.45, 0.6, PLASTER);
  m.box(0, 0.18, 0.05, 1.5, 0.75, 1.1, PLASTER);
  m.slab(
    [
      [-1.45, 3],
      [1.45, 3],
      [0, 3.75],
    ],
    -0.75,
    0.6,
    PLASTER,
  );
  for (const k of [-1, 1]) {
    const roof: [number, number][] = [
      [k * 1.9, 2.78],
      [0, 3.76],
      [0, 3.94],
      [k * 1.9, 2.96],
    ];
    m.slab(k < 0 ? roof : roof.reverse(), -1, 1, "#a4573a");
    m.box(k * 1.95, 0.18, -0.2, 1, 1.15, 0.7, PLASTER);
    m.box(k * 1.95, 1.33, -0.2, 1.1, 0.1, 0.8, "#d8d1c0");
  }
  // The Madonna, white, with a pale blue mantle.
  m.bar([0, 0.93, 0], [0, 1.75, 0], 0.26, 0.13, WHITE, 8);
  m.bar([0, 1, -0.06], [0, 1.95, -0.06], 0.29, 0.14, "#c5daec", 8);
  m.ball(0, 1.95, 0.03, 0.13, WHITE);
  m.box(0, 3.9, 0, 0.07, 0.7, 0.07, "#4a4a48");
  m.box(0, 4.3, 0, 0.4, 0.07, 0.07, "#4a4a48");
  for (let i = 0; i < 9; i++) {
    m.ball((i - 4) * 0.16, 1, 0.45, 0.1, FLOWERS[i % 4]);
    m.ball((i - 4) * 0.5, 0.32, 1.25, 0.17, FLOWERS[(i + 1) % 4]);
  }
  nav.addWall(m.spot(-2.5, 0), m.spot(2.5, 0));
  nav.addObstacle(m.spot(0, 0.2), 1);
}

function bench(at: At, nav: Navigation, p: Point, heading: number) {
  const m = new Prop(at(p), p, heading, "detail");
  for (const z of [-0.14, 0.02, 0.18])
    m.box(0, 0.42, z, 1.7, 0.05, 0.13, WHITE);
  for (const y of [0.58, 0.74, 0.9]) m.box(0, y, -0.26, 1.7, 0.11, 0.05, WHITE);
  for (const x of [-0.8, 0.8]) {
    m.box(x, 0, 0.18, 0.08, 0.64, 0.08, WHITE);
    m.box(x, 0, -0.24, 0.08, 1, 0.08, WHITE);
    m.box(x, 0.62, -0.02, 0.1, 0.05, 0.5, WHITE);
  }
  nav.addWall(m.spot(-0.85, 0), m.spot(0.85, 0));
}

function speedCamera(at: At, nav: Navigation) {
  // Its eyes look along the road, both ways.
  const m = new Prop(at(SPEED_CAMERA), SPEED_CAMERA, -0.49);
  m.bar([0, 0, 0], [0, 0.12, 0], 0.42, 0.42, "#c94a22", 14);
  m.bar([0, 0.12, 0], [0, 1.85, 0], 0.36, 0.36, ORANGE, 14);
  m.bar([0, 1.85, 0], [0, 1.92, 0], 0.39, 0.39, "#c94a22", 14);
  for (const side of [-1, 1]) {
    for (const x of [-0.13, 0.13])
      m.box(x, 1.2, side * 0.34, 0.16, 0.12, 0.08, "#1c1f22");
    m.box(0, 1.55, side * 0.34, 0.24, 0.14, 0.07, WHITE);
    for (const y of [0.35, 0.55, 0.75])
      m.box(0, y, side * 0.34, 0.3, 0.09, 0.07, "#f6c62c");
  }
  nav.addObstacle(SPEED_CAMERA, 0.4);
}

export function addMadonnina(at: At, nav: Navigation) {
  sanctuary(at, nav);
  for (const line of HEDGES)
    for (let i = 1; i < line.length; i++)
      trimmed(at, nav, line[i - 1], line[i], 0.8);
  const place = new Prop(at(MADONNINA), MADONNINA, HEADING);
  // Two benches on each side, turned to the Madonna.
  for (const k of [-1, 1])
    for (const z of [3, 5.2])
      bench(at, nav, place.spot(k * 3, z), HEADING - (k * Math.PI) / 2);
  speedCamera(at, nav);
}
