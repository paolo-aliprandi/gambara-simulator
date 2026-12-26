import type { Layer } from "./buildings";
import type { Point } from "./geo";
import { oriented } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { RECYCLING } from "./remodel";
import { glazing, level } from "./services";
import type { Signs } from "./shops";
import { facing, fence, outward, type At } from "./street";
import type { WorldData } from "./types";

const YELLOW = "#e9b92f",
  BLUE = "#27418f",
  CONCRETE = "#b9b6ac",
  STEEL = "#8d9294",
  WATER = "#35474a";

const outline = (data: WorldData, id: string): Point[] =>
  oriented(data.features.find((f) => f.id === id)!.polygons![0][0]);
const circle = ([x, z]: Point, r: number, n = 32): Point[] =>
  oriented(
    Array.from({ length: n + 1 }, (_, i): Point => {
      const a = ((i % n) / n) * Math.PI * 2;
      return [x + Math.sin(a) * r, z + Math.cos(a) * r];
    }),
  );

function nba(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  // Offices: blue glass on two floors, round a yellow staircase.
  const ring = outline(data, "v2597");
  const floor = level(ring);
  const middle: Point = [1031, 63];
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]];
    const w = facing(
      a,
      b,
      [2 * a[0] - middle[0], 2 * a[1] - middle[1]],
      at(a, floor),
    );
    if (w.length < 0.05) continue;
    if (Math.min(a[1], b[1]) < 52.55 && Math.max(a[0], b[0]) < 1033.5) {
      if (a[0] > 1029.5 && b[0] > 1029.5) {
        w.slab([0, w.length, 0, 9.4], 0.12, YELLOW);
        continue;
      }
    }
    if (w.length < 2) continue;
    for (const y of [0.3, 4.2])
      glazing(w, [0.1, w.length - 0.1, y, y + 3.5], {
        frame: "#3b4650",
        bay: 1.5,
        glass: "#5d86a6",
        bare: true,
      });
  }

  type Board = [a: Point, b: Point, outside: Point, t: number, y: number];
  for (const [a, b, outside, t, y] of [
    [[1024.4, 52.2], [1029.9, 52.5], [1027, 30], 0.5, 6.6],
    [[999.3, 81.6], [997.6, 119.4], [980, 100], 0.4, 4.9],
    [[902.7, 85.5], [930.5, 84.6], [916, 60], 0.5, 5.2],
  ] as Board[]) {
    const lift = level([a, b]);
    const w = facing(a, b, outside, at(a, lift));
    const c = w.length * t;
    const half = Math.min(w.length / 2 - 0.1, 5);
    const size = half > 4 ? 1.3 : 0.75;
    w.slab([c - half, c + half, y - 0.15, y + size + 0.15], 0.24, BLUE);
    signs.add(
      "NBA BATTERIE",
      w,
      c,
      y,
      half * 2 - 0.3,
      lift,
      BLUE,
      0.27,
      size,
      "#f6cf3f",
    );
    if (half <= 4) continue;
    // Yellow portal over the entrance.
    w.slab([c - 2.6, c + 2.6, 3.3, 3.9], 1.1, YELLOW);
    for (const s of [-1, 1])
      w.slab([c + s * 2.4 - 0.2, c + s * 2.4 + 0.2, 0, 3.3], 1.1, YELLOW);
    glazing(w, [c - 2.1, c + 2.1, 0.2, 3.2], {
      frame: "#3b4650",
      bay: 1.4,
      door: 1,
      bare: true,
    });
  }
  for (const [i, x] of [1018, 1020.5, 1023].entries()) {
    const p: Point = [x, 46];
    if (!nav.isFree(p, 0.4)) continue;
    const m = new Prop(at(p), p, 0.5, "detail");
    m.bar([0, 0, 0], [0, 8, 0], 0.06, 0.04, "#d8dadb", 6);
    m.box(0.62, 6.6, 0, 1.2, 1.3, 0.03, [BLUE, YELLOW, BLUE][i]);
    nav.addObstacle(p, 0.15);
  }
}

