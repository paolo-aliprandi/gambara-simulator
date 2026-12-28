import { simplify, Wall } from "./buildings";
import { buryIn, niches } from "./cemetery";
import { pointInPolygon, type Point } from "./geo";
import { oriented } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { onWall } from "./site";
import { facing, outward, type At } from "./street";
import { elevation } from "./terrain";
import { arches } from "./town";
import type { WorldData } from "./types";

const STONE = "#d8d3c6",
  PLASTER = "#c6c1b5",
  RIM = "#e6e2d7",
  DARK = "#34383b",
  TILES = "#a08074";

const OUTLINE: Point[] = [
  [9947.3, 4480],
  [10041.6, 4446.8],
  [10080.8, 4436.9],
  [10117.3, 4478],
  [10108.3, 4572.4],
  [10002.7, 4605.9],
  [9937, 4537],
  [9947.3, 4480],
];
/** Ends of the front, and of its taller middle. */
const FRONT: [Point, Point] = [
  [10004.3, 4456.5],
  [10020.2, 4451.6],
];
const GATE: [Point, Point] = [
  [10008.7, 4455.1],
  [10015.9, 4452.9],
];
const BACK: [Point, Point] = [
  [10012.2, 4466.3],
  [10019.4, 4464.1],
];
/** Half the way through, height of the walls beside it and of the middle. */
const PASSAGE = 1.75,
  VAULT = 6.1,
  TOP = 11.2;
/** The four fields of the inner court. */
const FIELDS = new Set([
  "as-yards610",
  "as-yards2641",
  "as-yards7074",
  "as-yards7076",
]);
const CHAPEL = "as-v3312";
/** Without burial niches. */
const BARE = new Set([
  ...["as-v387", "as-v1430", "as-v6584", "as-v7657"],
  ...["as-gate-0", "as-gate-1", CHAPEL],
]);
const mix = (a: Point, b: Point, k: number): Point => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
];

/** Blank walls for the wings, and a way through the gate. */
export function retouchCemetery(asola: WorldData) {
  const width = Math.hypot(GATE[1][0] - GATE[0][0], GATE[1][1] - GATE[0][1]);
  const k = 0.5 - PASSAGE / width;
  asola.features = asola.features.filter((f) => f.id !== "as-v119");
  for (const [i, [from, to]] of [
    [0, k],
    [1 - k, 1],
  ].entries()) {
    const [a, b] = [mix(...GATE, from), mix(...GATE, to)];
    const [c, d] = [mix(...BACK, to), mix(...BACK, from)];
    asola.features.push({
      id: `as-gate-${i}`,
      kind: "building",
      tags: { building: "annex", height: `${VAULT}` },
      polygons: [[[a, b, c, d, a]]],
    });
  }
  for (const f of asola.features) {
    const ring = f.polygons?.[0]?.[0];
    if (f.kind !== "building" || !ring?.length) continue;
    const middle: Point = [
      ring.reduce((s, q) => s + q[0], 0) / ring.length,
      ring.reduce((s, q) => s + q[1], 0) / ring.length,
    ];
    if (pointInPolygon(middle, [OUTLINE])) f.tags.cemetery = "asola";
  }
}

