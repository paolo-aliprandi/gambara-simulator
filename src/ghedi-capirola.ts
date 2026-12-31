import type { Wall } from "./buildings";
import type { Point } from "./geo";
import type { V3 } from "./mesh";
import { Prop } from "./monuments";
import { onWall, pane, Site } from "./site";
import type { Works } from "./town-code";

const ORANGE = "#e08a48",
  YELLOW = "#f6e36c",
  CONCRETE = "#e3d5ae",
  STEEL = "#8f979b",
  DARK = "#33302d";
export const CAPIROLA_STYLES: Record<string, { wall: string; roof: string }> = {
  "gh-v2692": { wall: ORANGE, roof: "#e4e8e5" },
  "gh-v4171": { wall: ORANGE, roof: "#e4e8e3" },
  "gh-v8811": { wall: ORANGE, roof: "#e6eae7" },
  "gh-v5172": { wall: ORANGE, roof: "#cbd6c4" },
  "gh-v1700": { wall: "#e6bd57", roof: "#e3e7e4" },
};

type Bay = {
  /** Sills of the windows, and their number side by side. */
  rows: number[];
  n: number;
  top: number;
  height?: number;
  /** Without the concrete portal around it. */
  flat?: boolean;
};
/** Yellow recess with its windows, framed in concrete. */
function bay(w: Wall, [t0, t1]: [number, number], o: Bay) {
  w.panel("plaster", [t0, t1, 0, o.top], 0.03, YELLOW);
  if (!o.flat) {
    for (const t of [t0 - 0.35, t1])
      w.slab([t, t + 0.35, 0, o.top], 0.45, CONCRETE);
    w.slab([t0 - 0.35, t1 + 0.35, o.top, o.top + 0.35], 0.45, CONCRETE);
  }
  const step = (t1 - t0) / o.n,
    height = o.height ?? 1.35;
  for (const y of o.rows) {
    w.slab([t0, t1, y - 0.2, y - 0.1], 0.1, "#c9c6b6");
    for (let i = 0; i < o.n; i++)
      pane(w, [t0 + (i + 0.5) * step, y, Math.min(2, step - 0.7), height], {
        frame: "#eceae4",
        glass: "#66767e",
        out: 0.02,
        border: 0.08,
      });
  }
}
/** Dark edge of the roof. */
function rim(site: Site, height: number) {
  for (const w of site.walls())
    w.slab([-0.1, w.length + 0.1, height - 0.05, height + 0.12], 0.12, DARK);
}
function pipe(w: Wall, t: number, height: number) {
  w.slab([t - 0.07, t + 0.07, 0, height - 0.5], 0.16, "#3a2c27");
  w.slab([t - 0.2, t + 0.2, height - 0.75, height - 0.25], 0.3, "#3a2c27");
}

