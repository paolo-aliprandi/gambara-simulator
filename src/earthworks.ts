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

/** The same line where it crosses Ghedi, 14 km of other towns further north. */
export const GHEDI_TRACK: Point[] = [
  [-4201.5, -21791.8],
  [-4176, -21748.3],
  [-4140.9, -21688.2],
  [-4131.9, -21670.9],
  [-3992.5, -21427.1],
  [-3946.3, -21348.3],
  [-3932.6, -21324.4],
  [-3631.1, -20799.9],
  [-3493.6, -20559.5],
  [-3332.7, -20283],
  [-3281.8, -20192.1],
  [-3278.4, -20186.1],
  [-3032.7, -19759.8],
  [-2863.1, -19466.2],
  [-2850.1, -19443.7],
  [-2567.3, -18951.6],
  [-2359.3, -18588.1],
  [-2316.8, -18516.5],
  [-2130.3, -18201.6],
  [-2082.8, -18132.5],
  [-2027, -18064.3],
  [-1945.5, -17975.6],
  [-1818.2, -17858.8],
  [-1699.6, -17755.2],
  [-1537, -17617.8],
  [-1511.1, -17595.7],
  [-1318.8, -17431.6],
  [-1306.3, -17420.6],
  [-1260.8, -17381.6],
  [-1226.9, -17352.8],
  [-1220.4, -17347.3],
  [-1050.9, -17201.7],
  [-1011.6, -17168.3],
  [-972.3, -17134.8],
  [-895.3, -17070.2],
  [-837.3, -17020.6],
  [-803.2, -16991.5],
  [-772.6, -16965.3],
  [-753.7, -16948],
  [42.5, -16266.6],
  [276.4, -16067],
  [358.8, -15996.6],
  [385.4, -15974],
  [528.9, -15851.4],
  [1306.2, -15186.2],
  [1779.5, -14781],
  [1855.8, -14715.9],
  [1953, -14632.8],
  [1997.4, -14594.7],
  [2040.6, -14554.3],
  [2081.2, -14514.6],
  [2120.6, -14475],
  [2158, -14433.8],
  [2194.6, -14391.9],
  [2230.8, -14347.9],
  [2266.9, -14300.1],
  [2300, -14255],
  [2331, -14208.9],
  [2395.7, -14112.8],
  [2608.6, -13789.1],
  [2732, -13601.3],
  [2832.5, -13453.6],
  [2869.4, -13397.5],
  [2874.6, -13389.7],
  [2984.1, -13223.2],
];
/** Tracks beside both platforms of Ghedi, and the one to the factories. */
export const GHEDI_SIDINGS: Point[][] = [
  [
    [-1260.8, -17381.6],
    [-1235.3, -17353.5],
    [-1230.5, -17348.1],
    [-1172, -17298.1],
    [-1054.2, -17197.9],
    [-1014.9, -17164.5],
    [-975.5, -17131],
    [-844.2, -17019.3],
    [-825.1, -17003.2],
    [-812.6, -16992.6],
    [-793.5, -16978.2],
    [-772.6, -16965.3],
  ],
  [
    [-1306.3, -17420.6],
    [-1266.1, -17391.9],
    [-1243.2, -17374.1],
    [-1224.7, -17358.6],
    [-1167.8, -17310.6],
    [-1057.3, -17216.3],
    [-844, -17034.2],
    [-840.5, -17030.8],
    [-824.1, -17014.8],
    [-803.2, -16991.5],
  ],
  [
    [260.2, -16074.4],
    [290.6, -16049.2],
    [294.8, -16045.9],
    [314.1, -16026.4],
    [519.4, -15849.2],
  ],
];
export const TRACKS = [TRACK, GHEDI_TRACK];
export const RAILS = [TRACK, ...SIDINGS, GHEDI_TRACK, ...GHEDI_SIDINGS];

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
  // Ghedi
  { at: [-1816.7, -17857.5], height: 45.75, road: 7, gated: true },
  { at: [-1318.8, -17431.6], height: 44.15, road: 5.6, gated: true },
  { at: [-751.2, -16945.8], height: 43.65, road: 3.6, gated: true },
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
  // Via Borgosatollo and a cycle path, at Ghedi
  { at: [-2779.3, -19320.5], dir: [0.085, -0.996], half: 4, height: 53.4 },
  { at: [98.5, -16218.8], dir: [0.866, -0.5], half: 1.7, height: 41.7 },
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
  { at: [-3032.7, -19759.8], height: 53.6 },
  { at: [-2567.3, -18951.6], height: 50.2 },
  { at: [245.8, -16092.8], height: 39.6 },
];

