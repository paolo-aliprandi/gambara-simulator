import { addBars } from "./bars";
import { addPharmacyParking, PHARMACY_CARS, MANGERI_CARS } from "./parking";
import { addKiosks } from "./kiosks";
import { addMadonnina } from "./madonnina";
import { Wall, type Taken } from "./buildings";
import type { VehicleKind } from "./driving";
import type { Point } from "./geo";
import { gardenWall } from "./landmarks";
import type { MeshBuilder, V2, V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { FANTE_ISLAND } from "./remodel";
import { giveWay } from "./roundabouts";
import { addSchools } from "./schools";
import { glazing, level } from "./services";
import type { Signs } from "./shops";
import { addStops } from "./stops";
import {
  facing,
  fence,
  kerb,
  outward,
  sash,
  shrub,
  sign,
  trimmed,
  type At,
} from "./street";
import { elevation } from "./terrain";
import { DEPOT_BUSES } from "./depot";
import type { WorldData } from "./types";
import { addWorks } from "./works";
import { DEALER_CARS } from "./gottolengo";

type Paving = { asphalt: MeshBuilder; marks: MeshBuilder };

/** Walls that are drawn here, where houses must not put doors or windows. */
export const TOWN_DOORS: Taken[] = [
  { p: [2.5, 289.6], half: 2.6 },
  { p: [4.95, 293.5], half: 4.4 },
];
/** Vehicles usually found at these sites. */
export const PARKED: [VehicleKind, string, Point, number, boolean?][] = [
  ["berlina", "carabinieri", [-150.5, 219.9], Math.PI / 2],
  ["utilitaria", "#f2f2ee", [362.6, 47], Math.PI / 2],
  ["utilitaria", "#f2f2ee", [362.6, 43.4], Math.PI / 2],
  ["berlina", "#eceeec", [362.6, 39.8], Math.PI / 2],
  // In front of the chemist's, and in the little square beside it
  ...PHARMACY_CARS,
  ...MANGERI_CARS,
  // School bus
  ["furgone", "#e9b52a", [-262, 24], Math.PI / 2],
  ...DEPOT_BUSES,
  ...DEALER_CARS,
  // Asola: barracks, hospital, bus station
  ["berlina", "carabinieri", [9486.5, 3598.6], Math.PI / 2, true],
  ["berlina", "carabinieri", [-1464.3, -16411], 0.33, true],
  ["furgone", "#f4f3ee", [9235, 3496.4], 0.05, true],
  ["furgone", "#f4f3ee", [9247, 3494], 0.6, true],
  ["autobus", "#3f78b5", [9108.4, 3541.1], 1.19, true],
  ["autobus", "#e4e8e6", [9104, 3548.9], 1.19, true],
  ["autobus", "#3f78b5", [9107, 3533.4], 1.19, true],
];

const BRICKWORK = "#cf9c7c";
const WHITE = "#f3efe6",
  IRON = "#4b4f50",
  NET = "#4f8a58",
  GRASS = "#7f9a50",
  FLOWERS = ["#d8453a", "#f2c230", "#e58fb0", "#f4f0e6"];
/** Distance along the wall of the point nearest to p. */
const along = (w: Wall, p: Point) =>
  (p[0] - w.a[0]) * w.dir[0] + (p[1] - w.a[1]) * w.dir[1];
const mid = (a: Point, b: Point): Point => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];

/** Row of round arches on columns, open on both sides. */
export function arches(
  at: At,
  nav: Navigation,
  [a, b]: [Point, Point],
  outside: Point,
  o: {
    bays: number;
    half: number;
    spring: number;
    top: number;
    color: string;
    stone: string;
    columns: boolean;
    /** Exposed bricks rather than plaster. */
    brick?: boolean;
  },
) {
  const layers = at(mid(a, b));
  const w = facing(a, b, outside, layers);
  const bay = w.length / o.bays,
    thick = 0.4;
  const strip = (x0: number, x1: number, y0: number, y1: number) => {
    const mesh = layers[o.brick ? "brick" : "plain"];
    const uv = (...c: V2[]) =>
      o.brick
        ? (c.map(([t, y]) => [-t / 1.7, y / 1.7]) as [V2, V2, V2, V2])
        : undefined;
    const p = (t: number, out: number, y: number): V3 => w.at(t, out, y);
    mesh.quad(
      p(x1, 0.02, y1),
      p(x0, 0.02, y0),
      p(x0, 0.02, o.top),
      p(x1, 0.02, o.top),
      o.color,
      uv([x1, y1], [x0, y0], [x0, o.top], [x1, o.top]),
    );
    mesh.quad(
      p(x0, -thick, y0),
      p(x1, -thick, y1),
      p(x1, -thick, o.top),
      p(x0, -thick, o.top),
      o.color,
      uv([x0, y0], [x1, y1], [x1, o.top], [x0, o.top]),
    );
    mesh.quad(
      p(x1, 0.02, y1),
      p(x1, -thick, y1),
      p(x0, -thick, y0),
      p(x0, 0.02, y0),
      o.color,
      uv([x1, 0], [x1, thick], [x0, thick], [x0, 0]),
    );
  };
  for (let i = 0; i < o.bays; i++) {
    const c = (i + 0.5) * bay;
    const n = 12;
    for (let k = 0; k < n; k++) {
      const x = (j: number) => -Math.cos((j / n) * Math.PI) * o.half;
      const y = (j: number) => o.spring + Math.sin((j / n) * Math.PI) * o.half;
      strip(c + x(k), c + x(k + 1), y(k), y(k + 1));
      // Stone moulding round the arch.
      const s = 1.12;
      layers.detail.quad(
        w.at(c + x(k + 1), 0.06, y(k + 1)),
        w.at(c + x(k), 0.06, y(k)),
        w.at(c + x(k) * s, 0.06, o.spring + (y(k) - o.spring) * s),
        w.at(c + x(k + 1) * s, 0.06, o.spring + (y(k + 1) - o.spring) * s),
        o.stone,
      );
    }
    strip(i * bay, c - o.half, o.spring, o.spring);
    strip(c + o.half, (i + 1) * bay, o.spring, o.spring);
  }
  for (let i = 0; i <= o.bays; i++) {
    const end = i === 0 || i === o.bays;
    const width = bay / 2 - o.half;
    const t =
      i === 0 ? width / 2 : i === o.bays ? w.length - width / 2 : i * bay;
    const p = w.point(t, (0.02 - thick) / 2);
    const m = new Prop(at(p), p, outward(w));
    if (end || !o.columns)
      m.box(
        0,
        -0.1,
        0,
        end ? width : 2 * width,
        o.spring + 0.1,
        thick,
        end || o.brick ? o.color : o.stone,
        0,
        o.brick ? "brick" : "plain",
      );
    else {
      m.box(0, -0.1, 0, 0.56, 0.32, 0.5, o.stone);
      m.bar([0, 0.2, 0], [0, o.spring - 0.25, 0], 0.2, 0.17, o.stone, 12);
      m.box(0, o.spring - 0.25, 0, 0.6, 0.27, 0.5, o.stone);
    }
    nav.addObstacle(p, 0.2);
  }
}

