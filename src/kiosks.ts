import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { facing, type At } from "./street";
import { elevation } from "./terrain";

/** Two kiosks by the car park next to Piazza Avis, where OSM has them. */
export const WATER: Point = [-185.6, 190.5];
export const DAIRY: Point = [-174.1, 190.8];
/** Both look north, at the car park. */
const HEADING = Math.PI;

const WHITE = "#f1f3f2",
  STEEL = "#a9b0b3",
  DARK = "#2f383d",
  WOOD = "#a8713f",
  BEAM = "#7b4e2b";

function solid(m: Prop, nav: Navigation, half: number, deep: number) {
  const corners = [
    m.spot(-half, -deep),
    m.spot(half, -deep),
    m.spot(half, deep),
    m.spot(-half, deep),
  ];
  corners.forEach((p, i) => nav.addWall(p, corners[(i + 1) % 4]));
}
/** Front of a kiosk, for its lettering. */
function face(at: At, m: Prop, half: number, z: number) {
  const [a, b] = [m.spot(-half, z), m.spot(half, z)];
  return facing(a, b, m.spot(0, z + 5), at(a));
}

/** Punto Acqua: still and sparkling water on tap. */
export function punto(
  p: Point,
  heading: number,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  const BLUE = "#1f77b8",
    SKY = "#7fc4e8";
  const m = new Prop(at(p), p, heading);
  const [half, deep] = [1.35, 0.85];
  m.box(0, -0.1, 0.2, 3.3, 0.22, 2.5, "#c9c5ba");
  m.box(0, 0.12, 0, half * 2, 2.4, deep * 2, WHITE);
  for (const k of [-1, 1])
    m.box(k * half, 0.12, 0, 0.14, 2.42, deep * 2 + 0.06, BLUE);
  m.box(0, 2.52, 0.25, 3.3, 0.16, 2.5, BLUE);
  m.box(0, 2.68, 0.25, 3, 0.1, 2.2, SKY);
  for (const k of [-1, 1]) {
    const x = k * 0.62;
    // Niche with its tap, grille and button.
    m.box(x, 0.85, deep, 0.85, 0.95, 0.04, DARK);
    m.box(x, 0.78, deep + 0.14, 0.95, 0.07, 0.3, STEEL);
    m.box(x, 1.62, deep + 0.09, 0.12, 0.1, 0.18, STEEL);
    m.bar([x, 1.46, deep + 0.15], [x, 1.62, deep + 0.15], 0.03, 0.03, STEEL, 6);
    m.box(x + 0.3, 1.5, deep + 0.03, 0.1, 0.1, 0.03, k < 0 ? SKY : "#58b368");
    m.box(x, 0.3, deep + 0.01, 0.85, 0.36, 0.03, SKY);
  }
  // A bottle being filled.
  m.bar([-0.62, 0.85, 1], [-0.62, 1.15, 1], 0.06, 0.06, "#a5d8ee", 6);
  m.bar([-0.62, 1.15, 1], [-0.62, 1.27, 1], 0.05, 0.02, "#a5d8ee", 6);
  solid(m, nav, half, deep);
  const w = face(at, m, half, deep);
  const lift = elevation(p);
  signs.add("PUNTO ACQUA", w, half, 2.02, 2.4, lift, BLUE, 0.05, 0.4);
  signs.add("naturale", w, half - 0.62, 0.38, 0.75, lift, SKY, 0.05, 0.2);
  signs.add("gassata", w, half + 0.62, 0.38, 0.75, lift, SKY, 0.05, 0.2);
}

