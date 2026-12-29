import type { Point } from "./geo";
import { arched, bays, type Row } from "./gottolengo-square";
import { gable } from "./landmarks";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { bench, onWall, pane, planter, Site, type Pane } from "./site";
import { outward, type At, type Paving } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

const WHITE = "#f6f3ea",
  STONE = "#d8d3c6",
  WOOD = "#5a3524",
  BROWN = "#6b4030",
  IRON = "#33302d";

/** Orange-red, with quoins, a green band under the attic and the flags. */
function townHall(data: WorldData, at: At, signs: Signs) {
  const site = new Site(data, at, "re-v775");
  const SHUT: Pane = { frame: "#d9d2c3", roller: [1, BROWN], border: 0.06 };
  const BARS: Pane = { frame: "#d9d2c3", glass: "#39434a", bars: true };
  const rows: Row[] = [
    { y: 1.35, w: 1.05, h: 1.8, pane: { ...BARS, border: 0.06 } },
    { y: 4.75, w: 1.05, h: 1.75, pane: SHUT },
    { y: 7.95, w: 0.9, h: 0.6, pane: { frame: "#c14b2c", glass: "#2f3438" } },
  ];
  const front = site.wall([6170.5, -2624.6]);
  for (const w of site.walls()) {
    const L = w.length;
    if (L < 2.5) continue;
    w.slab([0, L, 0, 0.8], 0.09, "#dedad0");
    w.slab([0, L, 7.35, 7.5], 0.12, "#8fbf3f");
    w.slab([-0.3, L + 0.3, 9.35, 9.7], 0.45, "#e6dfce");
    for (const side of [0, 1])
      for (let y = 0.8, i = 0; y < 7.2; y += 0.45, i++) {
        const size = i % 2 ? 0.35 : 0.6;
        const from = side ? L - size : 0;
        w.slab([from, from + size, y, y + 0.39], 0.07, "#e9e5da");
      }
    if (w.a[0] === front.a[0] && w.a[1] === front.a[1]) continue;
    bays(w, Math.max(1, Math.round(L / 3.4)), rows);
  }
  const L = front.length;
  bays(front, 5, rows, [0]);
  // The portal stands at the western end, on the right of who looks at it.
  const door = L / 10 + 0.3;
  arched(front, [door, 0, 2.5, 3.7], 0.1, "#eeeadf");
  arched(front, [door, 0, 1.8, 3.25], 0.13, WOOD);
  front.slab([door - 0.03, door + 0.03, 0, 3.1], 0.16, "#3a2217");
  front.slab([door - 0.9, door + 0.9, 2.3, 2.42], 0.16, "#3a2217");
  signs.add(
    "M U N I C I P I O",
    front,
    L / 2 + 0.6,
    6.68,
    6.4,
    site.floor,
    "#dd5a36",
    0.05,
    0.56,
    "#26211f",
  );
  // Letter box and notice board.
  front.slab([door + 1.75, door + 2.25, 1.05, 1.85], 0.3, "#c8252b");
  front.slab([door + 2.6, door + 3.7, 1.1, 2.1], 0.14, "#7d8586");
  front.panel("detail", [door + 2.7, door + 3.6, 1.2, 2], 0.16, "#eef0ec");
  // Last, because it raises the origin of what is drawn.
  const p = front.point(door, 0.35);
  const m = new Prop(at(p, site.floor + 3.9), p, outward(front), "detail");
  for (const x of [-1.9, 0.5]) m.flag(x, 0, 2.4);
}

