import {
  bridgeAt,
  deckAt,
  UNDER,
  layEarthworks,
  nearEarthworks,
  shaped,
} from "./earthworks";
import {
  nearestOnLine,
  pointInPolygon,
  pointInRing,
  type Point,
  type Polygon,
} from "./geo";
import type { Feature } from "./types";

/** Surveyed ground heights on a regular grid, in centimetres above `level`. */
export type Terrain = {
  origin: Point;
  step: number;
  columns: number;
  level: number;
  /** Row by row; each value is the difference from the one before it. */
  deltas: number[];
};
const FADE = 400;

/**
 * The churchyard is a terrace: a wall holds it up on the main road and around
 * the apse, and grass banks slope down to the gardens on the south.
 */
export const CHURCHYARD = {
  top: 46.2,
  wall: [
    [450.3, 14.9],
    [446.4, 15.5],
    [446.6, 11.3],
    [449.7, 10.3],
    [460, 6.8],
    [475, 4],
    [489, 1.9],
    [500.6, 2.8],
    [509.8, 7.8],
    [511.7, 18.5],
    [512.7, 26.9],
    [504.2, 27.8],
  ] as Point[],
  rest: [
    [506, 45.6],
    [497, 43],
    [472, 42.5],
    [470, 35.5],
    [453.6, 33],
    [452.9, 31.3],
  ] as Point[],
  slope: 4,
};
export const TERRACE: Point[] = [
  ...CHURCHYARD.wall,
  ...CHURCHYARD.rest,
  CHURCHYARD.wall[0],
];
const open: Point[] = [CHURCHYARD.wall.at(-1)!, ...CHURCHYARD.rest];

/** Flight up to the churchyard; its foot runs from a to b, climbing left. */
export type Stairs = {
  a: Point;
  b: Point;
  depth: number;
  steps: number;
  rise: number;
  /** End of the foot line that the churchyard wall does not already close. */
  parapet: "a" | "b";
};
export const STAIRS: Stairs[] = [
  // From Via Bazzoni to the front of the church.
  {
    a: [448.05, 32.1],
    b: [445.45, 15.7],
    depth: 4.92,
    steps: 7,
    rise: 0.15,
    parapet: "a",
  },
  // From Piazza IV Novembre, behind the apse.
  {
    a: [514.2, 26.7],
    b: [516, 44.6],
    depth: 10,
    steps: 16,
    rise: 0.15,
    parapet: "b",
  },
];

/** Distance along the foot of the stairs, and in from it. */
function onStairs({ a, b }: Stairs, p: Point): [number, number] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const [x, z] = [p[0] - a[0], p[1] - a[1]];
  return [x * dx + z * dz, z * dx - x * dz];
}

/**
 * Raised porch of the cemetery, missing from the survey: `middle` of its front,
 * `heading` out of it, depth to the `back`, a flight of steps on both sides.
 */
export const PORCH = {
  middle: [-347.52, -591.87] as Point,
  heading: Math.atan2(-0.943, 0.333),
  half: 9.05,
  back: 6.5,
  rise: 0.4,
  steps: 1.05,
};
function porchRise(p: Point): number {
  const [x, z] = [p[0] - PORCH.middle[0], p[1] - PORCH.middle[1]];
  if (Math.abs(x) > 15 || Math.abs(z) > 15) return 0;
  const [s, c] = [Math.sin(PORCH.heading), Math.cos(PORCH.heading)];
  if (Math.abs(x * c - z * s) > PORCH.half) return 0;
  const out = x * s + z * c;
  const beyond = Math.max(out - 0.35, -PORCH.back - out, 0);
  return PORCH.rise * Math.max(0, 1 - beyond / (PORCH.steps - 0.35));
}

