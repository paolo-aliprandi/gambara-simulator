import type { Layers } from "./buildings";
import type { Point } from "./geo";
import { Prop } from "./monuments";
import { middle, onWall, pane, Site } from "./site";
import { facing, fence, outward, trimmed } from "./street";
import type { Works } from "./town-code";

const GLASS = "#3b4a52",
  LIT = "#c9e0e4",
  METAL = "#c9cdcc",
  RED = "#d3222a",
  CREAM = "#e8dfcd",
  JOINT = "#b27e58",
  WATERY = "#8fb0b5",
  /** Render of the Iper Famila. */
  WALL = "#cc9468";

type Face = ReturnType<Site["wall"]>;
type V3 = [number, number, number];
/** Seen from both sides. */
function sheet(l: Layers, [a, b, c, d]: [V3, V3, V3, V3], color: string) {
  l.plain.quad(a, b, c, d, color);
  l.plain.quad(d, c, b, a, color);
}

/** Glass from the ground up to `top`, in bays about `bay` metres wide. */
export function glazing(
  w: Face,
  [t0, t1]: [number, number],
  top: number,
  bay: number,
  frame: string,
) {
  const n = Math.max(1, Math.round((t1 - t0) / bay));
  w.panel("detail", [t0, t1, 0.12, top], 0.04, GLASS);
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    w.slab([t - 0.05, t + 0.05, 0, top], 0.12, frame);
  }
  for (let y = 2.75; y < top - 0.5; y += 2.6)
    w.slab([t0, t1, y, y + 0.1], 0.11, frame);
  w.slab([t0, t1, top - 0.1, top + 0.1], 0.13, frame);
}
export function doors(w: Face, t: number, color: string) {
  w.panel("detail", [t - 1.5, t + 1.5, 0, 2.6], 0.14, LIT);
  for (const k of [-1.5, 0, 1.5])
    w.slab([t + k - 0.04, t + k + 0.04, 0, 2.6], 0.18, "#7f8789");
  w.slab([t - 1.65, t + 1.65, 2.6, 2.85], 0.3, color);
}
/** Roller door of a loading bay between black buffers. */
function dock(w: Face, t: number) {
  w.slab([t - 1.75, t + 1.75, 0.9, 4.3], 0.22, "#2b2e30");
  w.panel("detail", [t - 1.35, t + 1.35, 1.1, 3.9], 0.24, "#b9bfc0");
  for (let y = 1.5; y < 3.8; y += 0.45)
    w.panel("detail", [t - 1.35, t + 1.35, y, y + 0.04], 0.25, "#8f9698");
  for (const k of [-1, 1])
    w.slab(
      [t + k * 1.1 - 0.15, t + k * 1.1 + 0.15, 0.4, 0.85],
      0.35,
      "#1d1f20",
    );
}

/** Strokes of the letters, for lower cases one unit high. */
const loop = (from: number, to: number): [number, number][] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = from + ((to - from) * i) / 9;
    return [0.47 + Math.cos(a) * 0.47, 0.5 + Math.sin(a) * 0.5];
  });
const ROUND = Math.PI * 2;
const LETTERS: Record<string, [width: number, strokes: [number, number][][]]> =
  {
    i: [
      0,
      [
        [
          [0, 0],
          [0, 1],
        ],
        [
          [0, 1.42],
          [0, 1.5],
        ],
      ],
    ],
    l: [
      0,
      [
        [
          [0, 0],
          [0, 1.6],
        ],
      ],
    ],
    p: [
      0.94,
      [
        [
          [0, -0.5],
          [0, 1],
        ],
        loop(0, ROUND),
      ],
    ],
    e: [
      0.94,
      [
        [
          [0, 0.5],
          [0.94, 0.5],
        ],
        loop(0, 5.5),
      ],
    ],
    r: [
      0.55,
      [
        [
          [0, 0],
          [0, 1],
        ],
        [
          [0, 0.65],
          [0.2, 0.95],
          [0.55, 1],
        ],
      ],
    ],
    a: [
      0.94,
      [
        [
          [0.94, 0],
          [0.94, 1],
        ],
        loop(0, ROUND),
      ],
    ],
    f: [
      0.9,
      [
        [
          [0.25, -0.3],
          [0.25, 1.25],
          [0.42, 1.6],
          [0.75, 1.68],
          [1, 1.45],
        ],
        [
          [0, 1],
          [0.65, 1],
        ],
      ],
    ],
    m: [
      1.3,
      [
        [
          [0, 0],
          [0, 1],
        ],
        [
          [0, 0.75],
          [0.3, 1],
          [0.62, 0.8],
          [0.65, 0],
        ],
        [
          [0.65, 0.75],
          [0.95, 1],
          [1.27, 0.8],
          [1.3, 0],
        ],
      ],
    ],
  };