/** Iron balcony on brackets. */
export function balcony(
  w: Wall,
  t: number,
  y: number,
  half: number,
  out: number,
  color: string,
  slab = WHITE,
) {
  w.slab([t - half, t + half, y - 0.16, y], out, slab, "plain");
  const [l, r] = [t - half + 0.04, t + half - 0.04];
  const o = out - 0.05;
  const bars = (a: V3, b: V3, n: number) => {
    w.rail(a, b, 0.95, n, color);
    w.rail(b, a, 0.95, n, color);
  };
  bars(w.at(l, o, y), w.at(r, o, y), half * 2);
  bars(w.at(l, 0, y), w.at(l, o, y), out);
  bars(w.at(r, 0, y), w.at(r, o, y), out);
  w.slab([l, r, y + 0.93, y + 0.99], o + 0.03, color, "detail", o - 0.03);
  for (const e of [t - half * 0.7, t + half * 0.7])
    w.slab([e - 0.1, e + 0.1, y - 0.45, y - 0.16], out * 0.6, slab, "detail");
}

/** Arched panel set in a wall: frame, then what fills it. */
export function arched(
  w: Wall,
  [t, y0, half, spring]: [number, number, number, number],
  frame: string,
  fill: string,
  out = 0.06,
  layer: "detail" | "brick" = "detail",
) {
  const shape = (r: number, color: string, o: number, foot: number) => {
    w.panel(layer, [t - r, t + r, foot, spring], o, color);
    const n = 10;
    for (let k = 0; k < n; k++) {
      const p = (j: number) =>
        w.at(
          t - Math.cos((j / n) * Math.PI) * r,
          o,
          spring + Math.sin((j / n) * Math.PI) * r,
        );
      const uv = (j: number): V2 => [
        (Math.cos((j / n) * Math.PI) * r - t) / 1.7,
        (spring + Math.sin((j / n) * Math.PI) * r) / 1.7,
      ];
      w.layers[layer].tri(
        w.at(t, o, spring),
        p(k),
        p(k + 1),
        color,
        layer === "brick"
          ? [[-t / 1.7, spring / 1.7], uv(k), uv(k + 1)]
          : undefined,
      );
    }
  };
  shape(half + 0.16, frame, out, y0);
  shape(half, fill, out + 0.03, y0 + 0.05);
}

export function flags(m: Prop, x: number, y: number, z: number) {
  ["#2f8a4d", "#f4f3ee", "#c43a35"].forEach((color, i) =>
    m.box(x + i * 0.22, y, z, 0.22, 0.42, 0.03, color),
  );
}

function piazzaXXV(data: WorldData, at: At, nav: Navigation, paving: Paving) {
  for (const id of ["w34", "d527"]) {
    const ring = data.features.find((f) => f.id === id)?.polygons?.[0][0];
    if (ring)
      kerb(at, ring, {
        width: 0.2,
        height: 0.13,
        color: "#cfccc3",
        fill: id === "w34" ? GRASS : "#b9b2a6",
      });
  }
  for (const [x, z] of [
    [131.5, -91.5],
    [125, -96.2],
    [119, -100.5],
    [113, -105],
    [107, -109.5],
    [101, -113.9],
  ] as Point[])
    shrub(at, [x, z], 0.42, FLOWERS);

  sign(at, nav, [134.2, -90.6], Math.atan2(0.8, -0.6), "right");
  sign(at, nav, [129.2, -93.2], Math.atan2(-0.6, 0.8) + Math.PI, "disabled");
  sign(at, nav, [106.2, -110], Math.atan2(-0.6, 0.8), "parking");
  // Bays along the green.
  const line = (a: Point, b: Point) => {
    const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6);
    const d: Point = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
    const l = Math.hypot(...d);
    for (let k = 0; k <= n; k++) {
      const q: Point = [a[0] + d[0] * k, a[1] + d[1] * k];
      paving.marks.ribbon(
        [q, [q[0] + (d[1] / l) * 4.6, q[1] - (d[0] / l) * 4.6]],
        0.12,
        "#efede5",
        false,
      );
    }
  };
  line([113.6, -106], [129.8, -93.8]);
}