function entrance(w: Wall, { nav, signs }: Works, floor: number) {
  const c = w.length / 2,
    m = onWall(w, c);
  bay(w, [c - 1.5, c + 1.5], { rows: [4.9, 8.2], n: 1, top: 9.9 });
  // Aluminium doors between two glazed corners.
  w.slab([c - 1.45, c + 1.45, 0.8, 3.3], 0.1, "#b9bfc1");
  for (const k of [-1.08, -0.36, 0.36, 1.08])
    w.panel("detail", [c + k - 0.3, c + k + 0.3, 0.9, 3.2], 0.12, "#5c6d75");
  for (const k of [-2.6, 2.6]) {
    w.slab([c + k - 0.75, c + k + 0.75, 0.8, 1.9], 0.1, "#ece0b8");
    pane(w, [c + k, 2, 1.3, 1.4], { frame: "#b9bfc1", out: 0.08, border: 0.1 });
  }
  signs.add("CAPIROLA", w, c, 6.6, 2.2, floor, "#39424a", 0.1, 0.45);
  // The flags of Italy and of Europe, crossed.
  for (const [k, colors] of [
    [-1, ["#3052a0"]],
    [1, ["#2f8f4a", "#f2f2ee", "#c23b35"]],
  ] as [number, string[]][]) {
    const tip: V3 = [k * 0.7, 8.7, 1.2];
    m.bar([0, 7.75, 0.1], tip, 0.03, 0.03, "#d8d5cc", 5);
    colors.forEach((color, i) =>
      m.box(
        k * (0.3 + (i * 0.42) / colors.length),
        7.45 + i * 0.08,
        0.75,
        0.42 / colors.length,
        0.95,
        0.06,
        color,
      ),
    );
  }
  // Five steps of white stone.
  for (let i = 0; i < 5; i++)
    m.box(
      0,
      0,
      0.95 + i * 0.16,
      6.6,
      0.8 - i * 0.16,
      1.9 + i * 0.32,
      "#ddd8cb",
    );
  // Curved glass on steel beams and four columns.
  // It stops short of the taller block on the right.
  const arc = (x: number) => 4.3 - (x / 4.4) ** 2 * 0.45;
  for (let i = 0; i < 6; i++) {
    const [a, b] = [i, i + 1].map((k) => -3.45 + (k * 7.85) / 6);
    m.slab(
      [
        [a, arc(a)],
        [b, arc(b)],
        [b, arc(b) + 0.06],
        [a, arc(a) + 0.06],
      ],
      0.1,
      3.3,
      i % 2 ? "#a5bda0" : "#afc6a9",
    );
  }
  for (const x of [-3.2, -1.65, 1.65, 3.7]) {
    m.bar(
      [x, arc(x) - 0.12, 0.1],
      [x, arc(x) - 0.06, 3.3],
      0.09,
      0.07,
      STEEL,
      6,
    );
    m.bar([x, 0, 2.6], [x, arc(x) - 0.1, 2.6], 0.1, 0.1, STEEL, 8);
  }
  m.box(0.25, 3.72, 2.6, 6.9, 0.14, 0.12, STEEL);
  // Planter, and the ramp down along the low wing.
  m.box(4.5, 0, 1.4, 2, 0.75, 2.6, "#a9a69c");
  m.ball(4.4, 1.2, 1.3, 0.75, "#6f8f4a");
  m.ball(4.7, 1, 2.2, 0.45, "#8a4a42");
  // x runs to the left of the front, which is south here.
  const ramp: V3[] = [
    [5.6, 0.8, 1.4],
    [12, 0.05, 1.4],
  ];
  m.slab(
    [
      [5.5, 0],
      [12, 0],
      [12, 0.03],
      [5.5, 0.8],
    ],
    0.7,
    2.2,
    "#b5b1a6",
  );
  for (const z of [0.75, 2.15])
    for (const h of [0.55, 0.95])
      m.bar(
        [ramp[0][0], ramp[0][1] + h, z],
        [ramp[1][0], ramp[1][1] + h, z],
        0.03,
        0.03,
        STEEL,
        5,
      );
  for (let x = 5.6; x <= 12; x += 1.6)
    for (const z of [0.75, 2.15]) {
      const y = 0.8 - ((x - 5.6) / 6.4) * 0.75;
      m.bar([x, y - 0.1, z], [x, y + 0.95, z], 0.03, 0.03, STEEL, 5);
    }
  const edge = [
    m.spot(-3.4, 0),
    m.spot(-3.4, 2.6),
    m.spot(3.3, 2.6),
    m.spot(5.5, 2.7),
    m.spot(12, 2.2),
    m.spot(12, 0),
  ];
  edge.slice(1).forEach((p, i) => nav.addWall(edge[i], p));
}

/** Zigzag of grey steel up to the doors of the upper floors. */
function fireStairs(w: Wall, t: number, { nav }: Works) {
  const m = onWall(w, t);
  for (const y of [3.4, 6.9]) {
    m.box(0, y - 0.1, 1.9, 4, 0.1, 3.6, STEEL);
    for (const h of [0.5, 1]) m.box(0, y + h, 3.7, 4, 0.05, 0.05, STEEL);
    w.slab([t - 0.5, t + 0.5, y, y + 2.1], 0.12, "#4f86a5");
  }
  for (const x of [-1.95, 1.95])
    for (const z of [0.3, 3.65])
      m.bar([x, 0, z], [x, 7.9, z], 0.06, 0.06, STEEL, 5);
  [0, 1.7, 3.4, 5.15].forEach((y, i) => {
    const k = i % 2 ? 1 : -1,
      z = i % 2 ? 1.5 : 2.9;
    for (const h of [0, 1])
      m.bar(
        [k * 1.8, y + h, z],
        [-k * 1.8, y + 1.72 + h, z],
        0.05,
        0.05,
        STEEL,
        5,
      );
    for (let s = 0; s < 8; s++)
      m.box(
        k * (1.7 - s * 0.48),
        y + 0.1 + s * 0.21,
        z,
        0.42,
        0.05,
        1.1,
        "#a3aaad",
      );
  });
  const ring = [m.spot(-2, 0), m.spot(-2, 3.7), m.spot(2, 3.7), m.spot(2, 0)];
  ring.slice(1).forEach((p, i) => nav.addWall(ring[i], p));
}