/** The deconsecrated church of the Disciplini, now the museum. */
function museum(data: WorldData, at: At) {
  const plate = new Site(data, at, "re-v2672");
  const w = plate.wall([6112.3, -2640.1]),
    L = w.length,
    c = L / 2;
  w.slab([0, L, 0, 0.7], 0.1, STONE);
  for (const t of [0.75, 3.05, L - 3.05, L - 0.75]) {
    w.slab([t - 0.42, t + 0.42, 0.7, 5.2], 0.14, WHITE);
    w.slab([t - 0.5, t + 0.5, 5, 5.25], 0.2, WHITE);
  }
  w.slab([-0.1, L + 0.1, 5.35, 5.6], 0.2, WHITE);
  w.slab([-0.25, L + 0.25, 5.75, 6.05], 0.4, WHITE);
  for (const t of [1.9, L - 1.9])
    pane(w, [t, 1.75, 0.85, 1.35], {
      frame: WHITE,
      glass: "#3b4246",
      bars: true,
    });
  w.slab([c - 0.95, c + 0.95, 0, 2.95], 0.12, WHITE);
  w.slab([c - 0.65, c + 0.65, 0, 2.65], 0.16, WOOD);
  w.slab([c - 0.02, c + 0.02, 0, 2.65], 0.18, "#301c12");
  w.slab([c - 1.15, c + 1.15, 2.95, 3.12], 0.32, WHITE);
  gable(w, plate.layers(), [c - 1.1, c + 1.1, 3.12, 0.55], 0.28, WHITE, true);
  w.slab([c - 0.7, c + 0.7, 4.05, 4.75], 0.09, "#e3ddcd");
  gable(w, plate.layers(), [-0.2, L + 0.2, 6.05, 2], 0.3, "#f4f1e8");
  const m = onWall(w, c, -0.05);
  m.box(0, 7.7, 0, 0.8, 1, 0.6, WHITE);
  m.box(0, 8.7, 0, 1, 0.14, 0.8, WHITE);
  m.box(0, 8.84, 0, 0.07, 1.3, 0.07, IRON);
  m.box(0, 9.55, 0, 0.7, 0.07, 0.07, IRON);
  for (const x of [-c + 0.35, c - 0.35]) {
    m.box(x, 6.05, 0, 0.55, 0.55, 0.55, WHITE);
    m.bar([x, 6.6, 0], [x, 7, 0], 0.09, 0.24, WHITE, 8);
    m.ball(x, 7.12, 0, 0.2, WHITE);
  }

  // The long side: chains in the wall, drainpipes and a small arched door.
  const nave = new Site(data, at, "re-v2039");
  const side = nave.wall([6113.7, -2653]);
  for (let t = 2; t < side.length - 1; t += 3.6)
    side.slab([t - 0.04, t + 0.04, 4, 5.5], 0.06, IRON);
  for (const t of [0.3, side.length / 2, side.length - 0.3])
    side.slab([t - 0.06, t + 0.06, 0, 6.2], 0.12, "#5d5148");
  const door = side.length * 0.72;
  arched(side, [door, 0, 1.2, 2.6], 0.05, "#e2dac8");
  arched(side, [door, 0, 0.9, 2.3], 0.07, "#4a3a30");
  bellTower(at);
}

/** White, with a belfry, an octagon on top and its little dome. */
function bellTower(at: At) {
  const p: Point = [6108.7, -2664.4];
  const m = new Prop(at(p, elevation), p, Math.atan2(0.31, -0.95));
  m.box(0, -0.4, 0, 2.9, 11, 2.9, "#f1eee5", 0, "plaster");
  for (const y of [5.2, 10.5]) m.box(0, y, 0, 3.3, 0.3, 3.3, WHITE);
  m.box(0, 10.8, 0, 2.6, 3.3, 2.6, "#f1eee5");
  for (const [x, z, w, d] of [
    [0, 1.31, 0.95, 0.04],
    [0, -1.31, 0.95, 0.04],
    [1.31, 0, 0.04, 0.95],
    [-1.31, 0, 0.04, 0.95],
  ]) {
    m.box(x, 11.3, z, w, 1.8, d, "#3a3c40");
    m.box(x, 13.1, z, w * 0.75, 0.3, d, "#3a3c40");
  }
  m.box(0, 14.1, 0, 3.1, 0.3, 3.1, WHITE);
  m.bar([0, 14.4, 0], [0, 16.6, 0], 1, 1, "#f1eee5", 8);
  m.bar([0, 16.6, 0], [0, 16.8, 0], 1.2, 1.2, WHITE, 8);
  m.bar([0, 16.8, 0], [0, 17.6, 0], 1, 0.7, "#dcd8cd", 8);
  m.bar([0, 17.6, 0], [0, 18.1, 0], 0.7, 0.12, "#dcd8cd", 8);
  m.box(0, 18.1, 0, 0.06, 1, 0.06, IRON);
  m.box(0, 18.65, 0, 0.5, 0.06, 0.06, IRON);
}