/** Romanesque front of 1904, after a photo of the tourist office. */
function gate(at: At, nav: Navigation) {
  const outside: Point = [10009, 4440];
  const middle = mix(mix(...GATE, 0.5), mix(...BACK, 0.5), 0.5);
  const layers = at(middle);
  const w = facing(...FRONT, outside, layers);
  const c = w.length / 2;
  const disc = (t: number, y: number, z: number, r: number, color: string) =>
    onWall(w, t).bar([0, y, z - 0.12], [0, y, z], r, r, color, 20);
  for (const k of [-1, 1]) {
    const t = c + k * 6.03;
    const edge = c + k * (c - 0.35);
    w.slab([t - 2.3, t + 2.3, 0, 0.9], 0.18, STONE, "plain");
    w.slab([edge - 0.45, edge + 0.45, 0, 9.3], 0.28, STONE, "plain");
    w.slab([t - 2.4, t + 2.4, 5.7, 6.1], 0.4, RIM, "plain");
    w.slab([t - 2.5, t + 2.5, 9.1, 9.75], 0.5, RIM, "plain");
    for (let x = -2; x <= 2; x += 0.4)
      w.slab([t + x - 0.1, t + x + 0.1, 8.8, 9.1], 0.2, RIM);
    // Barred doorway under a round arch.
    disc(t, 3.3, 0.14, 1.15, RIM);
    w.slab([t - 1.15, t + 1.15, 0, 3.3], 0.14, RIM);
    disc(t, 3.3, 0.18, 0.85, DARK);
    w.slab([t - 0.85, t + 0.85, 0, 3.3], 0.18, DARK);
    for (let x = -0.68; x < 0.8; x += 0.34)
      w.slab([t + x - 0.02, t + x + 0.02, 1.2, 3.9], 0.21, "#8a8f92");
    for (let y = 1.2; y < 3.4; y += 0.42)
      w.slab([t - 0.85, t + 0.85, y, y + 0.04], 0.21, "#8a8f92");
    // Rosette.
    disc(t, 7.55, 0.16, 1, RIM);
    disc(t, 7.55, 0.2, 0.78, PLASTER);
    disc(t, 7.55, 0.23, 0.2, RIM);
    for (let i = 0; i < 6; i++) {
      const turn = (i * Math.PI) / 3;
      disc(
        t + Math.cos(turn) * 0.48,
        7.55 + Math.sin(turn) * 0.48,
        0.23,
        0.2,
        "#8f8b81",
      );
    }
  }

  const step = 0.45;
  const forward = (line: [Point, Point], from: Point) => {
    const wall = facing(...line, from, layers);
    return [wall.point(0, step), wall.point(wall.length, step)] as [
      Point,
      Point,
    ];
  };
  const inside = mix(...BACK, 0.5);
  const court: Point = [inside[0] + 4, inside[1] + 12];
  for (const [line, from] of [
    [GATE, outside],
    [BACK, court],
  ] as const) {
    const span = forward(line, from);
    arches(at, nav, span, from, {
      bays: 1,
      half: PASSAGE,
      spring: 4,
      top: TOP,
      color: STONE,
      stone: RIM,
      columns: false,
    });
    const v = facing(...span, from, at(middle));
    const m = v.length / 2;
    for (const k of [-1, 1]) {
      const t = m + k * 3.25;
      v.slab([t - 0.4, t + 0.4, 0, TOP], 0.22, STONE, "plain");
      v.slab([t - 0.5, t + 0.5, 6.4, 6.8], 0.34, RIM, "plain");
      // Columns carrying the arch.
      const p = onWall(v, m + k * (PASSAGE + 0.3), 0.18);
      p.box(0, 0, 0, 0.55, 0.9, 0.4, RIM);
      p.bar([0, 0.9, 0], [0, 3.6, 0], 0.17, 0.15, RIM, 10);
      p.box(0, 3.6, 0, 0.6, 0.4, 0.45, RIM);
    }
    // Three little arches, the middle one higher.
    for (const [x, high] of [
      [-0.75, 8.9],
      [0, 9.3],
      [0.75, 8.9],
    ]) {
      const p = onWall(v, m + x);
      for (const [r, z, color] of [
        [0.4, 0.1, RIM],
        [0.27, 0.14, DARK],
      ] as const) {
        p.box(0, 7.6, z / 2, r * 2, high - 7.6, z, color);
        p.bar([0, high, 0], [0, high, z], r, r, color, 14);
      }
    }
  }

  const along = Math.hypot(BACK[0][0] - GATE[0][0], BACK[0][1] - GATE[0][1]);
  const { length } = facing(...GATE, outside, layers);
  const m = new Prop(at(middle), middle, outward(w));
  const half = length / 2,
    deep = along / 2 + step;
  m.slab(
    [
      [-half, VAULT],
      [half, VAULT],
      [half, TOP],
      [-half, TOP],
    ],
    -deep + 0.4,
    deep - 0.4,
    PLASTER,
  );
  m.slab(
    [
      [-half, TOP],
      [half, TOP],
      [0, TOP + 1.7],
    ],
    -deep,
    deep,
    STONE,
  );
  for (const k of [-1, 1]) {
    const eave: [number, number] = [k * (half + 0.4), TOP - 0.1],
      ridge: [number, number] = [0, TOP + 1.8];
    const outline: [number, number][] = [
      eave,
      ridge,
      [0, ridge[1] + 0.22],
      [eave[0], eave[1] + 0.22],
    ];
    m.slab(k > 0 ? outline : outline.reverse(), -deep - 0.3, deep + 0.3, TILES);
  }
  m.bar([0, TOP + 1.9, deep], [0, TOP + 3.7, deep], 0.05, 0.05, DARK, 6);
  m.box(0, TOP + 3, deep, 0.9, 0.09, 0.09, DARK);
  m.box(0, -0.1, 0, PASSAGE * 2, 0.13, deep * 2, "#b9b3a6");
  // Iron leaves, open against the sides of the passage.
  for (const k of [-1, 1]) {
    const x = k * (PASSAGE - 0.08);
    for (let z = deep - 2.4; z < deep - 0.6; z += 0.2)
      m.box(x, 0.1, z, 0.04, 2.7, 0.04, DARK);
    for (const y of [0.2, 1.4, 2.6])
      m.box(x, y, deep - 1.5, 0.05, 0.07, 1.9, DARK);
  }
}