/**
 * Bridges of the ring road of Asola, over the Chiese and over the railway, and
 * of the provincial road at Ghedi, over the railway and over Via Foscolo. Then
 * the flyovers of Ghedi: the provincial road over the roundabout towards
 * Gottolengo, Via Leopardi and a farm road over the provincial road.
 */
export const DECKS: {
  id: string;
  a: Spot;
  b: Spot;
  width: number;
  /** Length of the solid concrete at both ends, hiding the earth. */
  solid?: number;
  /** Width of the pavements on it. */
  walks?: number;
}[] = [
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
  {
    id: "gh-way/66894405",
    a: [270.4, -16097.2, 48.9],
    b: [226, -16087.9, 48.7],
    width: 9.4,
  },
  {
    id: "gh-way/66894408",
    a: [118.5, -16065.5, 47.1],
    b: [72, -16055.8, 45.1],
    width: 9.4,
  },
  {
    id: "gh-way/61841149",
    a: [-839.2, -15806.2, 42.6],
    b: [-941.2, -15757.1, 42.3],
    width: 10.6,
    solid: 9,
  },
  {
    id: "gh-way/61841157",
    a: [-571.3, -15931.2, 43.7],
    b: [-530.3, -15907.9, 43.65],
    width: 10.4,
    solid: 9,
    walks: 1.6,
  },
  {
    id: "gh-way/81911089",
    a: [-1216.4, -15649.6, 42.15],
    b: [-1210.8, -15608.8, 42.15],
    width: 9.4,
    solid: 9.8,
    walks: 1.5,
  },
];
/** Banks up to those bridges, from the surveyed spots on the road. */
export const RAMPS: Spot[][] = [
  [[9014, 3000, -3.06], [8943, 3025, -3.26], DECKS[0].a],
  [DECKS[0].b, [8608, 3143, -0.51], [8593, 3148, 0.07], DECKS[1].a],
  [DECKS[1].b, [8412, 3211, 1.18], [8354, 3231, -1.09], [8244, 3271, -7.2]],
  [
    [560, -16159.9, 40.9],
    [480, -16142.8, 44.2],
    [402, -16126, 46.5],
    [297, -16103, 48.2],
    DECKS[2].a,
  ],
  [DECKS[2].b, [150, -16072.1, 47.5], DECKS[3].a],
  [
    DECKS[3].b,
    [11, -16043.1, 42.8],
    [-32, -16034.2, 41.7],
    [-72, -16025.9, 41.3],
    [-120, -16016, 40.2],
  ],
  [
    [-602.7, -15904, 37.3],
    [-685, -15871.5, 39],
    [-760.3, -15843.4, 41.13],
    [-785.5, -15832.2, 41.8],
    DECKS[4].a,
  ],
  [
    DECKS[4].b,
    [-957.8, -15749.4, 42.2],
    [-1005.2, -15727.5, 41.1],
    [-1080, -15692.9, 38.6],
    [-1154.7, -15658.4, 36.3],
  ],
  [
    [-712, -16011, 37.25],
    [-638.9, -15962.8, 39.48],
    [-603, -15949.3, 41.6],
    [-584.8, -15939.2, 43],
    DECKS[5].a,
  ],
  [
    DECKS[5].b,
    [-490.1, -15886.2, 41.28],
    [-457.5, -15868, 39.3],
    [-408, -15839.7, 37.9],
  ],
  [[-1213.3, -15759.5, 37.62], [-1221.5, -15689.4, 40.02], DECKS[6].a],
  [
    DECKS[6].b,
    [-1215.3, -15568.4, 40.02],
    [-1240.3, -15495, 36.22],
    [-1248.3, -15447.7, 35.12],
  ],
];
/**
 * The plain under the flyovers of Ghedi, where the survey has a hump of earth
 * in place of each of them.
 */