/** Low stone platform of the cannon in Via Marconi. */
export const CANNON: Point = [232.7, 364.7];
/** Island of the cannon, with the pavement round it. */
export const CANNON_ISLAND: Point[] = [
  [223.1, 354.8],
  [224.8, 354],
  [227.2, 353.2],
  [232.6, 352.1],
  [234.8, 355.2],
  [248.9, 377.8],
  [251.5, 382],
  [249.8, 382.9],
  [249.9, 384.9],
  [242.6, 385.1],
  [230.6, 385.4],
  [231.4, 396],
  [226.5, 396],
  [225.9, 391.1],
  [224.6, 377.1],
  [223.1, 354.8],
];
export const ISLAND_RISE = 0.14;
/** Top of the island, which ramps down to the pavement of Via Fiume. */
export const islandTop = (p: Point) =>
  ISLAND_RISE * Math.min(1, Math.max(0, (396 - p[1]) / 7));
function islandRise(p: Point): number {
  if (p[0] < 223 || p[0] > 252 || p[1] < 352 || p[1] > 396) return 0;
  if (!pointInRing(p, CANNON_ISLAND)) return 0;
  // Just inside the kerb, so that the road beside it stays flat.
  const edge = nearestOnLine(p, CANNON_ISLAND).distance;
  return islandTop(p) * Math.min(1, edge / 0.15);
}
const platformRise = (p: Point) =>
  0.37 *
  Math.min(
    1,
    Math.max(0, (2.6 - Math.hypot(p[0] - CANNON[0], p[1] - CANNON[1])) / 0.4),
  );

let grid: (Omit<Terrain, "deltas"> & { rows: number; cm: Int16Array }) | null =
  null;

export function loadTerrain(terrain: Terrain | undefined) {
  grid = null;
  layEarthworks(null);
  if (!terrain) return;
  const cm = new Int16Array(terrain.deltas.length);
  let value = 0;
  terrain.deltas.forEach((d, i) => (cm[i] = value += d));
  const { origin, step, columns, level } = terrain;
  grid = { origin, step, columns, level, rows: cm.length / columns, cm };
  // Only when the map reaches Asola.
  if (origin[0] + columns * step > 9100) layEarthworks(measured);
}

/** Ground as surveyed, without the churchyard and its steps. */
export const surveyed = (p: Point): number => shaped(p, measured(p));
/** How far a bank stands above the fields at p. */
export const bankRise = (p: Point): number =>
  nearEarthworks(p) ? surveyed(p) - measured(p) : 0;

function measured(p: Point): number {
  if (!grid) return 0;
  const { origin, step, columns, rows, cm } = grid;
  const u = (p[0] - origin[0]) / step,
    v = (p[1] - origin[1]) / step;
  const x = Math.min(columns - 1.001, Math.max(0, u)),
    y = Math.min(rows - 1.001, Math.max(0, v));
  const i = Math.floor(x),
    j = Math.floor(y);
  const o = j * columns + i;
  const fx = x - i,
    fy = y - j;
  let height =
    ((cm[o] * (1 - fx) + cm[o + 1] * fx) * (1 - fy) +
      (cm[o + columns] * (1 - fx) + cm[o + columns + 1] * fx) * fy) /
    100;
  // Beyond the survey the plain levels out.
  const outside = Math.hypot(u - x, v - y) * step;
  if (outside > 0) height *= Math.max(0, 1 - outside / FADE);
  return height;
}

/** Height of the churchyard on the same scale as `elevation`. */
export const terrace = () => (grid ? CHURCHYARD.top - grid.level : 0);

/** Whether p stands on something built up, with a drop at its edge. */
export const raised = (p: Point) => soil(p) - surveyed(p) > 0.1;

/** Whether p is on the churchyard or on its banks, but not on the steps. */
export function banked(p: Point): boolean {
  if (!grid || !raised(p)) return false;
  return !STAIRS.some((s) => {
    const [along, into] = onStairs(s, p);
    const width = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    return along > -0.5 && along < width + 0.5 && into > -0.5 && into < s.depth;
  });
}

