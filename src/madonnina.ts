import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { trimmed, type At } from "./street";

/** Little sanctuary where Via Lamarmora meets Via Montello. */
export const MADONNINA: Point = [-44.7, 194];
/** Towards the junction. */
const HEADING = 1.08;
/** Corner of Parco Breda, by the crossroads of the Villaggio. */
export const CHAPEL: Point = [708.1, 155.4];
const CHAPEL_HEADING = 0.2;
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

const MANTLE = "#3f74b5",
  SKIN = "#e8bd9c";
/** Small open chapel at the end of Parco Breda, looking at the crossroads. */
function chapel(at: At, nav: Navigation) {
  const m = new Prop(at(CHAPEL), CHAPEL, CHAPEL_HEADING);
  const [half, back, front] = [1.4, -1.5, 1.5];
  m.box(0, -0.1, 0.15, 3.2, 0.25, 3.7, "#cfc8b8");
  for (const k of [-1, 1])
    m.box(k * (half - 0.1), 0.15, 0, 0.2, 2.35, front - back, PLASTER);
  m.box(0, 0.15, back + 0.1, half * 2, 2.35, 0.2, PLASTER);
  m.box(0, 0.15, back + 0.22, half * 2 - 0.4, 2.35, 0.04, "#e6cf98");
  m.arch(half, 0.85, 1.5, 2.5, front - 0.2, front, PLASTER);
  for (const [z0, z1] of [
    [back, back + 0.2],
    [front - 0.2, front],
  ])
    m.slab(
      [
        [-half, 2.5],
        [half, 2.5],
        [0, 3.4],
      ],
      z0,
      z1,
      PLASTER,
    );
  for (const k of [-1, 1]) {
    const roof: [number, number][] = [
      [k * 1.75, 2.28],
      [0, 3.4],
      [0, 3.55],
      [k * 1.75, 2.43],
    ];
    m.slab(k < 0 ? roof : roof.reverse(), back - 0.2, front + 0.3, "#a4573a");
  }
  m.box(0, 3.5, front, 0.07, 0.62, 0.07, "#4a4a48");
  m.box(0, 3.86, front, 0.36, 0.07, 0.07, "#4a4a48");
  // Altar with the statue, and flowers at her feet.
  m.box(0, 0.15, -0.8, 1.5, 0.65, 0.75, "#e3dccb");
  m.box(0, 0.8, -0.8, 1.6, 0.07, 0.85, WHITE);
  // Robe, open mantle and veil, joined hands and a gold crown.
  m.bar([0, 0.87, -0.8], [0, 1.75, -0.8], 0.25, 0.15, WHITE, 10);
  m.bar([0, 0.88, -0.92], [0, 1.86, -0.9], 0.31, 0.17, MANTLE, 10);
  m.ball(0, 1.92, -0.86, 0.17, MANTLE);
  m.ball(0, 1.9, -0.76, 0.12, SKIN);
  for (const k of [-1, 1])
    m.bar(
      [k * 0.2, 1.62, -0.82],
      [k * 0.02, 1.52, -0.6],
      0.07,
      0.05,
      MANTLE,
      6,
    );
  m.bar([0, 1.47, -0.59], [0, 1.66, -0.6], 0.05, 0.02, SKIN, 6);
  m.bar([0, 2.05, -0.84], [0, 2.12, -0.84], 0.09, 0.12, "#d9b24a", 8);
  for (const [i, x] of [-0.6, -0.4, 0.4, 0.6].entries())
    m.ball(x, 0.95, -0.6, 0.11, FLOWERS[i]);
  for (const k of [-1, 1]) {
    m.bar([k * 1.15, 0, 1.95], [k * 1.15, 0.35, 1.95], 0.14, 0.2, "#b0694a", 8);
    m.ball(k * 1.15, 0.48, 1.95, 0.22, "#55793b");
    m.ball(k * 1.15, 0.63, 1.98, 0.13, FLOWERS[0]);
    nav.addObstacle(m.spot(k * 1.15, 1.95), 0.2);
    nav.addWall(m.spot(k * half, back), m.spot(k * half, front));
    nav.addWall(m.spot(k * half, front), m.spot(k * 0.85, front));
  }
  nav.addWall(m.spot(-half, back), m.spot(half, back));
  nav.addWall(m.spot(-half, -0.4), m.spot(half, -0.4));
}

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

export function addSpeedCamera(
  at: At,
  nav: Navigation,
  point = SPEED_CAMERA,
  heading = -0.49,
) {
  // Its eyes look along the road, both ways.
  const m = new Prop(at(point), point, heading);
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
  nav.addObstacle(point, 0.4);
}

export function addMadonnina(at: At, nav: Navigation) {
  sanctuary(at, nav);
  chapel(at, nav);
  for (const line of HEDGES)
    for (let i = 1; i < line.length; i++)
      trimmed(at, nav, line[i - 1], line[i], 0.8);
  const place = new Prop(at(MADONNINA), MADONNINA, HEADING);
  // Two benches on each side, turned to the Madonna.
  for (const k of [-1, 1])
    for (const z of [3, 5.2])
      bench(at, nav, place.spot(k * 3, z), HEADING - (k * Math.PI) / 2);
  addSpeedCamera(at, nav);
}