/** Letters that stand on a roof, with the lattice that props them. */
function roofSign(
  { at }: Works,
  floor: number,
  [a, b]: [Point, Point],
  outside: Point,
  roof: number,
) {
  const w = facing(a, b, outside, at(a, floor)),
    m = onWall(w, w.length / 2);
  const words: [string, number, string][] = [
    ["iper", 0.72, "#2f8a55"],
    ["famila", 1, RED],
  ];
  const SPACE = 0.52;
  const wide = words.reduce(
    (sum, [word, k]) =>
      sum + [...word].reduce((s, c) => s + (LETTERS[c][0] + SPACE) * k, 0),
    -SPACE,
  );
  const unit = w.length / wide,
    foot = roof + 0.75 + unit * 0.3;
  let x = -w.length / 2;
  for (const [word, k, color] of words)
    for (const c of word) {
      const [width, strokes] = LETTERS[c],
        size = unit * k,
        r = 0.15 * size;
      for (const line of strokes)
        for (let i = 1; i < line.length; i++) {
          const [p, q] = [line[i - 1], line[i]];
          m.bar(
            [x + p[0] * size, foot + p[1] * size, 0],
            [x + q[0] * size, foot + q[1] * size, 0],
            r,
            r,
            color,
            5,
          );
        }
      x += (width + SPACE) * size;
    }
  for (let i = 0; i <= 8; i++) {
    const t = (i / 8 - 0.5) * w.length;
    m.bar([t, roof, -0.3], [t, foot + unit, -0.3], 0.06, 0.06, "#8a8f90", 5);
    m.bar([t, roof, -2.2], [t, foot + unit, -0.3], 0.05, 0.05, "#8a8f90", 5);
  }
  m.bar(
    [-w.length / 2, foot + 0.2, -0.3],
    [w.length / 2, foot + 0.2, -0.3],
    0.06,
    0.06,
    "#8a8f90",
    5,
  );
}

export const FAMILA_HALL = "gh-v2453",
  FAMILA_ARCADE = "gh-v2049";
/** Rows of the car park: west end, east end, and where a lane cuts them. */
const ROWS: [Point, Point, number][] = [
  [[-890.6, -15672], [-846, -15664.6], 30.5],
  [[-893, -15656.6], [-840.6, -15649.6], 31.5],
  [[-894.6, -15641], [-836, -15633.4], 33.5],
  [[-896.4, -15625.2], [-828.8, -15616.6], 33.5],
  [[-898.6, -15609.6], [-828.4, -15600.8], 34],
];
/** Small domes and machinery, read off the aerial photograph. */
const DOMES: Point[] = [
  [-945.9, -15660.7],
  [-947.2, -15649.7],
  [-950.3, -15626.4],
  [-951.6, -15615.4],
  [-953, -15604.5],
  [-954.6, -15593.3],
  [-955.7, -15582.5],
  [-956.8, -15574.4],
  [-919.8, -15668.4],
  [-907.5, -15666.9],
  [-908.6, -15655.9],
  [-910, -15645.3],
  [-922.1, -15647.2],
  [-925.2, -15623.2],
  [-927.2, -15612.6],
  [-928.3, -15601.4],
  [-929.4, -15590.4],
];
const PLANT: [number, number, number, number, number][] = [
  [-955.5, -15642.5, 4.4, 2.4, 1.9],
  [-950, -15641.5, 5, 3, 1.5],
  [-957, -15636.5, 5.4, 2, 1.2],
  [-943.3, -15581.2, 2.4, 2.6, 1.7],
  [-938.6, -15580.6, 2.4, 2.6, 1.7],
  [-942.4, -15573.4, 3.4, 5, 1.4],
  [-933.7, -15571.4, 1.8, 13, 1.2],
  [-928, -15581, 2.8, 6, 1.5],
  [-927.4, -15569.6, 4.4, 3, 1.1],
];