/** How far pavements stand above the street. */
export const KERB = 0.12;
/** Depth of the water below its banks. */
export const WATERLINE = 0.75;
/** Pavements that are drawn, or stand on something, of their own. */
const LEVEL = new Set([
  "cannon-pavement",
  "fante",
  "kiosks",
  "ostello",
  // Footbridges over the moat
  "w19",
  "w148",
  "w268",
  "w278",
  "w289",
]);
const CELL = 8;
let walks = new Map<string, Polygon[]>();
export const isRaised = (f: Feature) =>
  f.kind === "surface" && f.tags.surface === "pavement" && !LEVEL.has(f.id);

/** From now on `elevation` includes the pavements among these. */
export function loadPavements(features: Feature[]) {
  walks = new Map();
  for (const f of features) {
    if (!isRaised(f)) continue;
    for (const polygon of f.polygons ?? []) {
      const cells = new Set<string>();
      const [xs, zs] = [0, 1].map((k) => polygon[0].map((p) => p[k]));
      const cell = (n: number) => Math.floor(n / CELL);
      for (let x = cell(Math.min(...xs)); x <= cell(Math.max(...xs)); x++)
        for (let z = cell(Math.min(...zs)); z <= cell(Math.max(...zs)); z++) {
          const middle: Point = [(x + 0.5) * CELL, (z + 0.5) * CELL];
          if (
            pointInPolygon(middle, polygon) ||
            polygon.some(
              (r) => nearestOnLine(middle, r).distance < CELL * Math.SQRT1_2,
            )
          )
            cells.add(`${x},${z}`);
        }
      for (const key of cells) {
        const there = walks.get(key);
        if (there) there.push(polygon);
        else walks.set(key, [polygon]);
      }
    }
  }
}
export function onPavement(p: Point): boolean {
  const there =
    walks.size &&
    walks.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`);
  return !!there && there.some((polygon) => pointInPolygon(p, polygon));
}

/** Ground height at p in metres, relative to the level of the town; for y see `bed`. */
export const elevation = (p: Point, y?: number): number =>
  bed(p, y) + kerbAt(p, y);
/** Height of the pavement at p, if whoever is at height y stands on one. */
export function kerbAt(p: Point, y = Infinity): number {
  if (!onPavement(p)) return 0;
  const bridge = bridgeAt(p);
  return bridge?.drawn && y > bridge.height - UNDER ? 0 : KERB;
}

/**
 * The same, as if there were no pavements. Where a bridge passes, whoever is at
 * height y stands on the ground under it when that is well below the deck.
 */
export function bed(p: Point, y = Infinity): number {
  const deck = deckAt(p);
  return deck !== null && y > deck - UNDER ? deck : soil(p);
}

/** What lies under the bridges, where there are any. */
export function soil(p: Point): number {
  const height = surveyed(p);
  // All that is built up is in the middle of Gambara.
  if (p[0] < -370 || p[0] > 520 || p[1] < -615 || p[1] > 400) return height;
  if (!grid || p[0] < 435 || p[0] > 520 || p[1] < -5 || p[1] > 50)
    return height + (grid ? porchRise(p) + platformRise(p) + islandRise(p) : 0);
  const rise = terrace() - height;
  if (rise <= 0) return height;
  for (const s of STAIRS) {
    const [along, into] = onStairs(s, p);
    const width = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    if (along < 0 || along > width || into < 0 || into > s.depth) continue;
    const climbed = (into / s.depth) * s.steps + 0.5;
    return Math.max(
      height,
      terrace() - Math.max(0, s.steps - climbed) * s.rise,
    );
  }
  if (pointInRing(p, TERRACE)) return height + rise;
  const away = nearestOnLine(p, open).distance;
  if (nearestOnLine(p, CHURCHYARD.wall).distance < away) return height;
  return height + rise * Math.max(0, 1 - away / CHURCHYARD.slope);
}