function restHome(at: At, nav: Navigation, signs: Signs) {
  const lift = level([
    [218.5, 150.6],
    [198.8, 148],
  ]);
  const layers = at([215, 150], lift);
  const south: Point = [212, 165];
  const wing = facing([218.5, 150.6], [211, 150.8], south, layers);
  const L = wing.length;
  const door = L - 2.5;

  // White ground floor in courses, then the cornice.
  wing.slab([0, L, 0, 0.95], 0.1, "#cfcac0");
  wing.slab([0, L, 0.95, 4.55], 0.05, WHITE);
  for (let y = 1.4; y < 4.5; y += 0.45)
    wing.panel("detail", [0, L, y, y + 0.04], 0.06, "#cdc7bb");
  wing.slab([-0.1, L + 0.1, 4.5, 4.78], 0.18, WHITE);
  for (const t of [0.3, L - 0.3])
    for (let k = 0; k < 9; k++)
      wing.slab(
        [
          t - (k % 2 ? 0.2 : 0.3),
          t + (k % 2 ? 0.2 : 0.3),
          4.85 + k * 0.72,
          5.5 + k * 0.72,
        ],
        0.08,
        WHITE,
      );
  wing.slab([-0.1, L + 0.1, 11.35, 11.7], 0.24, WHITE);
  arched(wing, [door, 1, 0.75, 3.05], "#ffffff", "#6f4a33", 0.08);
  wing.panel("detail", [door - 0.62, door + 0.62, 3.1, 3.16], 0.13, WHITE);
  wing.panel("detail", [door - 0.03, door + 0.03, 1.05, 3.1], 0.13, "#4d3223");
  for (const t of [1.3, 2.7])
    arched(wing, [t, 1.7, 0.5, 3.2], "#ffffff", "#dcc9bd", 0.08);
  for (const t of [1.3, 2.7]) {
    wing.panel("detail", [t - 0.4, t + 0.4, 0.3, 0.72], 0.12, "#3c4142");
    for (let k = -0.3; k < 0.4; k += 0.15)
      wing.panel(
        "detail",
        [t + k - 0.015, t + k + 0.015, 0.3, 0.72],
        0.13,
        WHITE,
      );
  }
  for (const t of [2, door])
    for (const y of [5.3, 8.6])
      sash(wing, [t, y, 1.1, y < 6 && t === door ? 2.1 : 1.9], {
        frame: WHITE,
        roller: t === 2 ? 0.4 : 0,
      });
  balcony(wing, door, 5, 1.35, 1, IRON);

  // Landing, with steps on both sides.
  const p = wing.point(door, 0.75);
  const m = new Prop(at(p, lift), p, outward(wing));
  m.box(0, -0.1, 0, 2.2, 1.1, 1.5, "#d6d1c6");
  for (const s of [-1, 1])
    for (let k = 0; k < 5; k++)
      m.box(
        s * (1.1 + 0.15 + k * 0.3),
        -0.1,
        0,
        0.3,
        0.92 - k * 0.18,
        1.5,
        "#dcd8ce",
      );
  const rail = new Prop(at(p, lift), p, outward(wing), "detail");
  rail.bar([-1.1, 1.95, 0.7], [1.1, 1.95, 0.7], 0.035, 0.035, "#ffffff", 6);
  for (const x of [-1.1, -0.55, 0, 0.55, 1.1])
    rail.bar([x, 0.98, 0.7], [x, 1.95, 0.7], 0.025, 0.025, "#ffffff", 6);
  for (const s of [-1, 1]) {
    rail.bar([s * 1.1, 1.95, 0.7], [s * 2.6, 1, 0.7], 0.035, 0.035, "#fff", 6);
    rail.bar([s * 2.6, 0, 0.7], [s * 2.6, 1, 0.7], 0.03, 0.03, "#fff", 6);
  }
  nav.addWall(m.spot(-2.6, 0.7), m.spot(2.6, 0.7));

  const west = facing([210.9, 147.6], [198.8, 148], south, layers);
  const W = west.length;
  west.slab([0, W, 0, 0.8], 0.1, "#cfcac0");
  west.slab([0, W, 0.8, 4.55], 0.05, WHITE);
  for (let y = 1.25; y < 4.5; y += 0.45)
    west.panel("detail", [0, W, y, y + 0.04], 0.06, "#cdc7bb");
  west.slab([0, W + 0.1, 4.5, 4.78], 0.18, WHITE);
  west.slab([0, W + 0.1, 11.35, 11.7], 0.24, WHITE);
  for (let i = 0; i < 4; i++) {
    const t = 1.6 + i * ((W - 3.2) / 3);
    for (const s of [-0.48, 0.48])
      arched(west, [t + s, 1.5, 0.36, 3.1], "#ffffff", "#4d6672", 0.08);
    for (const y of [5.4, 8.6])
      sash(west, [t, y, 1.1, 1.9], {
        frame: WHITE,
        roller: [0, 0.5, 0.2, 0][(i + (y > 6 ? 1 : 0)) % 4],
      });
  }
  signs.add(
    "R.S.A. DANTE CUSI",
    west,
    W / 2,
    4,
    6,
    lift,
    WHITE,
    0.1,
    0.42,
    "#4a4640",
  );
  fence(
    at,
    nav,
    [
      [210.6, 149.9],
      [198.6, 150.3],
    ],
    {
      height: 1.05,
      post: IRON,
      bars: [IRON],
      base: { height: 0.35, color: "#ead9a4", cap: "#d8d2c4" },
    },
  );
}