function familaRoof(works: Works, hall: Site, top: number) {
  const m = (p: Point) => new Prop(hall.layers(), p, -0.12, "detail");
  for (const p of [
    [-934.6, -15638.6],
    [-925, -15637.2],
  ] as Point[]) {
    m(p).box(0, top, 0, 4.6, 1, 4.6, "#f1f1ec", 0.2);
    m(p).box(0, top + 1, 0, 3.4, 0.5, 3.4, WATERY, 0.7);
  }
  for (const p of DOMES) m(p).box(0, top, 0, 1.3, 0.45, 1.3, "#e9ece8", 0.2);
  for (const [x, z, w, d, tall] of PLANT) {
    m([x, z]).box(0, top, 0, w, tall, d, "#c5c9c7", 0.05);
    m([x, z]).box(0, top + tall, 0, w * 0.6, 0.2, d * 0.6, "#6f7677");
  }
  roofSign(
    works,
    hall.floor,
    [
      [-942.4, -15671.8],
      [-924, -15669.6],
    ],
    [-935, -15690],
    top,
  );
  roofSign(
    works,
    hall.floor,
    [
      [-917.6, -15625.5],
      [-915.6, -15608.6],
    ],
    [-890, -15617],
    top,
  );
}

function familaArcade({ data, at }: Works) {
  const arcade = new Site(data, at, FAMILA_ARCADE),
    l = arcade.layers();
  const nw: Point = [-912.5, -15630.9],
    ne: Point = [-904, -15629.8],
    se: Point = [-908.4, -15594.5],
    sw: Point = [-916.8, -15595.5];
  const lean = (a: Point, b: Point, k: number): Point => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
  ];
  const up = ([x, z]: Point, y: number): V3 => [x, y, z];
  // Tiles lean on the hall; the ends are closed by triangles of glass.
  const TOP = 6.95,
    EAVE = 5.35;
  const hn = lean(nw, sw, 0.12),
    hs = lean(sw, nw, 0.12),
    en = lean(nw, ne, 1.13),
    es = lean(sw, se, 1.13);
  sheet(l, [up(hs, TOP), up(es, EAVE), up(en, EAVE), up(hn, TOP)], "#b9694a");
  const ribs = new Prop(l, [0, 0], 0, "detail");
  for (let i = 1; i < 18; i++)
    ribs.bar(
      up(lean(hs, hn, i / 18), TOP + 0.03),
      up(lean(es, en, i / 18), EAVE + 0.03),
      0.05,
      0.05,
      "#a4583c",
      4,
    );
  for (const [far, top, low] of [
    [nw, hn, en],
    [sw, hs, es],
  ]) {
    const foot = up(far, EAVE - 0.1);
    sheet(l, [foot, up(low, EAVE), up(top, TOP), foot], "#9fb9bd");
  }
  const front = arcade.wall([-906.2, -15612]),
    F = front.length;
  const ends = [arcade.wall([-912.6, -15595]), arcade.wall([-908, -15630.4])];
  for (const w of [front, ...ends]) {
    glazing(w, [0.3, w.length - 0.3], 3.5, 2.2, METAL);
    w.slab([0, w.length, 3.6, 4.1], 0.3, CREAM);
  }
  for (let i = 0; i <= 7; i++) {
    const t = 0.3 + (i * (F - 0.6)) / 7;
    front.slab([t - 0.2, t + 0.2, 0, 3.7], 0.35, CREAM);
  }
  // White blinds of the bar.
  for (let i = 0; i < 7; i++) {
    const [a, b] = [0, 1].map((k) => 0.6 + ((i + k) * (F - 0.6)) / 7);
    const v = (t: number, out: number, y: number) => front.at(t, out, y);
    sheet(
      l,
      [
        v(a, 0.3, 3.5),
        v(b - 0.2, 0.3, 3.5),
        v(b - 0.2, 1.7, 2.7),
        v(a, 1.7, 2.7),
      ],
      "#f1eee4",
    );
  }
  doors(front, F / 2, METAL);
}