function treatmentPlant(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  const c: Point = [1013.8, 435.4];
  const lift = level(circle(c, 10));
  const layers = at(c, lift);
  const { plain } = layers;
  const m = new Prop(layers, c, 0);
  /** Round wall with a walkway on top. */
  const wall = (r0: number, r1: number, y: number) => {
    const [inner, outer] = [circle(c, r0), circle(c, r1)];
    plain.cap([outer, inner], y, CONCRETE);
    for (const [ring, flip] of [
      [outer, false],
      [inner, true],
    ] as const)
      for (let i = 1; i < ring.length; i++) {
        const [a, b] = flip ? [ring[i], ring[i - 1]] : [ring[i - 1], ring[i]];
        plain.quad(
          [b[0], -0.4, b[1]],
          [a[0], -0.4, a[1]],
          [a[0], y, a[1]],
          [b[0], y, b[1]],
          CONCRETE,
        );
      }
  };
  plain.cap([circle(c, 9.7)], 1.55, "#5b6457");
  plain.cap([circle(c, 7.2)], 1.6, WATER);
  wall(9.5, 10.1, 2.1);
  wall(6.9, 7.3, 1.9);
  const rail = (r: number, y: number) => {
    const n = 24;
    const p = (i: number, h: number): [number, number, number] => [
      Math.sin((i / n) * Math.PI * 2) * r,
      h,
      Math.cos((i / n) * Math.PI * 2) * r,
    ];
    for (let i = 0; i < n; i++) {
      m.bar(p(i, y), p(i, y + 1), 0.03, 0.03, STEEL, 4);
      for (const h of [0.5, 1])
        m.bar(p(i, y + h), p(i + 1, y + h), 0.025, 0.025, STEEL, 4);
    }
  };
  rail(9.8, 2.1);
  // Scraper bridge, from the middle to the rim.
  m.bar([0, 0, 0], [0, 2.7, 0], 0.7, 0.7, CONCRETE, 12);
  const bridge = new Prop(layers, c, Math.PI + 0.2);
  bridge.box(0, 2.35, 4.9, 1.1, 0.2, 9.8, "#9da3a3");
  for (const x of [-0.5, 0.5]) {
    bridge.bar([x, 3.4, 0], [x, 3.4, 9.7], 0.03, 0.03, STEEL, 4);
    for (let z = 0; z < 9.8; z += 1.4)
      bridge.bar([x, 2.5, z], [x, 3.4, z], 0.03, 0.03, STEEL, 4);
  }
  bridge.box(0, 2.5, 0.2, 0.7, 0.8, 0.7, "#3b6ea5");

  // Square basins.
  for (const id of ["v778", "v1439"]) {
    const ring = outline(data, id);
    const mesh = at(ring[0], level(ring)).plain;
    const mid = ring
      .slice(1)
      .reduce<Point>(
        (s, p) => [
          s[0] + p[0] / (ring.length - 1),
          s[1] + p[1] / (ring.length - 1),
        ],
        [0, 0],
      );
    const inner = ring.map((p): Point => [
      mid[0] + (p[0] - mid[0]) * 0.86,
      mid[1] + (p[1] - mid[1]) * 0.86,
    ]);
    mesh.cap([ring], 1.7, CONCRETE);
    mesh.cap([inner], 1.72, id === "v778" ? "#5a5544" : WATER);
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      mesh.quad(
        [b[0], -0.4, b[1]],
        [a[0], -0.4, a[1]],
        [a[0], 1.7, a[1]],
        [b[0], 1.7, b[1]],
        CONCRETE,
      );
    }
  }
  skip(at, nav, [985, 439.5], 0.12, "#b8432f");
  board(at, nav, signs, [976.5, 420.9], Math.PI, "DEPURATORE");
}

/** Open container for bulky waste, longer than a car. */
function skip(
  at: At,
  nav: Navigation,
  p: Point,
  heading: number,
  color: string,
) {
  const m = new Prop(at(p), p, heading);
  const [w, h, l] = [2.3, 1.7, 5.6];
  m.box(0, 0.15, 0, w, 0.2, l, "#3d4244");
  for (const s of [-1, 1]) {
    m.box((s * w) / 2, 0.3, 0, 0.1, h, l, color);
    m.box(0, 0.3, (s * l) / 2, w, h, 0.1, color);
    for (let z = -2.1; z <= 2.2; z += 1.05)
      m.box((s * (w + 0.14)) / 2, 0.3, z, 0.1, h, 0.14, color);
  }
  m.box(0, 0.35, 0, w - 0.1, h * 0.65, l - 0.1, "#6d6656", 0.25);
  for (const z of [-2, 0, 2]) nav.addObstacle(m.spot(0, z), 1.15);
}

function board(
  at: At,
  nav: Navigation,
  signs: Signs,
  p: Point,
  heading: number,
  text: string,
) {
  const lift = level([p]);
  const layers = at(p, lift);
  const m = new Prop(layers, p, heading);
  for (const x of [-1.3, 1.3])
    m.box(x, 0, 0, 0.09, 2.3, 0.09, STEEL, 0, "detail" satisfies Layer);
  m.box(0, 1.3, 0, 2.9, 0.95, 0.07, "#2c6b4c");
  for (const s of [-1, 1]) {
    const w = facing(m.spot(-1.4, 0), m.spot(1.4, 0), m.spot(0, s * 5), layers);
    signs.add(text, w, 1.4, 1.55, 2.6, lift, "#2c6b4c", 0.05, 0.42, "#ffffff");
  }
  nav.addObstacle(p, 0.3);
}