function asilo(at: At, nav: Navigation, signs: Signs) {
  const colors = ["#cf4038", "#3f9a56", "#f0c02e", "#a58ac4", "#e7873a"];
  const o = {
    height: 1.15,
    post: "#2f6db3",
    bars: colors,
    pitch: 1.9,
    base: { height: 0.65, color: "#b5b2aa", cap: "#c6c3bb" },
  };
  fence(
    at,
    nav,
    [
      [221.3, 150.6],
      [240, 150.4],
    ],
    o,
  );
  fence(
    at,
    nav,
    [
      [244, 150.3],
      [265.8, 150.6],
    ],
    o,
  );
  const gate: Point = [242, 150.35];
  const m = new Prop(at(gate), gate, 0);
  for (const x of [-2, 2]) {
    m.box(x, -0.1, 0, 0.5, 2.3, 0.5, "#c9b89a");
    m.box(x, 2.2, 0, 0.62, 0.14, 0.62, "#ded6c6");
  }
  const bars = new Prop(at(gate), gate, 0, "detail");
  for (let k = 0; k < 22; k++)
    bars.box(-1.68 + k * 0.16, 0.12, 0, 0.06, 1.6, 0.05, colors[k % 5]);
  for (const y of [0.25, 1.55]) bars.box(0, y, 0, 3.5, 0.08, 0.07, "#2f6db3");
  flags(bars, -2.2, 2.75, 0.1);
  bars.bar([-2.32, 2.3, 0.1], [-2.32, 3.25, 0.1], 0.025, 0.025, "#e8e8e4", 6);
  nav.addWall(m.spot(-2, 0), m.spot(2, 0));
  const board = facing([245.2, 150.35], [251.2, 150.42], [248, 160], at(gate));
  board.slab(
    [0.3, board.length - 0.3, 1.05, 1.75],
    0.12,
    "#f3f1ea",
    "plain",
    0.06,
  );
  signs.add(
    "ASILO MARGHERITA",
    board,
    board.length / 2,
    1.15,
    5,
    elevation(gate),
    "#f3f1ea",
    0.14,
    0.5,
    "#2f6db3",
  );

  // Things to play with, in the garden behind.
  const slide: Point = [231, 144.2];
  if (nav.isFree(slide, 1.4)) {
    const s = new Prop(at(slide), slide, 0.2, "detail");
    for (const x of [-0.45, 0.45])
      for (const z of [-0.4, 0.4]) s.box(x, 0, z, 0.09, 2.3, 0.09, "#2f6db3");
    s.box(0, 1.2, 0, 1, 0.1, 0.9, "#f0c02e");
    s.box(0, 2.3, 0, 1.2, 0.1, 1.1, "#cf4038", 0.1);
    s.slab(
      [
        [0.5, 1.2],
        [2.6, 0.1],
        [2.7, 0.22],
        [0.5, 1.36],
      ],
      -0.32,
      0.32,
      "#3f9a56",
    );
    nav.addObstacle(slide, 0.8);
  }
  for (const [x, z, color] of [
    [252, 144.5, "#cf4038"],
    [254.2, 144.8, "#2f6db3"],
  ] as [number, number, string][]) {
    if (!nav.isFree([x, z], 0.6)) continue;
    const r = new Prop(at([x, z]), [x, z], 0.4, "detail");
    r.bar([0, 0, 0], [0, 0.4, 0], 0.09, 0.09, "#6a6e70", 8);
    r.ball(0, 0.62, 0, 0.3, color);
    r.box(0, 0.7, 0.32, 0.26, 0.3, 0.26, color);
  }
}

