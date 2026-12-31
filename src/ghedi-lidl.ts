import type { Point } from "./geo";
import { BRONZE, Prop } from "./monuments";
import { middle, onWall, pane, Site } from "./site";
import { facing } from "./street";
import { doors, glazing } from "./supermarkets";
import type { Works } from "./town-code";
import type { WorldData } from "./types";

export const LIDL = "gh-v9060";
export const LIDL_ANNEX = "gh-v8134";
/** The survey is older than the wing along the car park. */
const RINGS: Record<string, Point[]> = {
  [LIDL]: [
    [-1395.6, -17115.7],
    [-1420.8, -17122.4],
    [-1403.9, -17184.4],
    [-1384.1, -17179],
    [-1387.2, -17168.1],
    [-1381.9, -17166.7],
  ],
  [LIDL_ANNEX]: [
    [-1373, -17175],
    [-1375.6, -17165.3],
    [-1386.9, -17168.3],
    [-1384.9, -17178],
  ],
};
/** Walls, lawn and trees where the car park is now. */
const GONE = new Set(
  "f31090 f4981 f27001 f29469 f33398 f32460 f2538 f24202 f13785 f20082 green5183"
    .split(" ")
    .map((id) => `gh-${id}`),
);
const UPROOTED: Point[] = [
  [-1364.77, -17160.76],
  [-1358.18, -17159.29],
];
export function retouchLidl(town: WorldData) {
  town.features = town.features.filter((f) => !GONE.has(f.id));
  town.trees = town.trees.filter(
    ([x, z]) => !UPROOTED.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.1),
  );
  for (const f of town.features) {
    const ring = RINGS[f.id];
    if (ring) f.polygons = [[[...ring, ring[0]]]];
    if (f.id === "gh-w1468") f.tags = { surface: "parking" };
  }
}

const WHITE = "#ecedea",
  PANEL = "#aab0b7",
  SEAM = "#868d95",
  FRAME = "#5a6268",
  BLUE = "#1d4b9c",
  YELLOW = "#f7dc1e",
  RED = "#d3222a",
  PAVERS = "#b9807a";

/** Flat disc facing along z. */
const disc = (
  m: Prop,
  [x, y, z]: [number, number, number],
  r: number,
  color: string,
) => m.bar([x, y, z], [x, y, z + 0.02], r, 0.01, color, 20);
type Face = ReturnType<typeof facing>;
function logo({ signs }: Works, w: Face, t: number, y: number, floor: number) {
  w.slab([t - 1.35, t + 1.35, y, y + 2.7], 0.35, BLUE);
  const m = onWall(w, t);
  disc(m, [0, y + 1.35, 0.36], 1.22, RED);
  disc(m, [0, y + 1.35, 0.39], 1.1, YELLOW);
  signs.add("LIDL", w, t, y + 1.02, 1.7, floor, YELLOW, 0.44, 0.66, BLUE);
}

/** Rows of the car park: ends of the middle line and width. */
const ROWS: [Point, Point, number][] = [
  [[-1378.7, -17131.7], [-1389.6, -17095], 8.6],
  [[-1366.6, -17129], [-1376.8, -17094], 4.6],
  [[-1365.4, -17177.4], [-1374.8, -17142.8], 5],
  [[-1354.6, -17174.6], [-1363.4, -17140], 5],
];
function parking({ at, nav, paving }: Works) {
  for (const [a, b, wide] of ROWS) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      x = (b[0] - a[0]) / long,
      z = (b[1] - a[1]) / long;
    paving.marks.ribbon([a, b], wide, PAVERS, false);
    for (let t = 0; t <= long; t += 2.5) {
      const p = (out: number): Point => [
        a[0] + x * t - z * out,
        a[1] + z * t + x * out,
      ];
      paving.marks.ribbon([p(-wide / 2), p(wide / 2)], 0.12, "#efece6", false);
    }
  }
  // Glass shelter of the trolleys and lamps with two heads.
  const spot: Point = [-1387.4, -17103];
  if (nav.isFree(spot, 1.5)) {
    const m = new Prop(at(spot), spot, 0.27, "detail");
    for (const u of [-1.1, 1.1])
      for (const v of [-2.6, 0, 2.6])
        m.box(u, 0, v, 0.08, 2.2, 0.08, "#9aa2a6");
    m.box(0, 2.2, 0, 2.5, 0.1, 5.6, "#b9ccd1");
    for (const u of [-1.1, 1.1]) m.box(u, 0.4, 0, 0.03, 1.5, 5.1, "#a9c0c6");
    for (let i = 0; i < 9; i++)
      m.box(0, 0.4, -2 + i * 0.45, 0.55, 0.5, 0.4, "#b9c0c4", 0.05);
    nav.addObstacle(m.spot(0, 1.4), 1.3);
    nav.addObstacle(m.spot(0, -1.4), 1.3);
  }
  for (const p of [
    [-1382.6, -17117],
    [-1369.6, -17160.5],
  ] as Point[]) {
    if (!nav.isFree(p, 0.4)) continue;
    const m = new Prop(at(p), p, 0.27);
    m.bar([0, 0, 0], [0, 8, 0], 0.1, 0.07, "#7c8286", 6);
    for (const k of [-0.6, 0.6]) m.box(k, 8, 0, 0.8, 0.12, 0.35, "#5f666a");
    nav.addObstacle(p, 0.2);
  }
}