const PLAIN: Spot[][] = [
  [
    [-661, -15881, 37.36],
    [-734, -15852.5, 36.8],
    [-839.2, -15806.2, 36.44],
    [-941.2, -15757.1, 36.44],
    [-1012, -15724.4, 36.3],
    [-1132, -15669, 36.22],
  ],
  [
    [-600, -15947.7, 37.4],
    [-571.3, -15931.2, 37.25],
    [-530.3, -15907.9, 37.25],
    [-500, -15891.5, 37.3],
  ],
  [
    [-1219.5, -15672, 35.7],
    [-1216.4, -15649.6, 35.5],
    [-1210.8, -15608.8, 35.5],
    [-1213.5, -15585, 35.5],
  ],
];
/** Paths dug to pass under the railway. */
const CUTS: Spot[][] = [
  [
    [50, -16237.6, 40.3],
    [91.1, -16216, 38.2],
    [93.5, -16215.9, 38],
    [105.1, -16222.6, 38],
    [112.5, -16223.3, 38.2],
    [152, -16209.4, 40.7],
  ],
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
function grade(survey: Relief, track: Point[]): Spot[] {
  const steps = paced(track, 20);
  const bridges = [DECKS[1], DECKS[2]].map(({ a, b }): Point[] => [
    [a[0], a[1]],
    [b[0], b[1]],
  ]);
  // Under those bridges the survey measured the road.
  const raw = steps.map(({ p }) =>
    bridges.some((b) => nearestOnLine(p, b).distance < 50) ? NaN : survey(p),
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
  const ties = LEVELS.filter(({ at }) => nearestOnLine(at, track).distance < 40)
    .map(({ at, height }) => {
      let i = 0;
      for (const [k, { p }] of steps.entries())
        if (span(p, at) < span(steps[i].p, at)) i = k;
      return { s: steps[i].s, off: height - smooth[i] };
    })
    .sort((p, q) => p.s - q.s);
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
  /** Only digs, for the banks across it to stand. */
  digs: boolean;
};
const CELL = 32,
  /** Nothing is shaped west and south of these. */
  WEST = 5900,
  NORTH = -12900,
  /** Run of a bank for each metre of height. */
  SLOPE = 1.4,
  WIDEST = 24;
const keyOf = (i: number, j: number) => i * 4096 + j;
const cell = (v: number) => Math.floor(v / CELL);
/** One byte for each square, to answer at once where nothing is shaped. */
let touched = new Uint8Array(0);
const ROWS = 1024;
const slot = (i: number, j: number) => (i + 256) * ROWS + j + 896;
const untouched = (p: Point) => !touched[slot(cell(p[0]), cell(p[1]))];
let reaches: Map<number, Reach[]> | null = null;
let rails: Spot[][] = [];

/** Shapes the ground from now on, or no longer without a survey. */
export function layEarthworks(survey: Relief | null) {
  reaches = null;
  rails = [];
  if (!survey) return;
  touched = new Uint8Array(640 * ROWS);
  const cells = new Map<number, Reach[]>();
  let course = 0;
  const add = ({ line, half }: Course, rail: boolean, digs = false) => {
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
        digs,
      };
      const r = half + WIDEST;
      const [west, east] = [Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r];
      const [north, south] = [
        Math.min(a[1], b[1]) - r,
        Math.max(a[1], b[1]) + r,
      ];
      for (let x = cell(west); x <= cell(east); x++)
        for (let z = cell(north); z <= cell(south); z++) {
          touched[slot(x, z)] = 1;
          const there = cells.get(keyOf(x, z));
          if (there) there.push(reach);
          else cells.set(keyOf(x, z), [reach]);
        }
    }
  };
  rails = TRACKS.map((track) => grade(survey, track));
  for (const line of RAMPS) add({ line, half: 6 }, false);
  for (const line of CUTS) add({ line, half: 1.7 }, false);
  // The first takes in the whole roundabout.
  for (const [i, line] of PLAIN.entries())
    add({ line, half: i ? 22 : 34 }, false, true);
  for (const line of rails) add({ line, half: 2.6 }, true);
  for (const siding of [...SIDINGS, ...GHEDI_SIDINGS]) {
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
  const dx = (b[0] - a[0]) / l,
    dz = (b[1] - a[1]) / l;
  const x = p[0] - a[0],
    z = p[1] - a[1];
  const s = x * dx + z * dz;
  const past = s < 0 ? -s : Math.max(0, s - l);
  const side = Math.abs(x * dz - z * dx);
  return {
    along: Math.min(1, Math.max(0, s / l)),
    past,
    side,
    away: Math.sqrt(past * past + side * side),
  };
}

/** Height of the main line beside p. */
export function railHeight(p: Point): number {
  let best = Infinity,
    height = 0;
  for (const line of rails)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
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
  if (!reaches || untouched(p)) return ground;
  const near = reaches.get(keyOf(cell(p[0]), cell(p[1])));
  if (!near) return ground;
  let open: boolean | null = null;
  // The closest stretch of each bank, or its joints would make steps.
  let closest: Map<
    number,
    { off: number; away: number; y: number; digs: boolean }
  > | null = null;
  for (const { course, a, b, l, half, square, rail, digs } of near) {
    // Most stretches of a square are too far aside: settled without a measure.
    const aside = (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]);
    if (Math.abs(aside) > (half + WIDEST + 0.01) * l) continue;
    const { along, past, side, away } = project(p, a, b, l);
    if (away >= (closest?.get(course)?.away ?? Infinity)) continue;
    const end = along === 0 ? square[0] : along === 1 && square[1];
    const off = end
      ? Math.hypot(past, Math.max(0, side - half))
      : Math.max(0, away - half);
    if (off > WIDEST) continue;
    if (rail && (open ??= underRails(p))) continue;
    closest ??= new Map();
    closest.set(course, { off, away, y: mix(a[2], b[2], along), digs });
  }
  if (!closest) return ground;
  let low = ground,
    high = -Infinity;
  for (const { off, y, digs } of closest.values()) {
    low = Math.min(low, y + off / SLOPE);
    if (!digs) high = Math.max(high, y - off / SLOPE);
  }
  return Math.max(low, high);
}