/** Glass blocks between steel mullions. */
function glassBlocks(w: Wall, t0: number, t1: number, top: number) {
  w.panel("detail", [t0, t1, 0, top], 0.04, "#8fa5b1");
  const n = Math.max(1, Math.round((t1 - t0) / 0.5));
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n,
      half = i % 4 ? 0.025 : 0.05;
    w.panel("detail", [t - half, t + half, 0, top], 0.06, "#cdd5d8");
  }
  for (let y = 0.5; y < top; y += 0.5)
    w.panel("detail", [t0, t1, y - 0.025, y + 0.025], 0.055, "#cdd5d8");
}

function lamp(at: Works["at"], nav: Works["nav"], p: Point) {
  const m = new Prop(at(p), p, 0, "detail");
  m.bar([0, 0, 0], [0, 3.4, 0], 0.07, 0.06, "#25272a", 6);
  m.ball(0, 3.65, 0, 0.26, "#4a4a48");
  nav.addObstacle(p, 0.15);
}

function courtyard({ at, nav }: Works) {
  // Sand court with its orange net.
  const c: Point = [-1316, -15833],
    m = new Prop(at(c), c, 0.06, "detail");
  m.box(0, -0.15, 0, 22, 0.2, 11, "#cdb58d");
  for (const z of [-4, 4]) m.box(0, 0.05, z, 16, 0.02, 0.07, "#3d5fa8");
  for (const x of [-8, 8]) m.box(x, 0.05, 0, 0.07, 0.02, 8, "#3d5fa8");
  for (const z of [-4.9, 4.9]) {
    m.bar([0, 0, z], [0, 2.5, z], 0.05, 0.05, DARK, 6);
    nav.addObstacle(m.spot(0, z), 0.15);
  }
  for (const y of [1.5, 2.35]) m.box(0, y, 0, 0.04, 0.08, 9.8, "#f08a24");
  for (let z = -4.5; z < 4.9; z += 0.6)
    m.box(0, 1.5, z, 0.02, 0.9, 0.02, "#3f4a45");
  // Posts and cable of the ball net around it.
  const GREEN = "#4f7a5c";
  for (const x of [-13, 13]) {
    for (const z of [-7, 0, 7]) {
      m.bar([x, 0, z], [x, 3, z], 0.05, 0.05, GREEN, 5);
      nav.addObstacle(m.spot(x, z), 0.15);
    }
    m.bar([x, 2.95, -7], [x, 2.95, 7], 0.02, 0.02, GREEN, 4);
  }
  // Floodlights.
  for (const x of [-6, 9]) {
    m.bar([x, 0, 12], [x, 9.5, 12], 0.09, 0.06, "#a9adae", 6);
    for (const k of [-0.35, 0.35])
      m.box(x + k, 9.4, 11.9, 0.55, 0.45, 0.25, DARK);
    nav.addObstacle(m.spot(x, 12), 0.2);
  }
  for (const p of [
    [-1292, -15843],
    [-1292, -15815],
    [-1312, -15810],
    [-1331, -15811],
    [-1262, -15803.2],
    [-1262, -15809],
  ] as Point[])
    lamp(at, nav, p);
}