/** Cube of mirror glass over the entrance, in the notch of the hall. */
function familaCube({ nav, signs }: Works, hall: Site) {
  const l = hall.layers(),
    ring: Point[] = [
      [-901.4, -15639.6],
      [-902.6, -15630.4],
      [-911.9, -15631.5],
      [-910.8, -15640.8],
    ],
    [LOW, HIGH] = [3.9, 9.3];
  const inside = middle(ring);
  const up = ([x, z]: Point, y: number): V3 => [x, y, z];
  const [a, b, c, d] = ring;
  sheet(l, [up(a, LOW), up(b, LOW), up(c, LOW), up(d, LOW)], "#dcd9d0");
  sheet(l, [up(a, HIGH), up(b, HIGH), up(c, HIGH), up(d, HIGH)], "#a9b2b5");
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4],
      w = facing(p, q, [p[0] + q[0] - inside[0], p[1] + q[1] - inside[1]], l),
      L = w.length;
    w.panel("detail", [0, L, LOW, HIGH], 0, "#5e86a3");
    const n = Math.round(L / 1.35);
    for (let k = 0; k <= n; k++) {
      const t = (k * L) / n;
      w.slab([t - 0.04, t + 0.04, LOW, HIGH], 0.05, "#2f4554");
    }
    for (let y = LOW; y <= HIGH + 0.01; y += (HIGH - LOW) / 4)
      w.slab([0, L, y - 0.04, y + 0.04], 0.05, "#2f4554");
  });
  const m = new Prop(l, b, -0.12);
  m.box(-0.5, 0, 0.1, 0.7, LOW, 0.7, "#dcd9d0");
  nav.addObstacle(m.spot(-0.5, 0.1), 0.45);
  const entrance = hall.wall([-904.1, -15637.3]);
  glazing(entrance, [0.3, entrance.length - 0.3], 3.7, 1.6, "#4b5559");
  doors(entrance, entrance.length / 2, METAL);
  // The shop at the corner.
  const w = hall.wall([-899.9, -15653.8]),
    south = w.a[1] > w.b[1],
    t = (k: number) => (south ? k : w.length - k);
  for (const k of [1.9, 4.5]) {
    pane(w, [t(k), 0.25, 2.3, 2.2], { frame: METAL, glass: "#56666c" });
    w.panel("detail", [t(k) - 1.1, t(k) + 1.1, 0.25, 0.6], 0.12, RED);
  }
  signs.add("NKD", w, t(3.2), 2.9, 3.6, hall.floor, WALL, 0.05, 1.1, "#d6343c");
}
/** Grey double door with the red box of the hydrant beside it. */
function steelDoor(w: Face, t: number) {
  w.slab([t - 1, t + 1, 0, 2.4], 0.07, "#c3c5c6");
  w.panel("detail", [t - 0.02, t + 0.02, 0.05, 2.35], 0.09, "#7f8587");
  w.slab([t + 1.25, t + 1.75, 1, 1.65], 0.22, "#b8292c");
}
/** Round yellow bollards along a wall. */
function bollards({ at, nav }: Works, w: Face, from: number, to: number) {
  for (let t = from; t <= to; t += 3) {
    const p = w.point(t, 1.9);
    if (!nav.isFree(p, 0.4)) continue;
    const m = new Prop(at(p), p, 0);
    m.bar([0, 0, 0], [0, 0.3, 0], 0.3, 0.3, "#e6b04a", 8);
    m.bar([0, 0.3, 0], [0, 0.55, 0], 0.3, 0.12, "#e6b04a", 8);
    m.box(0, 0.54, 0, 0.18, 0.02, 0.18, "#e6b04a");
    nav.addObstacle(p, 0.3);
  }
}

function familaParking({ at, nav, paving }: Works) {
  for (const [a, b, gap] of ROWS) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      x = (b[0] - a[0]) / long,
      z = (b[1] - a[1]) / long;
    const p = (t: number, out: number): Point => [
      a[0] + x * t - z * out,
      a[1] + z * t + x * out,
    ];
    const line = (from: Point, to: Point) =>
      paving.marks.ribbon([from, to], 0.12, "#f1efe8", false);
    for (let t = 0; t <= long; t += 2.5)
      if (t <= gap || t >= gap + 4) line(p(t, -4.8), p(t, 4.8));
    line(p(0, 0), p(gap - 0.5, 0));
    line(p(gap + 4, 0), p(long, 0));
    // Shelter for the trolleys near the head of each row.
    const spot = p(3.75, 2.4);
    if (!nav.isFree(spot, 1.6)) continue;
    const m = new Prop(at(spot), spot, -Math.atan2(z, x), "detail");
    for (const u of [-1.05, 1.05])
      for (const v of [-2, 2]) m.box(u, 0, v, 0.08, 2.1, 0.08, "#8b9498");
    m.box(0, 2.1, 0, 2.4, 0.1, 4.4, "#9fb3b8");
    for (let i = 0; i < 7; i++) {
      m.box(0, 0.4, -1.6 + i * 0.45, 0.55, 0.5, 0.4, "#b9c0c4", 0.05);
      m.box(0, 0.92, -1.75 + i * 0.45, 0.55, 0.05, 0.05, RED);
    }
    nav.addObstacle(spot, 1.5);
  }
}