export const TOTEM: Point = [-1387.6, -17088.4];
function totem(works: Works) {
  const { at, nav } = works;
  if (!nav.isFree(TOTEM, 1)) return;
  const l = at(TOTEM),
    m = new Prop(l, TOTEM, 0.75);
  m.box(0, 0, 0, 2.7, 2.6, 0.5, "#c9cdd0");
  for (let y = 0.5; y < 2.4; y += 0.5)
    m.box(0, y, 0, 2.3, 0.3, 0.54, "#e9ebec");
  for (const k of [1, -1]) {
    const w = facing(
      m.spot(-1.35, k * 0.05),
      m.spot(1.35, k * 0.05),
      m.spot(0, k * 5),
      l,
    );
    logo(works, w, w.length / 2, 2.6, 0);
  }
  nav.addObstacle(m.spot(-0.8, 0), 0.6);
  nav.addObstacle(m.spot(0.8, 0), 0.6);
}

export function ghediLidl(works: Works) {
  const { data, at, nav, signs } = works;
  const hall = new Site(data, at, LIDL),
    BAND = 3.2,
    TOP = 6;
  for (const w of hall.walls()) {
    const L = w.length;
    w.slab([-0.1, L + 0.1, BAND, TOP + 0.25], 0.1, PANEL, "plain", -0.25);
    w.slab([-0.14, L + 0.14, TOP + 0.25, TOP + 0.35], 0.14, "#d6d9da");
    w.panel("detail", [0, L, 0, 0.35], 0.02, "#b5b7b5");
    for (let y = BAND + 0.61; y < TOP; y += 0.61)
      w.panel("detail", [0, L, y, y + 0.03], 0.12, SEAM);
    for (let t = 5.3; t < L - 1; t += 5.3) {
      w.panel("detail", [t, t + 0.05, BAND, TOP + 0.25], 0.12, SEAM);
      w.panel("detail", [t, t + 0.03, 0.35, BAND], 0.02, "#cfd1cf");
    }
  }
  // Towards Via Brescia: glass from the corner of the car park.
  const south = hall.wall([-1408.2, -17119]),
    east = hall.wall([-1388.7, -17141.2]);
  const along = (w: Face, [x, z]: Point) =>
    (x - w.a[0]) * w.dir[0] + (z - w.a[1]) * w.dir[1];
  const corner = along(south, [-1395.6, -17115.7]),
    inward = corner < 1 ? 1 : -1,
    s = (k: number) => corner + inward * k;
  const glass: [number, number] = [
    Math.min(s(0.3), s(20)),
    Math.max(s(0.3), s(20)),
  ];
  glazing(south, glass, 3, 1.9, FRAME);
  doors(south, s(6), FRAME);
  south.slab([glass[0], glass[1], 3.05, 3.25], 0.9, "#8b9299");
  const first = along(east, [-1395.6, -17115.7]),
    up = first < 1 ? 1 : -1,
    e = (k: number) => first + up * k;
  const span = (a: number, b: number): [number, number] => [
    Math.min(e(a), e(b)),
    Math.max(e(a), e(b)),
  ];
  glazing(east, span(0.3, 4.6), 3, 1.4, FRAME);
  logo(works, east, e(3.4), BAND + 0.15, hall.floor);
  // Louvres high along the car park.
  const [l0, l1] = span(15, 50);
  east.slab([l0, l1, 4.55, 5.35], 0.13, "#4b5157");
  for (let y = 4.6; y < 5.3; y += 0.18)
    east.slab([l0, l1, y, y + 0.08], 0.2, "#8f969d");
  // Posters of fruit and of the offers.
  const poster = (
    w: Face,
    [a, b]: [number, number],
    [y0, y1]: [number, number],
    ground: string,
  ) => {
    w.slab([a, b, y0, y1], 0.16, ground);
    const colors = ["#c9462f", "#e3a13a", "#6d9440", "#e9d06a", "#8f3f4d"];
    const n = Math.round((b - a) / 0.42),
      m = onWall(w, (a + b) / 2);
    for (let i = 0; i < n * 3; i++) {
      const x = ((i % n) + 0.5) / n - 0.5,
        y = (Math.floor(i / n) + 0.5) / 3;
      m.box(
        x * (b - a),
        y0 + y * (y1 - y0) - 0.14,
        0.17,
        0.3,
        0.28,
        0.02,
        colors[(i * 7 + Math.floor(i / n) * 3) % 5],
      );
    }
  };
  poster(east, span(5.4, 11), [BAND + 0.5, BAND + 2.3], "#7a5a3a");
  poster(east, span(9.4, 13.4), [0.9, 2.6], "#2b3a2a");
  // Low wing with the machinery, and the back towards Via Vivaldi.
  const annex = new Site(data, at, LIDL_ANNEX);
  for (const w of annex.walls()) {
    w.slab([-0.08, w.length + 0.08, 3.3, 3.5], 0.08, "#c9cccd", "plain", -0.2);
    if (w.length < 8 || nav.heightAt(w.point(w.length / 2, 0.6)) > 2) continue;
    pane(w, [w.length * 0.6, 2, 1.5, 0.7], { frame: FRAME, glass: "#3d4a45" });
  }
  const m = new Prop(annex.layers(), middle(annex.ring), 0.27, "detail");
  m.box(-1.5, 3.4, 0, 3, 1.1, 5, "#c3c8ca", 0.04);
  for (const v of [-1.6, -0.5, 0.6, 1.7])
    m.bar([-1.5, 4.5, v], [-1.5, 4.6, v], 0.42, 0.4, "#5b6367", 10);
  const north = hall.wall([-1394, -17181.7]);
  north.slab([1.4, 2.4, 0, 2.15], 0.06, "#6d7680");
  const ladder = onWall(north, 4.2, 0.3);
  for (const k of [-0.25, 0.25])
    ladder.bar([k, 2.4, 0], [k, 7.4, 0], 0.03, 0.03, "#7e868c", 4);
  for (let y = 2.6; y < 7.3; y += 0.35)
    ladder.bar([-0.25, y, 0], [0.25, y, 0], 0.02, 0.02, "#7e868c", 4);
  // Solar panels, as on the aerial photograph.
  const roof = new Prop(hall.layers(), [-1391.6, -17172], 0.27, "detail");
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 7; k++)
      roof.box(
        -2.7 + i * 1.7,
        TOP + 0.05,
        -5 + k * 1.7,
        1.6,
        0.12,
        1.6,
        "#3b5578",
      );
  parking(works);
  totem(works);
}