function lorenzetti(at: At, nav: Navigation, signs: Signs) {
  const CREAM = "#eee4cf",
    STONE = "#d8cfba",
    YELLOW = "#ecd9a4";
  const lift = level([
    [359, 15.7],
    [387.3, 16],
  ]);
  arches(
    at,
    nav,
    [
      [364.2, 28.2],
      [378.3, 28.7],
    ],
    [371, 40],
    {
      bays: 4,
      half: 1.38,
      spring: 2.15,
      top: 3.7,
      color: CREAM,
      stone: STONE,
      columns: true,
    },
  );
  arches(
    at,
    nav,
    [
      [364.2, 28.2],
      [364.3, 24.2],
    ],
    [350, 26],
    {
      bays: 1,
      half: 1.45,
      spring: 2.1,
      top: 3.7,
      color: CREAM,
      stone: STONE,
      columns: false,
    },
  );
  for (const [ends, outside] of [
    [
      [
        [384.1, 51.6],
        [383.8, 54.6],
      ],
      [395, 53],
    ],
    [
      [
        [376.1, 50.3],
        [375.8, 53.3],
      ],
      [365, 52],
    ],
  ] as [[Point, Point], Point][]) {
    arches(at, nav, ends, outside, {
      bays: 1,
      half: 1.25,
      spring: 2.25,
      top: 3.7,
      color: YELLOW,
      stone: STONE,
      columns: false,
    });
    // Iron gates, left open against the passage.
    const w = facing(...ends, outside, at(ends[0]));
    for (const t of [0.3, w.length - 0.3]) {
      const [a, b] = [w.at(t, -0.45, 0.08), w.at(t, -1.65, 0.08)];
      w.rail(a, b, 2.1, 1.2, "#7a4334");
      w.rail(b, a, 2.1, 1.2, "#7a4334");
    }
  }

  // Towards the town hall: bricks, with an open portico and then blind arches.
  const south: Point = [370, 75];
  for (const [ends, outside] of [
    [
      [
        [362.4, 57.6],
        [373.6, 58],
      ],
      south,
    ],
    [
      [
        [362.5, 54.3],
        [373.8, 54.7],
      ],
      [368, 45],
    ],
  ] as [[Point, Point], Point][])
    arches(at, nav, ends, outside, {
      bays: 3,
      half: 1.55,
      spring: 2.35,
      top: 4.35,
      color: BRICKWORK,
      stone: "#a8644a",
      columns: false,
      brick: true,
    });
  const blind = facing([373.6, 58], [383.2, 59.7], south, at([378, 59]));
  const bays = 3;
  blind.slab([0, blind.length, -0.2, 5], 0.3, BRICKWORK, "brick");
  blind.slab([0, blind.length, 0, 0.35], 0.36, "#b9b4a8");
  blind.slab([0, blind.length, 4.75, 5], 0.42, "#b57a5e", "brick");
  for (let i = 0; i < bays; i++)
    arched(
      blind,
      [((i + 0.5) * blind.length) / bays, 0.35, 1.25, 2.6],
      "#b57a5e",
      "#c08e70",
      0.34,
      "brick",
    );
  // Its tiles, leaning on the taller block behind.
  const [low, high]: [number, number] = [5, 5.35];
  const n = blind.length;
  blind.layers.roof.quad(
    blind.at(n, 0.75, low),
    blind.at(0, 0.75, low),
    blind.at(0, 0, high),
    blind.at(n, 0, high),
    "#b56a49",
    [
      [n / 2.2, 0],
      [0, 0],
      [0, 0.4],
      [n / 2.2, 0.4],
    ],
  );
  blind.slab([0, n, low - 0.1, low], 0.75, "#5b4a3f");

  // North front, on the square.
  const front = facing(
    [359, 15.7],
    [387.3, 16],
    [372, 0],
    at([372, 15.8], lift),
  );
  const L = front.length;
  front.slab([0, L, 0, 0.6], 0.08, "#c9c0ae");
  for (const y of [3.85, 7.35]) front.slab([0, L, y, y + 0.16], 0.09, STONE);
  const gate = 17.6;
  const bay = L / 9;
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) * bay;
    const portal = Math.abs(t - gate) < bay / 2;
    if (!portal)
      sash(front, [t, 1.35, 1.05, 1.75], { frame: STONE, grille: true });
    sash(front, [t, 4.55, 1.1, 2], {
      frame: STONE,
      roller: portal ? 0 : [0, 0.3, 0, 0.6][i % 4],
    });
    sash(front, [t, 8.1, 1.05, 1.5], {
      frame: STONE,
      roller: [0.4, 0, 0, 0.2][i % 4],
    });
    if (portal) {
      arched(front, [t, 0.4, 1.05, 2.3], STONE, "#6a4a35", 0.12);
      front.panel("detail", [t - 0.03, t + 0.03, 0.45, 3.2], 0.17, "#402b1e");
      balcony(front, t, 4.25, 1.6, 1, IRON, STONE);
      const p = front.point(t, 0);
      const steps = new Prop(at(p, lift), p, outward(front));
      steps.box(0, -0.1, 0.3, 2.9, 0.3, 0.6, STONE);
      steps.box(0, -0.1, 0.15, 2.5, 0.5, 0.3, STONE);
    }
  }

  // Health district, along the street: a grid of flat pilasters.
  for (const [a, b, height] of [[[386.3, 29.3], [384.1, 51.6], 9.1]] as [
    Point,
    Point,
    number,
  ][]) {
    const lift = level([a, b]);
    const w = facing(a, b, [400, 45], at(mid(a, b), lift));
    const n = Math.round(w.length / 2.5);
    const step = w.length / n;
    const GREY = "#c9c5bb";
    w.slab([0, w.length, 0, 0.7], 0.08, "#b9b4a8");
    for (const y of [4.1, height - 0.45])
      w.slab([0, w.length, y, y + 0.35], 0.12, GREY);
    for (let i = 0; i <= n; i++) {
      const t = Math.min(w.length - 0.2, Math.max(0.2, i * step));
      w.slab([t - 0.2, t + 0.2, 0, height - 0.45], 0.14, GREY);
    }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * step;
      sash(w, [t, 1.3, 1.2, 1.9], {
        frame: "#c98f45",
        border: 0.09,
        roller: [1, 0.6, 1, 0.3][i % 4],
      });
      sash(w, [t, 5.2, 1.2, 2.1], {
        frame: "#c98f45",
        border: 0.09,
        roller: [0.5, 1, 0.2, 1][i % 4],
      });
    }
    // Beside the passage, which is at the south end.
    const t = along(w, [384.4, 48.6]);
    w.slab([t - 1.15, t + 1.15, 3.32, 3.98], 0.18, "#ffffff");
    signs.add(
      "ASST GARDA",
      w,
      t,
      3.4,
      2.1,
      lift,
      "#ffffff",
      0.2,
      0.48,
      "#1d7a5f",
    );
  }
}

