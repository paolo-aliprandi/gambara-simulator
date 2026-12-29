import { nearestOnLine, type Point } from "./geo";

/**
 * Banks, cuttings and bridges of the railway and of Asola's ring road. The survey has a height every 20 m,
 * which mixes roads with whatever passes above or below them: these follow the
 * surveyed spots along the ring road, and the crossings along the railway.
 */
type Spot = [x: number, z: number, height: number];
type Course = { line: Spot[]; half: number };
type Relief = (p: Point) => number;

const span = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(b[0] - a[0], b[1] - a[1]);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Main line of the Brescia-Parma railway, from north to south. */
export const TRACK: Point[] = [
  [5957.7, -5080],
  [6033.2, -4834.7],
  [6085.7, -4664.3],
  [6148.1, -4461.7],
  [6189.2, -4328.1],
  [6202.9, -4283.6],
  [6261.4, -4094.1],
  [6464.3, -3435.4],
  [6543.2, -3179.9],
  [6594.9, -3011.6],
  [6624.3, -2914.4],
  [6642.7, -2853.4],
  [6655.4, -2812],
  [6705.7, -2648.8],
  [6724.5, -2588],
  [6743.3, -2526.8],
  [6806.5, -2321.9],
  [6823.7, -2266.1],
  [6898.3, -2028.2],
  [6923.5, -1944.2],
  [7069.7, -1469.8],
  [7195.8, -1062.5],
  [7278.2, -791.4],
  [7383.7, -453.6],
  [7398.1, -407.6],
  [7433.2, -285.4],
  [7445.1, -247.2],
  [7456.9, -209.1],
  [7535.7, 44.5],
  [7571.7, 161.5],
  [7629.4, 349.5],
  [7688.9, 543],
  [7759.5, 769],
  [7931.7, 1330.9],
  [7977.1, 1477.4],
  [8110.2, 1907.5],
  [8124.6, 1953.8],
  [8335.4, 2647],
  [8433.4, 2962.4],
  [8434.7, 2966.6],
  [8478.8, 3122.5],
  [8482.9, 3140],
  [8488.5, 3163.4],
  [8494.4, 3202.5],
  [8505.4, 3282.4],
  [8516.9, 3485.3],
  [8519.2, 3533.1],
  [8522, 3587.7],
  [8533.4, 3813.2],
  [8536.3, 3871.8],
  [8540.8, 3961],
  [8543, 4010.6],
  [8550.7, 4155.9],
  [8553.1, 4198],
  [8557.5, 4289.6],
  [8561.5, 4371.6],
  [8562.9, 4420],
  [8562.9, 4476],
  [8560.5, 4551.6],
  [8557.5, 4597.1],
  [8554.2, 4638.1],
  [8547.6, 4698.1],
  [8534.2, 4782.7],
  [8518.3, 4869.2],
  [8501.4, 4942.7],
  [8480.7, 5016.2],
  [8431.5, 5160.6],
  [8325.2, 5464.7],
  [8225.4, 5743.7],
  [8201.4, 5810.6],
  [8078.7, 6158.4],
  [7967.3, 6472.1],
  [7833.9, 6848.5],
  [7815.4, 6899.9],
  [7584.7, 7554.1],
  [7520.4, 7734.4],
  [7438.4, 7964],
  [7336, 8260],
];
/** Second track of Asola, its yard track nobody uses any more, and Remedello's. */
export const SIDINGS: Point[][] = [
  [
    [8516.9, 3485.3],
    [8522.8, 3533],
    [8525.7, 3557.9],
    [8527.4, 3588.4],
    [8538.3, 3812.9],
    [8541.3, 3871.5],
    [8545.7, 3960.7],
    [8548.2, 4010.2],
    [8553.1, 4104.5],
    [8550.7, 4155.9],
  ],
  [
    [8553.1, 4104.5],
    [8556.7, 4072],
    [8549.7, 3944.1],
  ],
  [
    [6642.7, -2853.4],
    [6645, -2842.4],
    [6648.2, -2821.8],
    [6651.3, -2811.2],
    [6701.2, -2647.4],
    [6719.9, -2586.6],
    [6738.8, -2525.4],
    [6798.9, -2330.6],
    [6806.8, -2307.5],
    [6817.1, -2283.1],
    [6823.7, -2266.1],
  ],
];