/** Hall, roof, sides, loading bays, arcade and car park of the Iper Famila. */
export function iperFamila(works: Works) {
  const { data, at, nav } = works;
  const hall = new Site(data, at, FAMILA_HALL),
    TOP = 6.6;
  for (const w of hall.walls()) {
    const L = w.length;
    w.slab([-0.1, L + 0.1, TOP, TOP + 0.3], 0.02, WALL, "plain", -0.3);
    w.slab(
      [-0.12, L + 0.12, TOP + 0.3, TOP + 0.42],
      0.1,
      "#e3e2dc",
      "plain",
      -0.35,
    );
    if (L < 8) continue;
    for (let y = 1.15; y < TOP; y += 1.15)
      w.panel("detail", [0, L, y, y + 0.05], 0.02, JOINT);
    for (let t = 9; t < L - 2; t += 9.2) {
      w.panel("detail", [t, t + 0.07, 0, TOP + 0.3], 0.025, JOINT);
      // Floodlight on its arm.
      onWall(w, t + 4).box(0, TOP + 0.35, 0.5, 0.5, 0.16, 0.9, "#8c8f8c");
    }
  }
  const north = hall.wall([-926.5, -15671.6]),
    east = hall.wall([-899.9, -15653.8]),
    west = hall.wall([-961.4, -15620.4]);
  for (let t = 3; t < north.length - 2; t += 2.35)
    if (Math.floor(t / 2.35) % 4)
      pane(north, [t, 3, 1.6, 1], { frame: METAL, glass: GLASS, bars: true });
  const wx = (w: Face, x: number, z: number) =>
    (x - w.a[0]) * w.dir[0] + (z - w.a[1]) * w.dir[1];
  for (const x of [-936.5, -931.5]) {
    const t = wx(north, x, -15672.8);
    steelDoor(north, t);
    bollards(works, north, t - 1.2, t + 2);
  }
  steelDoor(east, wx(east, -900.2, -15650.5));
  bollards(works, east, 1, east.length - 1);
  for (const k of [0.2, 0.5, 0.8]) steelDoor(west, west.length * k);
  const south = hall.wall([-945, -15563]),
    bays = Math.max(2, Math.floor(south.length / 5));
  for (let i = 0; i < bays; i++) dock(south, ((i + 0.5) * south.length) / bays);
  south.slab([0, south.length, 4.6, 4.8], 1.5, "#8f9698");
  familaRoof(works, hall, TOP);
  familaArcade(works);
  familaCube(works, hall);
  familaParking(works);
}

export const ASOLA_ITALMARK = {
  hall: "as-v6953",
  west: "as-v207",
  east: "as-v4522",
  north: "as-v5360",
};
const WHITE = "#f1efea",
  SEAM = "#3a3633",
  STONE = "#a9a8a1",
  COPPER = "#4d8c78",
  STEEL = "#46535e",
  DARK = "#262b2e";