/** Memorial to the airmen: a leaning wing of stone with the roundels. */
export const AIRMEN: Point = [-1489.3, -16201.6];
const FRONT = 0.94;
export function airmen({ at, nav }: Works) {
  const l = at(AIRMEN),
    m = new Prop(l, AIRMEN, FRONT),
    MARBLE = "#dcd9d0",
    STONE = "#a5a49b";
  // Ramp and steps of marble that climb from the crossroads.
  m.box(0, 0, 0.6, 3.4, 0.45, 4.4, MARBLE);
  m.box(0, 0, 3.1, 3.1, 0.3, 0.6, "#cfccc2");
  m.box(0, 0, 3.7, 3.1, 0.15, 0.6, MARBLE);
  m.box(0, 0, 6.8, 3, 0.06, 5.6, MARBLE);
  for (let z = 4.6; z < 9.4; z += 0.9)
    m.box(0, 0.06, z, 3, 0.02, 0.06, "#a9a69b");
  // Seen from the side, x runs towards the crossroads.
  const side = new Prop(l, AIRMEN, FRONT - Math.PI / 2);
  const outline: [number, number][] = [
    [-0.95, 0.45],
    [0.45, 0.45],
    [1.05, 3.3],
    [1.02, 3.75],
    [0.8, 4.05],
    [0.35, 3.8],
    [0.18, 3.3],
  ];
  side.slab(outline, -0.42, 0.42, STONE);
  side.box(-0.35, 0.45, 0, 1.7, 0.25, 1.1, "#96958c", 0.05);
  const RINGS: [number, string][] = [
    [0.3, "#c8323a"],
    [0.21, "#f1f0ea"],
    [0.11, "#2f8a4c"],
  ];
  RINGS.forEach(([r, color], i) => {
    const out = 0.43 + i * 0.015;
    for (const k of [1, -1])
      side.bar(
        [0.64, 3.36, k * out],
        [0.64, 3.36, k * (out + 0.01)],
        r,
        0.01,
        color,
        16,
      );
    // The front leans out, and the roundel with it.
    const d = i * 0.015;
    side.bar([0.99 + d, 3.0, 0], [1.0 + d, 2.998, 0], r, 0.01, color, 16);
  });
  // Bronze plate and wreath at the foot.
  m.box(0, 0.75, 0.56, 0.5, 0.7, 0.06, BRONZE);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    m.ball(
      Math.sin(a) * 0.32,
      0.85 + Math.cos(a) * 0.32,
      1.05,
      0.11,
      i % 3 ? "#3f6b3a" : "#b8582f",
    );
  }
  nav.addObstacle(m.spot(0, 0.1), 0.9);
  for (const k of [-1.9, 1.9]) {
    m.flag(k, 8.6, 6.4);
    nav.addObstacle(m.spot(k, 8.6), 0.2);
  }
}