/** Chapel at the end of the avenue; its front is a guess. */
function chapel(ring: Point[], at: At) {
  const end: Point = [10041.9, 4543.1];
  const walls = ring
    .slice(1)
    .map((b, i) => facing(ring[i], b, end, at(end)))
    .filter((w) => w.length > 3);
  const gap = (w: Wall) => {
    const p = w.point(w.length / 2, 0);
    return Math.hypot(p[0] - end[0], p[1] - end[1]);
  };
  const w = walls.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  const m = onWall(w, w.length / 2);
  for (const [r, z, color] of [
    [1.15, 0.12, RIM],
    [0.85, 0.17, "#6d4f38"],
  ] as const) {
    m.box(0, 0, z / 2, r * 2, 2.6, z, color);
    m.bar([0, 2.6, 0], [0, 2.6, z], r, r, color, 18);
  }
  m.bar([0, 5.6, 0], [0, 5.6, 0.12], 0.7, 0.7, RIM, 18);
  m.bar([0, 5.6, 0], [0, 5.6, 0.17], 0.5, 0.5, DARK, 18);
  for (const k of [-1, 1])
    m.box(k * (w.length / 2 - 0.35), 0, 0.1, 0.6, 7.6, 0.24, STONE);
}

export function addAsolaCemetery(data: WorldData, at: At, nav: Navigation) {
  const ground = (p: Point) => at(p, elevation);
  gate(at, nav);
  const heading = outward(facing(...GATE, [10009, 4440], at(GATE[0])));
  for (const f of data.features) {
    if (FIELDS.has(f.id))
      for (const polygon of f.polygons ?? [])
        buryIn(polygon, undefined, ground, nav, heading);
    if (f.id === CHAPEL) chapel(simplify(oriented(f.polygons![0][0])), at);
    if (f.tags.cemetery !== "asola" || BARE.has(f.id)) continue;
    const height = Math.min(5.2, parseFloat(f.tags.height));
    const ring = simplify(oriented(f.polygons![0][0]));
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      const w = new Wall(a, b, at(mix(a, b, 0.5)));
      if (w.length < 3) continue;
      const clear = [0.15, 0.5, 0.85].every((k) => {
        const p = w.point(w.length * k, 0.8);
        return pointInPolygon(p, [OUTLINE]) && !nav.heightAt(p);
      });
      if (clear) niches(w, height);
    }
  }
  // Clipped trees either side of the front.
  for (const p of [
    [9994.5, 4460.3],
    [9998, 4459.2],
    [10001.3, 4458],
    [10024.6, 4452.2],
    [10028, 4451],
    [10031.5, 4450],
  ] as Point[]) {
    if (!nav.isFree(p, 0.6)) continue;
    const m = new Prop(at(p), p, p[0]);
    m.bar([0, -0.1, 0], [0, 1.4, 0], 0.09, 0.07, "#6d5540", 6);
    m.ball(0, 2.3, 0, 1.2, "#6f9440");
    nav.addObstacle(p, 0.35);
  }
}