/** Oratorio Femminile and Asilo San Giuseppe, Piazza IV Novembre. */
function oratorio(at: At, nav: Navigation, signs: Signs) {
  const YELLOW = "#ecd592",
    TRIM = "#ece8dc",
    GREEN = "#2f5b48";
  const [a, b]: [Point, Point] = [
    [549.4, 39.2],
    [549.7, 48.2],
  ];
  const lift = level([a, b]);
  const TOP = 7.9;
  const front = facing(a, b, [530, 44], at(mid(a, b), lift));
  const back = facing(a, b, [570, 44], front.layers);
  const L = front.length;
  for (const w of [front, back]) {
    w.panel("plaster", [0, L, -0.3, TOP], 0.2, YELLOW);
    w.slab([0, L, TOP - 0.3, TOP], 0.34, TRIM, "detail", -0.2);
  }
  front.slab([0, L, -0.1, 0.5], 0.28, "#c9c0ae");
  const m = new Prop(front.layers, mid(a, b), outward(front));
  // Swallow-tailed battlements.
  const count = 8;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count - 0.5) * (L - 0.3);
    m.box(x, TOP, 0, 0.66, 0.5, 0.4, YELLOW);
    for (const s of [-1, 1])
      m.slab(
        s < 0
          ? [
              [x - 0.33, TOP + 0.5],
              [x, TOP + 0.5],
              [x - 0.33, TOP + 1],
            ]
          : [
              [x, TOP + 0.5],
              [x + 0.33, TOP + 0.5],
              [x + 0.33, TOP + 1],
            ],
        -0.2,
        0.2,
        YELLOW,
      );
  }
  // Classical portal round the green gate.
  const t = L / 2;
  for (const s of [-1, 1]) {
    const c = t + s * 1.95;
    front.slab([c - 0.3, c + 0.3, 0, 4.1], 0.42, TRIM);
    front.slab([c - 0.38, c + 0.38, 0, 0.55], 0.48, TRIM);
    front.slab([c - 0.38, c + 0.38, 3.9, 4.15], 0.48, TRIM);
  }
  front.slab([t - 2.35, t + 2.35, 4.15, 4.8], 0.42, TRIM);
  front.slab([t - 2.6, t + 2.6, 4.8, 5], 0.62, TRIM);
  arched(front, [t, 0, 1.45, 2.3], TRIM, GREEN, 0.26);
  for (let y = 0.25; y < 2.3; y += 0.25)
    front.panel("detail", [t - 1.43, t + 1.43, y, y + 0.04], 0.3, "#234636");
  signs.add(
    "ORATORIO FEMMINILE",
    front,
    t,
    4.24,
    4.4,
    lift,
    TRIM,
    0.44,
    0.46,
    "#a8322c",
  );
  nav.addWall(a, b);

  // The hall: flat pilasters, and a pair of arched windows.
  for (const [p, q, outside] of [
    [
      [549.6, 48.2],
      [551.4, 70.6],
      [530, 60],
    ],
    [
      [558.2, 47.5],
      [559.7, 69],
      [580, 60],
    ],
  ] as [Point, Point, Point][]) {
    const w = facing(p, q, outside, at(mid(p, q), level([p, q])));
    const bays = 7,
      step = w.length / bays;
    const west = outside[0] < p[0];
    w.slab([0, w.length, 7.75, 8.1], 0.16, TRIM);
    for (let i = 0; i <= bays; i++) {
      const c = Math.min(w.length - 0.2, Math.max(0.2, i * step));
      w.slab([c - 0.2, c + 0.2, 0, 7.75], 0.1, TRIM);
    }
    // Bays counted from the gate.
    const bay = (k: number) => {
      const c = (k + 0.5) * step;
      return Math.hypot(w.a[0] - p[0], w.a[1] - p[1]) < 1 ? c : w.length - c;
    };
    for (const k of west ? [1, 2] : [1, 3, 5])
      arched(w, [bay(k), 3.1, 0.5, 4.7], TRIM, "#8d9a9a");
    if (west) {
      const c = bay(0);
      w.slab([c - 0.6, c + 0.6, 0.9, 2.3], 0.08, TRIM);
      w.panel("detail", [c - 0.45, c + 0.45, 1.05, 2.15], 0.1, GREEN);
      w.slab([c - 0.75, c + 0.75, 2.3, 2.45], 0.2, TRIM);
    }
  }
  // Railing with a green gate, and the bushes behind it.
  fence(
    at,
    nav,
    [
      [549.3, 46.4],
      [545.4, 46.7],
      [546.4, 58.6],
    ],
    { height: 1.9, post: GREEN, bars: [GREEN, IRON, IRON, IRON], pitch: 1.9 },
  );
  for (const p of [
    [547.4, 53],
    [547.6, 54.8],
    [547.7, 56.6],
  ] as Point[])
    shrub(at, p, 0.95);
}

function barby(at: At, nav: Navigation, signs: Signs) {
  const west: Point[] = [
      [-3.5, 272.8],
      [1.6, 272.3],
      [5, 273.3],
      [7.5, 274.9],
      [9.5, 277.1],
      [12.6, 283.1],
    ],
    east: Point[] = [
      [13.8, 285.4],
      [17.2, 292],
      [21.2, 298.9],
      [16.2, 301.2],
    ];
  for (const line of [west, east]) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      gardenWall(at(a, elevation), a, b, 0.32, "#cfccc3", "plaster", "#dedbd2");
      // The hedge stands just behind, towards the house.
      const w = facing(a, b, [5, 288], at(a));
      trimmed(at, nav, w.point(0, 0.5), w.point(w.length, 0.5), 0.72);
      nav.addWall(a, b);
    }
  }
  for (const p of [west[5], east[0]]) {
    const m = new Prop(at(p), p, 1.1);
    m.box(0, -0.1, 0, 0.4, 0.95, 0.4, "#cfccc3");
    m.box(0, 0.85, 0, 0.5, 0.1, 0.5, "#dedbd2");
  }

  const lift = level([
    [4.6, 289.4],
    [5.3, 297.6],
  ]);
  const layers = at([5, 293], lift);
  const side = facing([4.6, 289.4], [5.3, 297.6], [20, 293], layers);
  const head = facing([0, 289.9], [4.6, 289.4], [2, 275], layers);
  const GREEN = "#3f7f62";
  glazing(side, [0.3, side.length - 0.3, 0.25, 2.75], {
    frame: GREEN,
    bay: 1.9,
    door: 1,
  });
  glazing(head, [0.3, head.length - 0.3, 0.25, 2.75], {
    frame: GREEN,
    bay: 1.4,
  });
  signs.add(
    "ELITE BY BARBY",
    side,
    side.length / 2,
    2.85,
    6,
    lift,
    GREEN,
    0.16,
    0.6,
  );
}