/** Roads on the level: height of the rails there, width of the road. */
export const CROSSINGS: {
  at: Point;
  height: number;
  road: number;
  gated: boolean;
}[] = [
  { at: [6085.7, -4664.3], height: 0.25, road: 2.6, gated: false },
  { at: [6261.4, -4094.1], height: 0.2, road: 6, gated: true },
  { at: [6624.3, -2914.4], height: 0.3, road: 5, gated: true },
  { at: [7195.8, -1062.5], height: -0.05, road: 2.6, gated: false },
  { at: [7383.7, -453.6], height: -0.3, road: 5.6, gated: true },
  { at: [7629.4, 349.5], height: -3.25, road: 2.6, gated: false },
  { at: [7977, 1477], height: -5.1, road: 2.6, gated: false },
  { at: [8433.5, 2962.9], height: -7.3, road: 2, gated: false },
  { at: [8519.3, 3533.9], height: -6.9, road: 6, gated: true },
  { at: [8209.1, 5789.3], height: -9.1, road: 2.6, gated: false },
  { at: [7967.2, 6472.4], height: -7.2, road: 5.6, gated: true },
  { at: [7833.9, 6848.6], height: -5.8, road: 6.4, gated: true },
  { at: [7520.4, 7734.4], height: -6.4, road: 5, gated: true },
];
/** Roads under the railway: their direction and half the opening. */
export const UNDERPASSES: {
  at: Point;
  dir: Point;
  half: number;
  height: number;
}[] = [
  { at: [8552.75, 4188.3], dir: [-0.669, 0.743], half: 4.6, height: -4.9 },
  { at: [8553, 4649.2], dir: [-0.989, -0.148], half: 2.5, height: -4.9 },
  { at: [8431.8, 5159.6], dir: [0.98, 0.2], half: 2.5, height: -5.8 },
  { at: [8369.8, 5337], dir: [0.966, 0.257], half: 2.3, height: -6.4 },
];
/** Thickness of the abutments, which hide where the bank stops. */
export const ABUTMENT = 1.8;
/** Edges where the bank stops short, for whoever lays a mesh over it. */
export const BREAKS = UNDERPASSES.map(({ at, dir, half }) => ({
  at,
  dir,
  half: half + ABUTMENT,
}));
const LEVELS: { at: Point; height: number }[] = [
  ...CROSSINGS,
  ...UNDERPASSES,
  { at: [6724.5, -2588], height: 0.1 },
  { at: [7445.1, -247.2], height: -1.75 },
  { at: [8538.3, 3900], height: -6.05 },
];

/** Bridges of the ring road, over the Chiese and over the railway. */
export const DECKS: { id: string; a: Spot; b: Spot; width: number }[] = [
  {
    id: "as-way/45420251",
    a: [8802.4, 3075.1, -3.55],
    b: [8689.9, 3113.7, -3.65],
    width: 11.6,
  },
  {
    id: "as-way/74740423",
    a: [8535.4, 3168.5, 1.24],
    b: [8456.5, 3195.6, 1.2],
    width: 10.4,
  },
];
const RING: Spot[][] = [
  [[9014, 3000, -3.06], [8943, 3025, -3.26], DECKS[0].a],
  [DECKS[0].b, [8608, 3143, -0.51], [8593, 3148, 0.07], DECKS[1].a],
  [DECKS[1].b, [8412, 3211, 1.18], [8354, 3231, -1.09], [8244, 3271, -7.2]],
];

/** Points every so often along a line, with the distance covered. */
export function paced(line: Point[], step: number) {
  const out: { p: Point; s: number }[] = [];
  let s = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const l = span(a, b),
      n = Math.max(1, Math.round(l / step));
    for (let k = 0; k < n; k++)
      out.push({
        p: [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)],
        s: s + (l * k) / n,
      });
    s += l;
  }
  out.push({ p: line[line.length - 1], s });
  return out;
}

/** Heights of the main line: the smoothed ground, tied to its crossings. */
function grade(survey: Relief): Spot[] {
  const steps = paced(TRACK, 20);
  const bridge = [DECKS[1].a, DECKS[1].b].map(([x, z]): Point => [x, z]);
  // Under the ring road the survey measured the bridge.
  const raw = steps.map(({ p }) =>
    nearestOnLine(p, bridge).distance < 50 ? NaN : survey(p),
  );
  const known = raw.map((h, i) => {
    if (!Number.isNaN(h)) return h;
    let from = i,
      to = i;
    while (Number.isNaN(raw[from])) from--;
    while (Number.isNaN(raw[to])) to++;
    return mix(raw[from], raw[to], (i - from) / (to - from));
  });
  const smooth = known.map((_, i) => {
    const near = known.slice(Math.max(0, i - 5), i + 6);
    return near.reduce((sum, h) => sum + h, 0) / near.length + 0.35;
  });
  const ties = LEVELS.map(({ at, height }) => {
    let i = 0;
    for (const [k, { p }] of steps.entries())
      if (span(p, at) < span(steps[i].p, at)) i = k;
    return { s: steps[i].s, off: height - smooth[i] };
  }).sort((p, q) => p.s - q.s);
  return steps.map(({ p, s }, i): Spot => {
    const next = ties.findIndex((t) => t.s >= s);
    let off = ties[ties.length - 1].off;
    if (next === 0) off = ties[0].off;
    else if (next > 0) {
      const [from, to] = [ties[next - 1], ties[next]];
      off = mix(from.off, to.off, (s - from.s) / (to.s - from.s));
    }
    return [p[0], p[1], smooth[i] + off];
  });
}

type Reach = {
  /** Which bank it belongs to. */
  course: number;
  a: Spot;
  b: Spot;
  l: number;
  half: number;
  /** Whether the bank ends square, as it does against a bridge. */
  square: [boolean, boolean];
  rail: boolean;
};
const CELL = 32,
  WEST = 5900,
  EAST = 9100,
  /** Run of a bank for each metre of height. */
  SLOPE = 1.4,
  WIDEST = 24;