type Block = Omit<Works, "fronts">;
/** White panels between dark joints, up to a stepped cornice with its cap. */
function panels(w: Face, top: number, plinth: number) {
  const L = w.length,
    n = Math.max(1, Math.round(L / 2.15));
  if (plinth) {
    w.slab([0, L, 0, plinth], 0.12, STONE);
    w.slab([0, L, plinth, plinth + 0.12], 0.2, SEAM);
  }
  for (const [k, y] of [0.12, 0.3, 0.5].map((out, i) => [
    out,
    top - 1.35 + i * 0.45,
  ]))
    w.slab([-k, L + k, y, y + 0.45], k, WHITE, "plain", -0.05);
  w.slab([-0.7, L + 0.7, top, top + 0.3], 0.7, COPPER, "plain", -0.3);
  for (let i = 0; i <= n; i++) {
    const t = Math.min(L - 0.05, Math.max(0.05, (i * L) / n));
    w.panel("detail", [t - 0.05, t + 0.05, plinth, top - 1.35], 0.02, SEAM);
    w.slab([t - 0.05, t + 0.05, top - 1.35, top], 0.53, SEAM);
  }
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * L) / n);
}
const square = (w: Face, t: number, y: number, size: number) => {
  w.slab(
    [t - size / 2 - 0.08, t + size / 2 + 0.08, y - 0.08, y + size + 0.08],
    0.07,
    STEEL,
  );
  w.panel("detail", [t - size / 2, t + size / 2, y, y + size], 0.09, "#59666a");
};
/** Two rows of small paired windows above a large one with its grille. */
function lights(w: Face, t: number) {
  for (const y of [6.3, 7.8])
    for (const k of [-0.46, 0.46]) square(w, t + k, y, 0.72);
  square(w, t, 3.1, 1.5);
  for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) {
    w.panel("detail", [t + k - 0.015, t + k + 0.015, 3.1, 4.6], 0.1, STEEL);
    w.panel("detail", [t - 0.75, t + 0.75, 3.835 + k, 3.865 + k], 0.1, STEEL);
  }
}
/** Tall dark bay with a round balcony of green copper over its glass door. */
function loggia(w: Face, t: number, foot: number) {
  for (const k of [-0.46, 0.46]) square(w, t + k, 7.8, 0.72);
  w.slab([t - 1.1, t + 1.1, foot, 7.2], 0.06, SEAM);
  w.panel("detail", [t - 0.95, t + 0.95, foot, 7.05], 0.08, DARK);
  w.panel("detail", [t - 0.8, t + 0.8, foot, foot + 2.5], 0.1, "#7f8c8b");
  for (const k of [-0.8, 0, 0.8])
    w.slab([t + k - 0.04, t + k + 0.04, foot, foot + 2.5], 0.14, STEEL);
  const m = onWall(w, t);
  m.bar([0, 4.75, 0], [0, 6.2, 0], 0.85, 0.85, COPPER, 14);
  m.bar([0, 4.74, 0], [0, 4.75, 0], 0.02, 0.85, "#3b6d5d", 14);
  m.bar([0, 6.2, 0], [0, 6.21, 0], 0.85, 0.02, "#3b6d5d", 14);
}