/** How far the bank at p stands above the ground around it. */
export const bankAbove = (p: Point, height: (p: Point) => number) =>
  height(p) -
  Math.min(
    ...[-16, 16].flatMap((d) => [
      height([p[0] + d, p[1]]),
      height([p[0], p[1] + d]),
    ]),
  );

/** Whether p may be on a bank or in a cutting. */
export const nearEarthworks = (p: Point) =>
  !!reaches?.has(keyOf(cell(p[0]), cell(p[1])));

/** Whoever is this far below a deck passes under it. */
export const UNDER = 1.5;
/** Height of the bridge at p, if there is one. */
export const deckAt = (p: Point) => bridgeAt(p)?.height ?? null;
/**
 * The bridge at p. Its pavements are part of the drawing on the flyovers, and
 * of the survey on the others.
 */
export function bridgeAt(p: Point): { height: number; drawn: boolean } | null {
  if (!reaches || (p[0] < WEST && p[1] > NORTH)) return null;
  for (const { a, b, width, solid } of DECKS) {
    const reach = span(a, b) / 2 + width;
    if (
      Math.abs(p[0] - (a[0] + b[0]) / 2) > reach ||
      Math.abs(p[1] - (a[1] + b[1]) / 2) > reach
    )
      continue;
    const { along, past, side } = project(p, a, b, span(a, b));
    if (!past && side < width / 2 + 0.5)
      return { height: mix(a[2], b[2], along), drawn: solid !== undefined };
  }
  return null;
}