const keyOf = (i: number, j: number) => i * 4096 + j;
const cell = (v: number) => Math.floor(v / CELL);
let reaches: Map<number, Reach[]> | null = null;
let rails: Spot[] = [];

/** Shapes the ground from now on, or no longer without a survey. */
export function layEarthworks(survey: Relief | null) {
  reaches = null;
  rails = [];
  if (!survey) return;
  const cells = new Map<number, Reach[]>();
  let course = 0;
  const add = ({ line, half }: Course, rail: boolean) => {
    course++;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const reach: Reach = {
        course,
        a,
        b,
        l: span(a, b),
        half,
        square: [i === 1, i === line.length - 1],
        rail,
      };
      const r = half + WIDEST;
      const [west, east] = [Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r];
      const [north, south] = [
        Math.min(a[1], b[1]) - r,
        Math.max(a[1], b[1]) + r,
      ];
      for (let x = cell(west); x <= cell(east); x++)
        for (let z = cell(north); z <= cell(south); z++) {
          const there = cells.get(keyOf(x, z));
          if (there) there.push(reach);
          else cells.set(keyOf(x, z), [reach]);
        }
    }
  };
  rails = grade(survey);
  for (const line of RING) add({ line, half: 6 }, false);
  add({ line: rails, half: 2.6 }, true);
  for (const siding of SIDINGS) {
    const line = paced(siding, 20).map(({ p }): Spot => [
      p[0],
      p[1],
      railHeight(p),
    ]);
    add({ line, half: 2.6 }, true);
  }
  reaches = cells;
}

function project(
  p: Point,
  a: readonly number[],
  b: readonly number[],
  l: number,
) {
  const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const [x, z] = [p[0] - a[0], p[1] - a[1]];
  const s = x * dx + z * dz;
  const past = s < 0 ? -s : Math.max(0, s - l);
  const side = Math.abs(x * dz - z * dx);
  return {
    along: Math.min(1, Math.max(0, s / l)),
    past,
    side,
    away: Math.hypot(past, side),
  };
}

/** Height of the main line beside p. */
export function railHeight(p: Point): number {
  let best = Infinity,
    height = 0;
  for (let i = 1; i < rails.length; i++) {
    const [a, b] = [rails[i - 1], rails[i]];
    if (Math.abs(a[1] - p[1]) > 60) continue;
    const { along, away } = project(p, a, b, span(a, b));
    if (away >= best) continue;
    best = away;
    height = mix(a[2], b[2], along);
  }
  return height;
}

/** Whether p is this close to a track. */
export const besideRails = (p: Point, margin: number) =>
  !!reaches
    ?.get(keyOf(cell(p[0]), cell(p[1])))
    ?.some(({ a, b, l, rail }) => rail && project(p, a, b, l).away < margin);

/** Inside the opening of an underpass, where no bank goes. */
export const underRails = (p: Point, margin = ABUTMENT) =>
  UNDERPASSES.some(({ at, dir, half }) => {
    const [x, z] = [p[0] - at[0], p[1] - at[1]];
    return (
      Math.abs(x * dir[0] + z * dir[1]) < 24 &&
      Math.abs(x * dir[1] - z * dir[0]) < half + margin
    );
  });

/** The ground at p once banks and cuttings are made in it. */
export function shaped(p: Point, ground: number): number {
  if (!reaches || p[0] < WEST || p[0] > EAST) return ground;
  const near = reaches.get(keyOf(cell(p[0]), cell(p[1])));
  if (!near) return ground;
  let low = ground,
    high = -Infinity;
  let open: boolean | null = null;
  // The closest stretch of each bank, or its joints would make steps.
  const closest = new Map<number, { off: number; away: number; y: number }>();
  for (const { course, a, b, l, half, square, rail } of near) {
    const { along, past, side, away } = project(p, a, b, l);
    if (away >= (closest.get(course)?.away ?? Infinity)) continue;
    const end = along === 0 ? square[0] : along === 1 && square[1];
    const off = end
      ? Math.hypot(past, Math.max(0, side - half))
      : Math.max(0, away - half);
    if (off > WIDEST) continue;
    if (rail && (open ??= underRails(p))) continue;
    closest.set(course, { off, away, y: mix(a[2], b[2], along) });
  }
  for (const { off, y } of closest.values()) {
    low = Math.min(low, y + off / SLOPE);
    high = Math.max(high, y - off / SLOPE);
  }
  return Math.max(low, high);
}

/** Whether p may be on a bank or in a cutting. */
export const nearEarthworks = (p: Point) =>
  !!reaches?.has(keyOf(cell(p[0]), cell(p[1])));

/** Height of the bridge at p, if there is one. */
export function deckAt(p: Point): number | null {
  if (!reaches || p[0] < 8450 || p[0] > 8810 || p[1] < 3060 || p[1] > 3210)
    return null;
  for (const { a, b, width } of DECKS) {
    const { along, past, side } = project(p, a, b, span(a, b));
    if (!past && side < width / 2 + 0.5) return mix(a[2], b[2], along);
  }
  return null;
}