/** The whole block of the Italmark in Viale della Vittoria. */
export function asolaItalmark(works: Block) {
  const { data, at, nav, signs, paving } = works;
  const height = (id: string) =>
    Number(data.features.find((f) => f.id === id)!.tags.height);
  const { hall: H, west: W, east: E, north: N } = ASOLA_ITALMARK;
  const [hall, west, east, north] = [H, W, E, N].map(
    (id) => new Site(data, at, id),
  );
  // Order of the panels: windows, windows, blank, balcony, blank.
  const wing = (w: Face, id: string, plinth: number, shift: number) =>
    panels(w, height(id), plinth).forEach((t, i) => {
      const kind = (i + shift) % 5;
      if (kind < 2) lights(w, t);
      else if (kind === 3) loggia(w, t, plinth);
      if (plinth && kind < 2) {
        w.panel("detail", [t - 0.4, t + 0.4, 1.1, 1.8], 0.14, STEEL);
        w.panel("detail", [t - 0.33, t + 0.33, 1.17, 1.73], 0.15, "#6d777a");
      }
    });
  const left = west.wall([9403.9, 3477.5]),
    right = east.wall([9427.4, 3480.5]);
  wing(left, W, 0, 4);
  wing(right, E, 0, 4);
  wing(west.wall([9397.9, 3455.6]), W, 2.4, 0);
  // Along Via Tagliamento: a few low windows, steel doors and louvres.
  panels(east.wall([9442.4, 3429]), height(E), 0).forEach((t, i) => {
    const w = east.wall([9442.4, 3429]);
    if (i % 9 < 3) square(w, t, 2.6, 0.8);
    else if (i % 9 === 5) {
      w.slab([t - 0.75, t + 0.75, 0.05, 2.4], 0.06, "#a3a7a9");
      w.panel("detail", [t - 0.02, t + 0.02, 0.1, 2.35], 0.08, "#6c7275");
    } else if (i % 9 === 7)
      for (const y of [0.4, 2])
        for (let k = 0; k < 5; k++)
          w.slab(
            [t - 0.6, t + 0.6, y + k * 0.13, y + k * 0.13 + 0.07],
            0.06,
            "#7d8284",
          );
  });
  // Behind, the covered car park opens under the white panels.
  for (const w of north.walls()) {
    const L = w.length;
    if (L < 4 || nav.heightAt(w.point(L / 2, 0.6)) > 2) continue;
    panels(w, height(N), 0);
    if (L < 30) continue;
    w.slab([0, L, 2.5, 3], 0.35, STEEL);
    const n = Math.round(L / 6.4);
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((k) => (k * L) / n);
      w.panel("detail", [a + 0.3, b - 0.3, 0, 2.5], 0.05, "#2a2624");
      if (i % 3 === 2) continue;
      for (let t = a + 0.5; t < b - 0.4; t += 0.45)
        w.slab([t - 0.025, t + 0.025, 0.1, 2.4], 0.1, "#8d959a");
    }
  }
  for (const w of [north.wall([9430.6, 3373]), east.wall([9440, 3375])])
    if (nav.heightAt(w.point(w.length / 2, 0.6)) < 2) panels(w, height(E), 0);

  italmarkEntrance(works, hall);
  // Pillar with the names of the shops, on the lawn by the corner.
  const spot: Point = [9391, 3486];
  if (nav.isFree(spot, 1.2)) {
    const m = new Prop(at(spot), spot, -0.5);
    m.box(0, 0, 0, 3.6, 0.2, 1, "#bdbab2");
    m.box(0.5, 0.2, 0, 2.2, 5, 0.4, "#f4f3ef");
    m.box(-1.2, 0.2, 0, 1, 4.6, 0.4, "#e2e3e2");
    ["#27407a", "#2b2b2b", "#3c8fd0", "#8f9a9a", "#c23b35", "#3f6fa8"].forEach(
      (color, i) => m.box(-1.2, 4.05 - i * 0.68, 0, 0.8, 0.45, 0.44, color),
    );
    for (const k of [1, -1]) {
      const [a, b] = [m.spot(-0.55, k * 0.21), m.spot(1.55, k * 0.21)];
      const w = facing(a, b, m.spot(0.5, k * 5), at(spot));
      signs.add(
        "Italmark",
        w,
        w.length / 2,
        3.6,
        1.9,
        0,
        "#f4f3ef",
        0.02,
        0.8,
        RED,
      );
    }
    nav.addObstacle(m.spot(-0.9, 0), 0.7);
    nav.addObstacle(m.spot(0.7, 0), 0.9);
  }
  // Bays along the street to the west.
  for (let i = 0; i <= 19; i++) {
    const p: Point = [9395 - i * 0.24, 3421.5 + i * 2.49];
    paving.marks.ribbon([p, [p[0] + 4.8, p[1] + 0.46]], 0.12, "#f1efe8", false);
  }
  asolaRoof(hall, height(H));
}