/** Milk, yogurt and other things from the farms around, day and night. */
export function dairy(
  p: Point,
  heading: number,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  const m = new Prop(at(p), p, heading);
  const [half, deep] = [1.7, 1.05];
  m.box(0, -0.1, 0.25, 4, 0.22, 3, "#c9c5ba");
  m.box(0, 0.12, 0, half * 2, 2.35, deep * 2, WOOD);
  for (let y = 0.45; y < 2.4; y += 0.33)
    m.box(0, y, 0, half * 2 + 0.03, 0.03, deep * 2 + 0.03, BEAM);
  for (const x of [-half, half])
    for (const z of [-deep, deep]) m.box(x, 0.12, z, 0.16, 2.35, 0.16, BEAM);
  // Little gabled roof, coming forward over the customers.
  for (const [z0, z1] of [
    [-deep, -deep + 0.1],
    [deep - 0.1, deep],
  ])
    m.slab(
      [
        [-half, 2.47],
        [half, 2.47],
        [0, 3.25],
      ],
      z0,
      z1,
      WOOD,
    );
  for (const k of [-1, 1]) {
    const roof: [number, number][] = [
      [k * 2.1, 2.28],
      [0, 3.25],
      [0, 3.39],
      [k * 2.1, 2.42],
    ];
    m.slab(k < 0 ? roof : roof.reverse(), -deep - 0.25, deep + 0.75, "#9c4a33");
  }
  // Milk on tap on one side, a machine with shelves on the other.
  m.box(-0.8, 0.3, deep + 0.02, 1.3, 1.65, 0.08, WHITE);
  m.box(-0.8, 0.95, deep + 0.07, 0.6, 0.6, 0.02, DARK);
  m.box(-0.8, 0.9, deep + 0.15, 0.7, 0.05, 0.2, STEEL);
  m.bar([-0.8, 0.95, 1.2], [-0.8, 1.2, 1.2], 0.06, 0.05, "#fbfaf4", 6);
  m.box(-0.35, 1.2, deep + 0.07, 0.16, 0.3, 0.02, "#58b368");
  m.box(0.8, 0.3, deep + 0.02, 1.3, 1.65, 0.08, "#3f7d4a");
  m.box(0.7, 0.65, deep + 0.07, 0.95, 1.2, 0.02, "#dfe9ea");
  m.box(1.32, 1.05, deep + 0.07, 0.14, 0.4, 0.02, DARK);
  m.box(0.7, 0.38, deep + 0.07, 0.8, 0.18, 0.02, DARK);
  const goods = ["#fbfaf4", "#e88fa5", "#f0cf5a", "#8aa7d8", "#d8a55a"];
  for (let row = 0; row < 3; row++) {
    const y = 0.72 + row * 0.38;
    m.box(0.7, y - 0.03, deep + 0.09, 0.95, 0.03, 0.04, STEEL);
    for (let i = 0; i < 5; i++)
      m.box(
        0.34 + i * 0.18,
        y,
        deep + 0.1,
        0.11,
        0.2,
        0.05,
        goods[(i + row * 2) % 5],
      );
  }
  // Milk churn
  const churn: [number, number] = [-2.15, 1.05];
  m.bar([churn[0], 0, churn[1]], [churn[0], 0.5, churn[1]], 0.2, 0.2, STEEL);
  m.bar(
    [churn[0], 0.5, churn[1]],
    [churn[0], 0.65, churn[1]],
    0.2,
    0.11,
    STEEL,
  );
  m.bar(
    [churn[0], 0.65, churn[1]],
    [churn[0], 0.75, churn[1]],
    0.14,
    0.14,
    STEEL,
  );
  nav.addObstacle(m.spot(...churn), 0.22);
  solid(m, nav, half, deep);
  const w = face(at, m, half, deep);
  const lift = elevation(p);
  signs.add("LATTE · YOGURT", w, half, 2.02, 3, lift, "#fbf6e6", 0.12, 0.38);
  signs.add(
    "Prodotti delle cascine",
    w,
    half,
    2.45,
    1.7,
    lift,
    "#3f7d4a",
    0.06,
    0.24,
  );
}

export function addKiosks(at: At, nav: Navigation, signs: Signs) {
  punto(WATER, HEADING, at, nav, signs);
  dairy(DAIRY, HEADING, at, nav, signs);
}