function recyclingCentre(at: At, nav: Navigation, signs: Signs) {
  // Fenced all round, except for the gate at the end of the road.
  const gate: [Point, Point] = [
    [1177.2, 335.4],
    [1183.8, 329.6],
  ];
  fence(
    at,
    nav,
    [
      gate[1],
      [1194.8, 322.9],
      [1209, 322.9],
      [1240.1, 360.2],
      [1209.9, 387.1],
      [1174.5, 344.6],
      gate[0],
    ],
    { height: 2, post: STEEL, bars: ["#7f8a86"], pitch: 2.5 },
  );
  for (const p of gate) {
    new Prop(at(p), p, 0.8).box(0, -0.2, 0, 0.4, 2.4, 0.4, CONCRETE);
    nav.addObstacle(p, 0.3);
  }
  // Gate leaf, slid open along the fence.
  const leaf = facing(gate[1], [1189.6, 326.1], [1180, 320], at(gate[1]));
  leaf.slab([0.2, 6, 0.1, 0.25], 0.25, STEEL);
  leaf.rail(leaf.at(0.2, 0.25, 0.2), leaf.at(6, 0.25, 0.2), 1.8, 6, STEEL);

  // Two rows of skips under the main roof.
  const slope = Math.atan2(13.7, 11.8);
  const dir: Point = [0.758, 0.653];
  const COLORS = ["#2f69ad", "#2f69ad", "#3f7f56", "#2f69ad", "#b0672f"];
  for (let i = 0; i < 4; i++)
    skip(
      at,
      nav,
      [
        1192.6 + dir[0] * (3 + i * 3.6) + 5.4,
        351 + dir[1] * (i * 3.6 - 5) + 1.4,
      ],
      slope - Math.PI / 2,
      COLORS[i],
    );
  for (let i = 0; i < 3; i++)
    skip(
      at,
      nav,
      [1211.2 + i * 5, 343.5 + i * 5.75],
      Math.atan2(20.5, 23.5),
      COLORS[i + 2],
    );
  // Attendant's cabin by the entrance.
  const p: Point = [1192.5, 330.5];
  const lift = level([p]);
  const m = new Prop(at(p, lift), p, outward(leaf));
  m.box(0, 0, 0, 4.6, 2.5, 2.3, "#eceae2");
  m.box(0, 2.5, 0, 4.9, 0.15, 2.6, STEEL);
  m.box(-1.2, 0.1, 1.17, 0.9, 2, 0.06, "#5b6a70");
  m.box(0.8, 1, 1.17, 1.5, 1, 0.06, "#5d7986");
  for (const x of [-1.4, 0, 1.4]) nav.addObstacle(m.spot(x, 0), 1.2);
  board(at, nav, signs, [1187.4, 325.4], outward(leaf), "ISOLA ECOLOGICA");
}

/** Elettrauto Ghidelli: two sliding gates straight onto Via Lamarmora. */
function ghidelli(at: At, signs: Signs) {
  const [a, b]: Point[] = [
    [-115.2, 220],
    [-71.2, 217.3],
  ];
  const lift = level([a, b]);
  const w = facing(a, b, [-93, 200], at(a, lift));
  const along = (x: number) =>
    ((x - w.point(0, 0)[0]) / (w.point(w.length, 0)[0] - w.point(0, 0)[0])) *
    w.length;
  const BROWN = "#6a4236",
    GLASS = "#c3cbbd";
  const grid = (c: number, half: number, y0: number, y1: number) => {
    w.panel("detail", [c - half, c + half, y0, y1], 0.07, GLASS);
    const n = Math.round(half * 4);
    for (let i = 0; i <= n; i++) {
      const t = c - half + (i / n) * half * 2;
      w.slab([t - 0.03, t + 0.03, y0, y1], 0.1, BROWN);
    }
    const rows = Math.round((y1 - y0) / 0.45);
    for (let i = 0; i <= rows; i++) {
      const y = y0 + (i / rows) * (y1 - y0);
      w.slab([c - half, c + half, y - 0.03, y + 0.03], 0.1, BROWN);
    }
  };
  w.slab([0, w.length, 0, 0.75], 0.08, "#5b7fae");
  w.slab([0, w.length, 3.55, 3.8], 0.03, "#e3aeb0");
  for (const x of [-113, -104.5, -100.5, -91, -86.5, -82, -77.5, -73.5])
    grid(along(x), 1.1, 1.5, 3.1);
  for (const [x, text, board, ink] of [
    [-108.7, "ELETTRAUTO GHIDELLI", "#e2a52e", "#8c2a1f"],
    [-95.7, "CENTRO REVISIONI", "#27466b", "#f2f2ea"],
  ] as const) {
    const c = along(x);
    w.slab([c - 1.9, c + 1.9, 0, 1.3], 0.12, BROWN);
    grid(c, 1.9, 1.3, 3.3);
    w.slab([c - 2, c + 2, 3.42, 4.12], 0.16, board);
    signs.add(text, w, c, 3.5, 3.8, lift, board, 0.19, 0.54, ink);
  }
}

export function addWorks(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  nba(data, at, nav, signs);
  treatmentPlant(data, at, nav, signs);
  recyclingCentre(at, nav, signs);
  ghidelli(at, signs);
}