/** Stone portal in a green copper recess, under the curved eave. */
function italmarkEntrance({ at, nav, paving }: Block, hall: Site) {
  const door = hall.wall([9416.1, 3475.6]),
    L = door.length,
    m = onWall(door, L / 2),
    TOP = 13;
  door.slab([0, L, 0, TOP], 0.04, COPPER);
  for (let t = 0.35; t < L; t += 0.42)
    door.panel("detail", [t, t + 0.04, 0, TOP], 0.06, "#3d7463");
  [
    [2.5, 7.9, 0.3, "#8f918e"],
    [2.15, 7.55, 0.22, "#a7a9a5"],
  ].forEach(([half, top, out, color]) =>
    door.slab([L / 2 - +half, L / 2 + +half, 0, +top], +out, String(color)),
  );
  door.panel("detail", [L / 2 - 1.8, L / 2 + 1.8, 0, 7.2], 0.32, DARK);
  for (let i = 0; i <= 4; i++)
    door.slab(
      [L / 2 - 1.8 + i * 0.9 - 0.04, L / 2 - 1.8 + i * 0.9 + 0.04, 2.9, 7.2],
      0.36,
      STEEL,
    );
  for (let y = 2.9; y < 7.3; y += 1.07)
    door.slab([L / 2 - 1.8, L / 2 + 1.8, y - 0.04, y + 0.04], 0.36, STEEL);
  door.panel("detail", [L / 2 - 1.7, L / 2 + 1.7, 0, 2.7], 0.34, "#7d8a8a");
  for (const k of [-1.7, -0.85, 0, 0.85, 1.7])
    door.slab([L / 2 + k - 0.05, L / 2 + k + 0.05, 0, 2.7], 0.38, STEEL);
  for (const p of [
    [9419, 3477.2],
    [9412.8, 3476.5],
  ] as Point[]) {
    const w = hall.wall(p);
    w.slab([0, w.length, 0, TOP], 0.03, WHITE);
    w.slab([w.length - 0.1, w.length, 0, TOP], 0.05, SEAM);
  }
  // Eave in the shape of a bow over both wings.
  const l = at(door.a, hall.floor),
    n = 14;
  const rim = (i: number, y: number, back = false): V3 => {
    const k = (i / n) * 2 - 1;
    return m.at([k * 13.2, y, back ? 0 : 1.6 + 4.2 * (1 - k * k)]);
  };
  for (let i = 0; i < n; i++) {
    const [lo, hi] = [TOP + 0.05, TOP + 0.75];
    sheet(
      l,
      [rim(i, lo), rim(i + 1, lo), rim(i + 1, lo, true), rim(i, lo, true)],
      "#e9e7e0",
    );
    sheet(l, [rim(i, lo), rim(i + 1, lo), rim(i + 1, hi), rim(i, hi)], COPPER);
    sheet(
      l,
      [
        rim(i, hi),
        rim(i + 1, hi),
        rim(i + 1, hi + 0.5, true),
        rim(i, hi + 0.5, true),
      ],
      "#5f9a86",
    );
  }
  // Paved terrace, its railings on both sides of the way in, and the banners.
  paving.asphalt.ribbon(
    [m.spot(-11, 7.4), m.spot(11, 7.4)],
    6.4,
    "#cfcabd",
    false,
  );
  paving.asphalt.ribbon(
    [m.spot(0, 0.2), m.spot(0, 4.4)],
    6.2,
    "#cfcabd",
    false,
  );
  for (const k of [-1, 1]) {
    const line = [
      m.spot(k * 3.4, 13),
      m.spot(k * 3.4, 10.4),
      m.spot(k * 10.5, 10.4),
    ];
    if (line.every((p) => nav.isFree(p, 0.3)))
      fence(at, nav, line, {
        height: 1,
        post: STEEL,
        bars: [STEEL],
        level: 5,
      });
  }
  ["#c8272f", "#27407a", "#eceae4", "#3c8fd0"].forEach((color, i) => {
    const [x, z] = [[-8.6, -3.9, 3.9, 8.6][i], 6.2];
    const p = m.spot(x, z);
    if (!nav.isFree(p, 0.3)) return;
    m.bar([x, 0, z], [x, 1.8, z], 0.2, 0.18, STEEL, 8);
    m.bar([x, 1.8, z], [x, 9.6, z], 0.08, 0.06, "#7d8890", 6);
    m.box(x + 0.5, 5, z, 0.85, 4.4, 0.03, color);
    nav.addObstacle(p, 0.25);
  });
}

/** Metal roof with its leaf of raised ridges, from the aerial photograph. */
function asolaRoof(hall: Site, top: number) {
  const m = new Prop(hall.layers(), [9419.1, 3438.3], -0.117);
  for (let i = 0; i < 22; i++) {
    const half = 3.8 + 6 * Math.max(0, Math.sin((Math.PI * i) / 21)) ** 0.85,
      z = -22.8 + i * 2.08;
    m.box(0, top, z, half * 2, 0.45, 2.08, "#6f665e");
    m.box(
      0,
      top + 0.45,
      z,
      half * 2,
      0.75,
      2.04,
      i % 2 ? "#8b8178" : "#81786f",
      0.8,
    );
  }
  const white = "#eef0ec",
    rust = "#5d4a44";
  for (const [x, z, w, d, tall, color] of [
    [-5.3, 26.4, 2.2, 4.2, 1, white],
    [8.6, 31, 2.2, 4, 1, white],
    [-3, 34, 2.4, 2.6, 0.9, white],
    [2.2, -26, 13.4, 0.9, 0.6, rust],
  ] as const)
    m.box(x, top, z, w, tall, d, color, 0.08);
}
