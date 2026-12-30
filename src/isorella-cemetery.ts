import { buryIn, niches } from "./cemetery";
import { pointInPolygon, type Point } from "./geo";
import { Prop } from "./monuments";
import { onWall, Site } from "./site";
import { facing, type At } from "./street";
import { elevation } from "./terrain";
import type { Works } from "./town-code";
import type { WorldData } from "./types";

const ids = (list: string) => new Set(list.split(" ").map((id) => `is-${id}`));
/** Courts, corridors and beds inside the walls. */
const INSIDE = ids(
  "w758 w81 w1941 w234 w431 w849 w869 w1491 green337 green929 green1070 green1482",
);
const BLOCKS = ids(
  "v138 v382 v611 v1229 v1289 v1323 v1408 v1550 v1566 v1618 v2227 v2303 v2359 v2654",
);
const CHAPEL = ids("v893 v1077 v1726 v3018");
/** Knee-high roofs in the survey, over corridors one walks through. */
const CORRIDORS = ids("v461 v1027 v1498 v1539 v1639 v1650");
const FIELDS = ids("w81 w1941 green337 green929");
const GATE: [Point, Point] = [
  [2052.2, -5564.9],
  [2056.9, -5562.9],
];
const STRIP = "#dcab78",
  PLINTH = "#a97f55",
  PORTAL = "#b07f4e",
  EAVE = "#4a3930",
  IRON = "#2b2b2c",
  STEEL = "#8d9394",
  WHITE = "#eeeae0";

export function retouchIsorellaCemetery(data: WorldData) {
  data.features = data.features.filter((f) => !CORRIDORS.has(f.id));
  for (const f of data.features)
    if (BLOCKS.has(f.id) || CHAPEL.has(f.id)) f.tags.cemetery = "isorella";
    else if (INSIDE.has(f.id) && f.tags.surface === "crossing")
      f.tags.surface = "path";
}

/** Ochre portal on Via Europa Unita, its iron leaves open inwards. */
function gate({ at, nav }: Works) {
  const p: Point = [2054.5, -5563.9];
  const w = facing(...GATE, [2058, -5572], at(p, elevation(p))),
    L = w.length,
    side = (L - 3.3) / 2;
  for (const [a, b] of [
    [0, side],
    [L - side, L],
  ]) {
    w.slab([a, b, 0, 5.6], 0.2, PORTAL, "plaster", -0.6);
    nav.addWall(w.point(a, -0.2), w.point(b, -0.2));
  }
  w.slab([side, L - side, 3.3, 5.6], 0.2, PORTAL, "plaster", -0.6);
  w.slab([-0.08, L + 0.08, 5.6, 5.7], 0.28, EAVE, "plain", -0.68);
  for (const t of [side + 0.06, L - side - 0.06]) {
    const leaf = onWall(w, t, -0.6);
    for (let z = -1.6; z < 0; z += 0.16)
      leaf.box(0, 0.1, z, 0.035, 2.6, 0.035, IRON);
    for (const y of [0.15, 1.3, 2.4])
      leaf.box(0, y, -0.8, 0.05, 0.07, 1.6, IRON);
    leaf.box(0, 0.2, -0.8, 0.03, 0.9, 1.6, IRON);
    leaf.box(0, 1.35, -0.8, 0.07, 0.9, 0.65, WHITE);
    nav.addWall(w.point(t, -0.6), w.point(t, -2.2));
  }
}

/** Curved rows round the chapel, read on the orthophoto. */
function rings({ at, nav }: Works) {
  const [cx, cz]: Point = [2031, -5550.3];
  const rad = Math.PI / 180;
  for (let r = 7; r < 14.5; r += 1.75)
    for (const [from, to] of [
      [-78, -28],
      [-20, 50],
      [64, 118],
    ]) {
      const n = Math.floor(((to - from) * rad * r) / 1.15);
      for (let i = 0; i <= n; i++) {
        const a = (from + ((to - from) * i) / n) * rad;
        const p: Point = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
        if (!nav.isFree(p, 0.5)) continue;
        const m = new Prop(at(p), p, Math.PI / 2 - a, "detail");
        const color = ["#dedad1", "#d0ccc3", "#c3beb4"][(i * 7 + n) % 3];
        m.box(0, 0, 0, 0.8, 0.25, 1.05, color);
        m.box(0, 0.25, -0.42, 0.75, 0.6, 0.12, color);
        nav.addObstacle(p, 0.45);
      }
    }
}

/** Metal roof on posts that shows above the walls from Via Nicolini. */
function canopy({ at }: Works) {
  const p: Point = [2061.05, -5538],
    heading = Math.atan2(0.38, 0.925);
  const m = new Prop(at(p), p, heading),
    W = 5.1,
    D = 4.9;
  for (const x of [-W + 0.4, W - 0.4])
    for (const z of [-D + 0.5, D - 0.5])
      m.bar([x, 3.9, z], [x, 5.3, z], 0.07, 0.07, STEEL, 6);
  const roof = new Prop(at(p), p, heading + Math.PI / 2);
  for (const pitch of [
    [
      [-D, 5.2],
      [0, 6.4],
      [0, 6.5],
      [-D, 5.3],
    ],
    [
      [0, 6.4],
      [D, 5.2],
      [D, 5.3],
      [0, 6.5],
    ],
  ] as [number, number][][])
    roof.slab(pitch, -W, W, "#b9bfbf");
}

/** The outside follows Street View; the inside is read from above. */
export function addIsorellaCemetery(works: Works) {
  const { data, at, nav } = works;
  const inside = data.features
    .filter((f) => INSIDE.has(f.id))
    .flatMap((f) => f.polygons ?? []);
  for (const f of data.features) {
    if (!BLOCKS.has(f.id)) continue;
    const height = Number(f.tags.height);
    let run = 0;
    for (const w of new Site(data, at, f.id).walls()) {
      const L = w.length,
        out = w.point(L / 2, 0.7);
      if (inside.some((p) => pointInPolygon(out, p))) {
        if (L > 1.2) niches(w, height);
        continue;
      }
      if (!nav.isFree(w.point(L / 2, 0.4), 0.05)) continue;
      w.slab([0, L, 0, 0.65], 0.06, PLINTH);
      w.slab([0, L, height - 0.35, height - 0.1], 0.05, STRIP);
      w.slab([0, L, height - 0.1, height + 0.06], 0.22, EAVE);
      for (let t = 3.4 - (run % 3.4); t < L; t += 3.4) {
        const a = Math.max(t - 0.2, 0);
        w.slab([a, Math.min(t + 0.2, L), 0.65, height - 0.35], 0.04, STRIP);
        if (Math.round((run + t) / 3.4) % 4 === 0)
          w.slab([Math.max(a - 0.12, 0), a, 0, height - 0.1], 0.12, EAVE);
      }
      run += L;
    }
  }
  for (const f of data.features)
    if (FIELDS.has(f.id))
      for (const polygon of f.polygons ?? [])
        buryIn(polygon, "#cbc5b7", (p) => at(p), nav, 1.173);
  gate(works);
  rings(works);
  canopy(works);

  const chapel = new Site(data, at, "is-v893").wall([2036, -5549.5]),
    c = chapel.length / 2;
  chapel.slab([c - 1, c + 1, 0, 3.2], 0.1, WHITE);
  chapel.slab([c - 0.75, c + 0.75, 0, 2.95], 0.14, IRON);
  const cross = onWall(chapel, c, 0.12);
  cross.box(0, 5, 0, 0.12, 1.5, 0.1, IRON);
  cross.box(0, 5.95, 0, 0.75, 0.12, 0.1, IRON);
}