/** Istituto Vincenzo Capirola: orange walls, yellow bays, concrete portals. */
export function addCapirola(works: Works) {
  const { data, at } = works;
  const main = new Site(data, at, "gh-v2692"),
    H = 11.1;
  const three = { rows: [1, 4.5, 8], top: 9.7 };
  const east = main.wall([-1270.7, -15824.9]);
  for (let i = 0; i < 4; i++) {
    const t = ((i + 0.5) * east.length) / 4;
    bay(east, [t - 2.9, t + 2.9], { ...three, n: 2 });
    if (i) pipe(east, (i * east.length) / 4, H);
  }
  entrance(main.wall([-1274.7, -15807.1]), works, main.floor);
  const back = main.wall([-1272.5, -15843.2]);
  bay(back, [2, 5], { ...three, n: 1 });
  // Seen from the courtyard, left to right: narrow, four wide, narrow.
  const west = main.wall([-1285.7, -15825.9]);
  for (const [t0, t1] of [
    [29.4, 35.7],
    [21.9, 28.2],
    [14.2, 20.5],
    [7.4, 13.5],
  ] as [number, number][])
    bay(west, [t0, t1], { ...three, n: 2 });
  for (const [t0, t1] of [
    [37.9, 41.8],
    [1.4, 5.2],
  ] as [number, number][]) {
    bay(west, [t0, t1], { ...three, n: 1 });
    west.slab([t0 + 0.9, t1 - 0.9, 0, 2.6], 0.13, "#e4e2da");
    west.panel("detail", [t0 + 1, t1 - 1, 0.1, 2.5], 0.15, "#5c6d75");
  }
  for (const t of [6.3, 21.2, 36.8]) pipe(west, t, H);
  fireStairs(west, 24.2, works);
  rim(main, H);

  // Two-storey wing; its north side, not seen, is taken to be like the south.
  const wing = new Site(data, at, "gh-v4171"),
    two = { rows: [0.95, 3.85], top: 5.6, n: 2 };
  const south = wing.wall([-1302, -15848.5]);
  for (let i = 0; i < 7; i++) {
    const t = 10.4 + (i + 0.5) * 5.75;
    bay(south, [t - 2.4, t + 2.4], two);
  }
  const north = wing.wall([-1301, -15865.8]);
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) * north.length) / 8;
    bay(north, [t - 2.5, t + 2.5], two);
  }
  for (const p of [
    [-1276, -15855.6],
    [-1326.9, -15858.7],
  ] as Point[]) {
    const w = wing.wall(p);
    for (const k of [0.27, 0.73])
      bay(w, [w.length * k - 2.6, w.length * k + 2.6], two);
  }
  rim(wing, 6.6);

  // Low wing left of the entrance, with a half-basement.
  const low = new Site(data, at, "gh-v8811"),
    front = low.wall([-1279.9, -15795.5]);
  for (const [t0, t1, n] of [
    [0.8, 6.5, 2],
    [7.8, 9.4, 1],
    [10.8, 16.3, 2],
  ]) {
    bay(front, [t0, t1], { rows: [3.6], top: 5.5, n });
    for (let i = 0; i < n; i++) {
      const t = t0 + ((i + 0.5) * (t1 - t0)) / n;
      pane(front, [t, 0.45, Math.min(1.8, (t1 - t0) / n - 0.7), 0.7], {
        frame: "#eceae4",
        out: 0.02,
        border: 0.07,
      });
    }
  }
  bay(low.wall([-1286.7, -15804.3]), [1.2, 5.6], two);
  bay(low.wall([-1287.8, -15787.5]), [4.4, 10.3], two);
  rim(low, 7.1);

  // Curved wing of glass blocks.
  const curved = new Site(data, at, "gh-v5172"),
    yard = curved.wall([-1312.1, -15806.3]);
  glassBlocks(yard, 0, 5.2, 5.75);
  for (const t of [6.2, 13.9, 21.6]) {
    bay(yard, [t, t + 6.7], {
      rows: [0.95, 3.75],
      top: 5.75,
      n: 2,
      flat: true,
    });
    pipe(yard, t - 0.5, 7.1);
  }
  for (const w of curved.walls())
    if (w.length < 3.5) glassBlocks(w, 0, w.length, 5.75);
  const rear = curved.wall([-1307.9, -15788.6]);
  for (const t of [1, 9.4])
    bay(rear, [t, t + 6.7], {
      rows: [0.95, 3.75],
      top: 5.75,
      n: 2,
      flat: true,
    });
  rim(curved, 7.1);

  const gym = new Site(data, at, "gh-v1700");
  for (const w of gym.walls()) {
    w.slab([0, w.length, 7.7, 9.2], 0.04, ORANGE);
    const n = Math.round(w.length / 5);
    for (let i = 0; i < n; i++)
      pane(w, [((i + 0.5) * w.length) / n, 6.3, 2.2, 0.9], {
        frame: "#eceae4",
      });
  }
  rim(gym, 9.2);
  courtyard(works);
}