function carabinieri(at: At, nav: Navigation, signs: Signs, paving: Paving) {
  const lift = level([
    [-149.8, 234.8],
    [-134.8, 233.4],
  ]);
  const layers = at([-142, 233.5], lift);
  const north: Point = [-142, 215];
  const BLUE = "#7fa3b8";
  for (const [a, b] of [
    [
      [-143.4, 234.2],
      [-149.8, 234.8],
    ],
    [
      [-139.2, 232.9],
      [-142.9, 233.2],
    ],
    [
      [-138.5, 233.7],
      [-134.8, 233.4],
    ],
  ] as [Point, Point][]) {
    const w = facing(a, b, north, layers);
    const L = w.length;
    w.slab([0, L, 0, 0.6], 0.06, "#c5bba4");
    const entrance = Math.abs(a[0] + 139.2) < 0.1;
    const n = Math.max(1, Math.round(L / 2.6));
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * L) / n;
      if (entrance && i === n - 1) {
        w.slab([t - 0.75, t + 0.75, 0, 2.6], 0.09, WHITE);
        w.panel("detail", [t - 0.6, t + 0.6, 0.05, 2.45], 0.11, "#5b7480");
        w.panel("detail", [t - 0.03, t + 0.03, 0.05, 2.45], 0.12, WHITE);
      } else
        sash(w, [t, 1.1, 1.15, 1.4], {
          frame: WHITE,
          border: 0.1,
          grille: true,
        });
      // French door onto the balcony.
      w.slab([t - 0.7, t + 0.7, 3.3, 5.7], 0.07, WHITE);
      w.panel("detail", [t - 0.58, t + 0.58, 3.35, 5.6], 0.09, "#4d6672");
      w.panel("detail", [t - 0.58, t + 0.58, 4.9, 5.6], 0.1, "#eceae4");
      w.panel("detail", [t - 0.03, t + 0.03, 3.35, 4.9], 0.1, WHITE);
    }
    balcony(w, L / 2, 3.3, L / 2, 1.15, BLUE, "#e9e3d2");
  }

  const base = { height: 0.6, color: "#e4dfd0", cap: "#cbc6b9" };
  const o = { height: 1.35, post: "#dfe2e1", bars: ["#dfe2e1"], base };
  for (const line of [
    [
      [-130.2, 223.3],
      [-133.8, 223.3],
    ],
    [
      [-146.8, 222.8],
      [-153.6, 222.6],
    ],
  ] as Point[][])
    fence(at, nav, line, o);
  trimmed(at, nav, [-147.2, 223.7], [-152.6, 223.5], 1.7);
  trimmed(at, nav, [-130.4, 224.2], [-133.4, 224.2], 1.7);

  // Way in on foot, under its little roof.
  const door: Point = [-135, 223.3];
  const m = new Prop(at(door), door, Math.PI);
  for (const x of [-1.1, 1.1]) m.box(x, -0.1, 0, 0.32, 2.55, 0.45, "#c9c5ba");
  m.box(0, 2.45, 0, 3, 0.16, 1.3, "#8f6a57");
  const bars = new Prop(at(door), door, Math.PI, "detail");
  const gate = (x: number, width: number, height: number) => {
    const n = Math.round(width / 0.14);
    for (let k = 0; k <= n; k++)
      bars.box(
        x - width / 2 + (k * width) / n,
        0.1,
        0,
        0.035,
        height,
        0.035,
        "#dfe2e1",
      );
    for (const y of [0.12, height])
      bars.box(x, y, 0, width, 0.08, 0.06, "#dfe2e1");
  };
  gate(0, 1.85, 1.9);
  // Sliding gate for vehicles, and a second one beside it.
  gate(5.3, 7.9, 1.75);
  gate(10.6, 2.4, 1.75);
  for (const x of [1.3, 9.3, 11.85])
    bars.box(x, -0.1, 0, 0.22, 2.15, 0.22, "#c9c5ba");
  for (const x of [3.4, 7.2]) {
    bars.box(x, 0.95, 0.05, 0.5, 0.36, 0.03, "#e8862c");
    bars.box(x, 1.08, 0.07, 0.34, 0.06, 0.02, "#2c2c2b");
  }
  nav.addWall([-133.8, 223.3], [-146.8, 222.8]);

  // Lit sign, on its pole.
  const post: Point = [-147.3, 221.95];
  const heading = Math.PI;
  const box = new Prop(at(post), post, heading);
  box.bar([0, 0, 0], [0, 2.7, 0], 0.06, 0.06, "#9a9d9e", 8);
  box.box(0, 2.7, 0, 2.7, 0.7, 0.24, "#1d3f7a");
  for (const s of [-1, 1]) {
    const [a, b] = [box.spot(-1.35, s * 0.12), box.spot(1.35, s * 0.12)];
    const w = facing(a, b, box.spot(0, s * 5), at(post));
    signs.add(
      "CARABINIERI",
      w,
      w.length / 2,
      2.78,
      2.5,
      elevation(post),
      "#1d3f7a",
      0.02,
      0.54,
      "#ffffff",
    );
  }
  nav.addObstacle(post, 0.1);
  const pole: Point = [-138, 226.5];
  if (nav.isFree(pole, 0.3)) {
    new Prop(at(pole), pole, Math.PI).flag(0, 0, 7);
    nav.addObstacle(pole, 0.1);
  }
  // Bay kept clear for them.
  const YELLOW = "#e8bf2f";
  const bay: Point[] = [
    [-153.4, 218.7],
    [-147.6, 218.7],
    [-147.6, 221.2],
    [-153.4, 221.2],
    [-153.4, 218.7],
  ];
  for (let i = 1; i < bay.length; i++)
    paving.marks.ribbon([bay[i - 1], bay[i]], 0.12, YELLOW, false);
}