export const VICTORY: Point = [6115.6, -2627.4];
/** A winged Victory in bronze over the names of the fallen. */
function memorial(at: At, nav: Navigation) {
  const m = new Prop(at(VICTORY, elevation), VICTORY, 1.15);
  const MARBLE = "#f1efe8",
    BRONZE = "#3f4a42";
  [3.6, 2.9, 2.2].forEach((size, i) =>
    m.box(0, i * 0.28 - 0.1, 0, size, 0.38, size, MARBLE),
  );
  m.box(0, 0.8, 0, 1.5, 0.9, 1.5, "#e6e3da");
  m.box(0, 1.7, 0, 1.15, 2.6, 1.15, MARBLE, 0.14);
  m.box(0, 4.3, 0, 1.15, 0.2, 1.15, "#e6e3da");
  m.box(0, 2.1, 0.55, 0.7, 1.3, 0.06, "#c9c4b6");
  m.box(0, 4.5, 0, 0.6, 0.15, 0.6, BRONZE);
  // Robe, chest and head, one foot forward.
  m.bar([0, 4.6, 0], [0, 5.55, 0.05], 0.36, 0.17, BRONZE, 8);
  m.bar([0, 5.55, 0.05], [0, 6.1, 0.08], 0.17, 0.22, BRONZE, 8);
  m.ball(0, 6.35, 0.1, 0.16, BRONZE);
  for (const k of [-1, 1]) {
    m.slab(
      k > 0
        ? [
            [0.1, 5.7],
            [0.75, 5.75],
            [1.25, 7.1],
            [0.6, 6.7],
            [0.12, 6.1],
          ]
        : [
            [-0.12, 6.1],
            [-0.6, 6.7],
            [-1.25, 7.1],
            [-0.75, 5.75],
            [-0.1, 5.7],
          ],
      -0.22,
      -0.12,
      BRONZE,
    );
    m.bar(
      [k * 0.2, 6, 0.1],
      [k * 0.42, 6.35 + k * 0.25, 0.6],
      0.07,
      0.05,
      BRONZE,
      6,
    );
  }
  for (let i = 0; i < 10; i++) {
    const spot = (k: number): [number, number, number] => {
      const a = (k / 10) * Math.PI * 2;
      return [0.45 + Math.cos(a) * 0.24, 6.85 + Math.sin(a) * 0.24, 0.65];
    };
    m.bar(spot(i), spot(i + 1), 0.05, 0.05, "#55614f", 5);
  }
  nav.addObstacle(VICTORY, 1.8);
  const pole = m.spot(-2.6, -0.6);
  new Prop(at(pole), pole, 1.15, "detail").flag(0, 0, 6.5);
  nav.addObstacle(pole, 0.15);
  for (const [x, z] of [
    [-2.4, 2.2],
    [0, 2.9],
    [2.4, 2.2],
    [2.6, -0.4],
  ])
    planter(at, nav, m.spot(x, z), 0.5);
}

/** The low yellow post office, across the street from the museum. */
function postOffice(data: WorldData, at: At) {
  const site = new Site(data, at, "re-v559");
  for (const w of site.walls()) {
    w.slab([0, w.length, 0, 0.7], 0.07, "#a7a59d");
    w.slab([-0.1, w.length + 0.1, 3.1, 3.4], 0.15, "#e9e4d6");
  }
  const w = site.wall([6128.5, -2642.7]);
  for (const k of [0.18, 0.4, 0.62, 0.84])
    pane(w, [w.length * k, 1.1, 1.2, 1.3], {
      frame: "#e9e4d6",
      glass: "#45535b",
      bars: true,
      border: 0.08,
    });
}

/** Limes, benches and lamps along the street, crossings and parking bays. */
function square(at: At, nav: Navigation, paving: Paving) {
  // Along the kerb, from the post office to the town hall.
  const a: Point = [6138, -2632.5],
    b: Point = [6172, -2643.5];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const spot = (s: number, u: number): Point => [
    a[0] + d[0] * s + d[1] * u,
    a[1] + d[1] * s - d[0] * u,
  ];
  const heading = Math.atan2(-d[1], d[0]);
  for (const s of [5, 13, 21, 29]) bench(at, nav, spot(s, 3.4), heading);
  const drinking = spot(17, 3.2);
  if (nav.isFree(drinking, 0.4)) {
    const m = new Prop(at(drinking), drinking, heading, "detail");
    m.bar([0, 0, 0], [0, 1.15, 0], 0.17, 0.13, "#2e3a34", 8);
    m.ball(0, 1.22, 0, 0.16, "#2e3a34");
    m.box(0, 0.75, -0.25, 0.06, 0.06, 0.3, "#8f9a94");
    m.box(0, 0, -0.35, 0.5, 0.12, 0.4, "#2e3a34");
    nav.addObstacle(drinking, 0.3);
  }
  // White bays of the survey's photograph, and the zebra crossings.
  const stripe = (p: Point, q: Point, width: number) =>
    paving.marks.ribbon([p, q], width, "#f1efe8", false);
  for (const [s, wide] of [
    [2.5, 6],
    [25, 4],
  ])
    for (let k = 0; k < wide / 0.95; k++)
      stripe(spot(s + k * 0.95, -1.6), spot(s + k * 0.95, -7.4), 0.45);
}

export function addRemedelloSquare(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
  paving: Paving,
) {
  townHall(data, at, signs);
  museum(data, at);
  memorial(at, nav);
  postOffice(data, at);
  square(at, nav, paving);
}