function fanteCrossing(data: WorldData, at: At, nav: Navigation) {
  kerb(at, FANTE_ISLAND, { width: 0.45, height: 0.13, color: "#efece4" });
  const others =
    data.features.find((f) => f.id === "d45")?.polygons?.[0].slice(1) ?? [];
  for (const ring of others) {
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
    if (x0 < 60 || x1 > 140 || z0 < 350 || z1 > 430) continue;
    const small = Math.max(x1 - x0, z1 - z0) < 5;
    kerb(at, ring, {
      width: small ? 0.25 : 0.4,
      height: 0.13,
      color: "#e3e0d7",
      fill: small ? "#b8604a" : GRASS,
    });
    if (small) {
      const c: Point = [(x0 + x1) / 2, (z0 + z1) / 2];
      sign(at, nav, c, -Math.PI / 2, "right");
      continue;
    }
    // Flower beds, well inside the kerb.
    let count = 0;
    for (let x = x0; x < x1; x += 2.6)
      for (let z = z0; z < z1; z += 2.6) {
        const p: Point = [x, z];
        if (!inside(ring, p, 0.9) || count++ % 2) continue;
        shrub(at, p, 0.45, count % 4 ? FLOWERS : undefined);
      }
    // What drivers see on reaching either end.
    if (x1 - x0 > 20) {
      const [first, last] = [
        ring.reduce((a, b) => (b[0] < a[0] ? b : a)),
        ring.reduce((a, b) => (b[0] > a[0] ? b : a)),
      ];
      const h = Math.atan2(first[0] - last[0], first[1] - last[1]);
      const inwards = (p: Point, q: Point, d: number): Point => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return [p[0] + ((q[0] - p[0]) / l) * d, p[1] + ((q[1] - p[1]) / l) * d];
      };
      sign(at, nav, inwards(first, last, 1.2), h, "right");
      sign(at, nav, inwards(first, last, 2.6), h + 0.5, "closed");
      sign(at, nav, inwards(last, first, 1.2), h + Math.PI, "right");
      sign(at, nav, inwards(last, first, 2.6), h + Math.PI + 0.5, "closed");
    }
  }
  // Stone bowls of flowers on the brick paving.
  for (const p of [
    [82.4, 362.8],
    [98.4, 376.8],
    [103.8, 379.4],
    [110.6, 381],
  ] as Point[]) {
    const m = new Prop(at(p), p, 0, "detail");
    m.bar([0, 0, 0], [0, 0.42, 0], 0.32, 0.55, "#d2ccbf", 12);
    m.ball(0, 0.55, 0, 0.42, "#5f8443");
    FLOWERS.forEach((color, i) =>
      m.box(
        Math.sin(i * 1.6) * 0.26,
        0.82,
        Math.cos(i * 1.6) * 0.26,
        0.14,
        0.13,
        0.14,
        color,
      ),
    );
    nav.addObstacle(p, 0.45);
  }
  sign(at, nav, [79.6, 363.2], -Math.PI / 2, "right");
  const lamp: Point = [94.6, 374.6];
  const m = new Prop(at(lamp), lamp, 0, "detail");
  m.bar([0, 0, 0], [0, 7.5, 0], 0.09, 0.06, "#6f7678", 8);
  for (const s of [-1, 1]) {
    m.bar([0, 7.4, 0], [s * 1.3, 7.7, 0], 0.04, 0.04, "#6f7678", 6);
    m.box(s * 1.5, 7.62, 0, 0.7, 0.1, 0.28, "#dfe2df");
  }
  nav.addObstacle(lamp, 0.12);

  // Those who come up from the side street give way.
  const yields: [Point, number][] = [
    [[119.6, 385.6], Math.PI / 2],
    [[76.5, 392], Math.PI],
  ];
  for (const [p, heading] of yields) {
    if (nav.roadClearance(p) < 0.3 || !nav.isFree(p, 0.2)) continue;
    giveWay(new Prop(at(p), p, heading, "detail"));
    nav.addObstacle(p, 0.08);
  }
}
/** Whether p lies in the ring, at least `margin` from its edge. */
/** Gardens of Via Mazzini 17 and 19: netting and railings, with green behind. */
function viaMazzini(at: At, nav: Navigation) {
  const base = { height: 0.35, color: "#b3ab9a", cap: "#bdb6a6" };
  const [north, south]: Point[] = [
    [182.23, 276.37],
    [194.49, 300.66],
  ];
  fence(
    at,
    nav,
    [
      [177.95, 275.11],
      [178.2, 275.65],
      [179.34, 275.16],
      [180.67, 275.17],
      [181.82, 275.84],
      north,
      south,
    ],
    { height: 1.7, post: NET, bars: [NET], net: true, pitch: 2.4, base },
  );
  const behind = ([x, z]: Point): Point => [x - 0.6, z + 0.3];
  trimmed(at, nav, behind(north), behind(south), 1.75);

  const gate: Point = [196.32, 303.27];
  fence(at, nav, [south, gate], { height: 1.8, post: IRON, bars: [IRON] });

  const railing = { height: 1.1, post: IRON, bars: [IRON] };
  for (const line of [
    [
      [206, 319.31],
      [209.76, 325.93],
    ],
    [
      [211.43, 328.89],
      [212.06, 330],
      [214.04, 332.78],
      [214.98, 333.87],
      [215.65, 335.22],
      [215.97, 336.7],
      [215.99, 337.46],
      [215.63, 338.77],
      [214.98, 340.12],
      [214.08, 341.31],
      [212.98, 342.31],
      [211.69, 343.08],
      [205.34, 345.36],
    ],
  ] as Point[][])
    fence(at, nav, line, { ...railing, base: { ...base, height: 0.6 } });
}

function inside(ring: Point[], p: Point, margin: number): boolean {
  let odd = false;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]];
    const [x, z] = [b[0] - a[0], b[1] - a[1]];
    const k = Math.min(
      1,
      Math.max(
        0,
        ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1),
      ),
    );
    if (Math.hypot(a[0] + x * k - p[0], a[1] + z * k - p[1]) < margin)
      return false;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + (x * (p[1] - a[1])) / z)
      odd = !odd;
  }
  return odd;
}

export function addTown(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
  paving: Paving,
) {
  piazzaXXV(data, at, nav, paving);
  restHome(at, nav, signs);
  asilo(at, nav, signs);
  addSchools(at, nav, signs);
  lorenzetti(at, nav, signs);
  oratorio(at, nav, signs);
  barby(at, nav, signs);
  addBars(at, nav, signs);
  addPharmacyParking(paving);
  carabinieri(at, nav, signs, paving);
  fanteCrossing(data, at, nav);
  viaMazzini(at, nav);
  addStops(at, nav, signs);
  addMadonnina(at, nav);
  addKiosks(at, nav, signs);
  addWorks(data, at, nav, signs);
}
