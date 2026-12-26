import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { MAESTRALE, VERANDA } from "./remodel";
import { CAFFE, glazing, level } from "./services";
import type { Signs } from "./shops";
import { facing, fence, outward, sash, type At } from "./street";
import { arches } from "./town";

const RED = "#7d3540",
  YELLOW = "#dcb552",
  GREY = "#d3d3cf",
  STEEL = "#a9acad",
  WOOD = "#b9854a";

/** Where people sit or stand outside. */
export const ARCI: Point = [50, 166];
export const VITTORIA: Point = [-25, -7];
export const CAFFE_DOOR: Point = [531.4, -1.6];

/** Beer-garden table with its two benches, along the x axis of m. */
function table(m: Prop, x: number, z: number) {
  m.box(x, 0.68, z, 2, 0.06, 0.55, WOOD);
  for (const s of [-1, 1]) {
    m.box(x, 0.4, z + s * 0.55, 2, 0.05, 0.25, WOOD);
    m.box(x + s * 0.75, 0, z, 0.05, 0.68, 0.45, "#4b4f50");
    m.box(x + s * 0.75, 0, z - 0.55, 0.05, 0.4, 0.2, "#4b4f50");
    m.box(x + s * 0.75, 0, z + 0.55, 0.05, 0.4, 0.2, "#4b4f50");
  }
}

/** Yellow end of the hall in Via Marcolini, with tables under a canopy. */
function arci(at: At, nav: Navigation, signs: Signs) {
  const corner: Point = [46.96, 170.44];
  const east: Point = [68.94, 162.72];
  const lift = level([corner, east]);
  const north = facing(corner, east, [50, 150], at(corner, lift));
  const west = facing([52.72, 187.79], corner, [40, 180], at(corner, lift));
  for (const w of [north, west]) {
    w.panel("plain", [0, w.length, 0, 6.1], 0.03, YELLOW);
    for (const [low, high] of [
      [0, 0.55],
      [4.35, 4.75],
      [5.75, 6.1],
    ])
      w.panel("plain", [0, w.length, low, high], 0.05, RED);
  }
  const red = (t: number, y: number, width: number, height: number) =>
    sash(north, [t, y, width, height], { frame: RED, border: 0.12 });
  for (const t of [1.6, 3.7, 5.8, 7.9]) red(t, 1.35, 1.2, 1.05);
  for (const t of [15.6, 17.9, 20.2, 22.1]) {
    red(t, 1.2, 1.35, 1.2);
    red(t, 3.05, 1.35, 1);
  }
  for (const t of [3, 7, 11, 15]) {
    sash(west, [t, 1.35, 1.3, 1.1], { frame: RED, border: 0.12 });
  }
  // Way in, between two red pillars.
  glazing(north, [10, 12.4, 0, 2.5], { frame: RED, bay: 2.4, door: 0 });
  for (const t of [9.6, 12.8])
    north.slab([t - 0.22, t + 0.22, 0, 2.9], 0.45, RED);
  signs.add("ARCI", north, 7, 4.83, 4, lift, YELLOW, 0.08, 0.85, "#a02c33");
  signs.add(
    "Circolo Antonio Cavalli",
    north,
    16.8,
    4.93,
    6,
    lift,
    YELLOW,
    0.08,
    0.6,
    "#7d3540",
  );

  // Canopy with its tables
  const deep = 3.2;
  north.slab([0.2, 9.2, 2.85, 3], deep, "#d8d5cb");
  north.slab([0.2, 9.2, 2.68, 2.86], deep + 0.03, STEEL, "detail", deep - 0.05);
  for (const t of [0.4, 3.3, 6.2, 9]) {
    const p = north.point(t, deep - 0.15);
    new Prop(at(p), p, outward(north)).box(0, -0.1, 0, 0.1, 2.95, 0.1, STEEL);
    nav.addObstacle(p, 0.08);
  }
  for (const t of [1.9, 4.7, 7.5]) {
    const p = north.point(t, 1.75);
    table(new Prop(at(p), p, outward(north), "detail"), 0, 0);
    nav.addWall(north.point(t - 0.9, 1.75), north.point(t + 0.9, 1.75));
  }

  // Next door: a grey stretch, then the workshop in dark red.
  const next = facing(
    [69.49, 162.89],
    [112.66, 147.77],
    [80, 145],
    at([69.49, 162.89], lift),
  );
  next.panel("plain", [0, 9.6, 0, 6.1], 0.03, GREY);
  for (const t of [2.4, 6.6])
    glazing(next, [t - 1.3, t + 1.3, 0, 2.5], { frame: "#a03a3e", bay: 1.3 });
  next.slab([12, 14.6, 0, 3.6], 0.08, "#e4e4e0");
  next.panel("detail", [13.28, 13.32, 0, 3.6], 0.09, "#8f9290");
  glazing(next, [17, 20.4, 0, 2.6], { frame: "#3c3f40", bay: 1.7, door: 1 });

  // Low wall and railing in front of the car park
  fence(
    at,
    nav,
    [
      [39.8, 160.98],
      [72.49, 153.67],
    ],
    {
      height: 0.75,
      post: STEEL,
      bars: [STEEL],
      pitch: 2.6,
      level: 2,
      base: { height: 0.35, color: "#a9a598", cap: "#bdb9ac" },
    },
  );

  // Flags at the corner, in a bed of greenery.
  const bed: Point = [38.4, 158.4];
  const m = new Prop(at(bed), bed, 0.4, "detail");
  m.box(0, -0.1, 0, 1.7, 0.85, 3.6, "#5f8443", 0.12);
  nav.addObstacle(bed, 1);
  const pole = (z: number, colors: string[], upright: boolean) => {
    m.bar([0, 0, z], [0, 7.4, z], 0.05, 0.035, "#d9dbdb", 6);
    colors.forEach((color, i) =>
      upright
        ? m.box(0.18 + i * 0.3, 6.2, z, 0.32, 1, 0.03, color)
        : m.box(0.52, 7 - i * 0.15, z, 1, 0.16, 0.03, color),
    );
  };
  pole(-1, ["#2f8a4d", "#f4f3ee", "#c43a35"], true);
  pole(
    1,
    [
      "#7b4a9c",
      "#3b62ad",
      "#5fb0dc",
      "#4f9a50",
      "#f0d23c",
      "#e98a35",
      "#cf3b36",
    ],
    false,
  );
}

/** Under the portico at the end of Via Campo Fiera. */
function vittoria(at: At, nav: Navigation, signs: Signs) {
  const PLASTER = "#b3aea6",
    TRIM = "#efece4";
  const a: Point = [-38.16, 3.35],
    b: Point = [-27.16, -0.17],
    c: Point = [-27.71, -1.86],
    d: Point = [-20.93, -4.04];
  const outside: Point = [-34, -12];
  const style = { half: 1.35, spring: 1.95, top: 3.4, color: PLASTER };
  arches(at, nav, [a, b], outside, {
    ...style,
    bays: 3,
    stone: TRIM,
    columns: false,
  });
  arches(at, nav, [c, d], outside, {
    ...style,
    bays: 2,
    stone: TRIM,
    columns: false,
  });
  const lift = level([a, d]);
  const inner = facing([-44.55, 7.08], [-20.23, -0.31], outside, at(a, lift));
  const t =
    (-33 - inner.a[0]) * inner.dir[0] + (3.6 - inner.a[1]) * inner.dir[1];
  glazing(inner, [t - 4.4, t + 4.4, 0, 2.7], {
    frame: "#2c2e2f",
    bay: 2.2,
    door: 2,
  });
  const front = facing(a, b, outside, at(a, lift));
  signs.add(
    "BAR VITTORIA",
    front,
    front.length / 2,
    3.62,
    5.5,
    lift,
    "#7d2f22",
    0.12,
    0.7,
  );
  // High tables outside, clear of the arches.
  for (const [s, out] of [
    [1.8, 2.2],
    [5.6, 2.2],
    [9.4, 2.2],
  ]) {
    const p = front.point(s, out);
    const m = new Prop(at(p), p, outward(front), "detail");
    m.bar([0, 0, 0], [0, 1, 0], 0.05, 0.05, "#d9d9d5", 6);
    m.box(0, 1, 0, 0.65, 0.05, 0.65, "#efeee9");
    for (const x of [-0.65, 0.65]) {
      m.box(x, 0.66, 0, 0.32, 0.05, 0.32, "#2f3132");
      m.box(x, 0, 0, 0.05, 0.66, 0.05, "#d9d9d5");
    }
    nav.addObstacle(p, 0.4);
  }
}

/** On the corner of Via Mantova, looking at the chemist's. */
function caffe(at: At, nav: Navigation, signs: Signs) {
  const CREAM = "#f1ece0",
    TRIM = "#8d3f3c",
    GREEN = "#3f6b4c";
  const [north, corner, west] = CAFFE;
  const lift = level([north, corner]);
  const layers = at(corner, lift);
  const east = facing(north, corner, [540, -5], layers);
  const south = facing(corner, west, [527, 10], layers);
  /** Distance from the corner, whichever way the wall runs. */
  const from = (w: typeof east, s0: number, s1: number): [number, number] =>
    Math.hypot(w.a[0] - corner[0], w.a[1] - corner[1]) < 0.1
      ? [s0, s1]
      : [w.length - s1, w.length - s0];
  east.panel("plaster", [0, east.length, 0, 8.6], 0.02, CREAM);
  for (const w of [east, south]) {
    const [t0, t1] = from(w, 0, w === east ? w.length : 5.2);
    w.panel("detail", [t0, t1, -0.3, 3.45], 0.035, CREAM);
    w.slab([t0, t1, -0.3, 0.55], 0.06, TRIM);
    w.slab([t0, t1, 3.45, 3.6], 0.14, TRIM);
    const [g0, g1] = from(w, 0.45, 4.85);
    glazing(w, [g0, g1, 0.55, 2.5], {
      frame: "#7a5233",
      bay: 2.2,
      door: w === east ? (g0 < 1 ? 0 : 1) : undefined,
    });
    signs.add(
      "BAR CAFFÈ",
      w,
      (g0 + g1) / 2,
      2.72,
      4,
      lift,
      TRIM,
      0.12,
      0.6,
      "#fff6e0",
    );
    // Awning, sloping down over the pavement.
    for (let k = 0; k < 5; k++)
      w.slab(
        [g0 - 0.15, g1 + 0.15, 2.56 - k * 0.06, 2.68 - k * 0.06],
        0.24 + k * 0.24,
        "#f8f5ec",
        "detail",
        k * 0.24,
      );
  }
  const shuttered = (s: number, y: number, height: number, border = 0.12) => {
    const [t] = from(east, s, s);
    sash(east, [t, y, 1, height], { frame: "#fbf8f0", border });
    for (const side of [-1, 1])
      east.slab(
        [t + side * 0.92 - 0.27, t + side * 0.92 + 0.27, y, y + height],
        0.1,
        GREEN,
      );
  };
  for (const s of [2.4, 5.8, 9.2]) {
    shuttered(s, 4.3, 1.5);
    shuttered(s, 6.7, 1.1);
  }
  shuttered(7.4, 1.1, 1.35);
  shuttered(9.9, 1.1, 1.35);
  // Along the wall: a flower urn by the door, then a barrel and two tables.
  const spot = (w: typeof east, s: number, out: number) =>
    w.point(from(w, s, s)[0], out);
  for (const p of [spot(east, 0.3, 0.7), spot(east, 5.3, 0.7)]) {
    const m = new Prop(at(p), p, 0, "detail");
    m.bar([0, 0, 0], [0, 0.55, 0], 0.16, 0.28, "#b9aa92", 8);
    m.ball(0, 0.72, 0, 0.3, "#55793b");
    for (let k = 0; k < 5; k++)
      m.box(
        Math.sin(k * 1.26) * 0.2,
        0.86,
        Math.cos(k * 1.26) * 0.2,
        0.13,
        0.12,
        0.13,
        "#d8453a",
      );
    nav.addObstacle(p, 0.3);
  }
  const keg = spot(east, 6.4, 0.75);
  const barrel = new Prop(at(keg), keg, 0, "detail");
  barrel.bar([0, 0, 0], [0, 0.95, 0], 0.32, 0.32, "#8a5a34", 10);
  for (const y of [0.2, 0.68])
    barrel.bar([0, y, 0], [0, y + 0.07, 0], 0.34, 0.34, "#3b3b3a", 10);
  nav.addObstacle(keg, 0.4);
  for (const s of [7.9, 10]) {
    const p = spot(east, s, 0.85);
    const m = new Prop(at(p), p, outward(east), "detail");
    m.bar([0, 0, 0], [0, 0.72, 0], 0.04, 0.04, "#55585a", 6);
    m.box(0, 0.72, 0, 0.6, 0.04, 0.6, "#f3f1ea");
    for (const x of [-0.65, 0.65]) {
      m.box(x, 0.42, 0, 0.4, 0.05, 0.4, "#9c3b36");
      m.box(x + Math.sign(x) * 0.18, 0.42, 0, 0.05, 0.45, 0.4, "#9c3b36");
      for (const z of [-0.16, 0.16])
        m.box(x, 0, z, 0.32, 0.42, 0.04, "#55585a");
    }
    nav.addObstacle(p, 0.5);
  }
}

/** Low dining rooms round the house, with a veranda on Via Lamarmora. */
function maestrale(at: At, nav: Navigation, signs: Signs) {
  const NAVY = "#24507a",
    FRAME = "#f7f6f1",
    NAME = "RISTORANTE PIZZERIA MAESTRALE";
  const lift = level([MAESTRALE[0], MAESTRALE[9]]);
  const layers = at(MAESTRALE[0], lift);
  const [nw, ne, se, sw] = VERANDA;
  const north = facing(nw, ne, [-180, 210], layers);
  for (const w of [
    north,
    facing(sw, nw, [-195, 221], layers),
    facing(ne, se, [-165, 221], layers),
  ]) {
    glazing(w, [0.15, w.length - 0.15, 0.5, 2.4], {
      frame: FRAME,
      bay: 1.65,
      glass: "#6f8d99",
      bare: true,
    });
    w.slab([-0.1, w.length + 0.1, 2.78, 3.05], 0.2, FRAME);
  }
  // Board standing on the roof of the veranda
  const middle = north.length / 2;
  north.slab([middle - 3.8, middle + 3.8, 3.05, 4.1], 0.12, NAVY);
  signs.add(NAME, north, middle, 3.12, 7.4, lift, NAVY, 0.15, 0.92);

  // Way in from the car park, under a canopy.
  const west = facing(MAESTRALE[9], MAESTRALE[0], [-195, 235], layers);
  const along = (z: number) => Math.abs(z - west.a[1]);
  const span = (z0: number, z1: number): [number, number] =>
    [along(z0), along(z1)].sort((a, b) => a - b) as [number, number];
  glazing(west, [...span(235.9, 239.1), 0, 2.45], {
    frame: NAVY,
    bay: 3.2,
    door: 0,
  });
  for (const z of [226.5, 229.6, 232.7])
    sash(west, [along(z), 1, 1.5, 1.3], { frame: FRAME, border: 0.1 });
  signs.add("MAESTRALE", west, along(237.5), 2.72, 4, lift, NAVY, 0.12, 0.66);

  /** Flat canopy on four posts. */
  const canopy = (
    [x0, x1, z0, z1]: [number, number, number, number],
    y: number,
    color: string,
  ) => {
    const p: Point = [(x0 + x1) / 2, (z0 + z1) / 2];
    const m = new Prop(at(p), p, 0, "detail");
    const [w, d] = [x1 - x0, z1 - z0];
    m.box(0, y, 0, w, 0.12, d, color);
    m.box(0, y - 0.14, 0, w + 0.04, 0.14, d + 0.04, FRAME);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const q: [number, number] = [x * (w / 2 - 0.12), z * (d / 2 - 0.12)];
        m.box(q[0], -0.1, q[1], 0.1, y, 0.1, STEEL);
        nav.addObstacle(m.spot(...q), 0.1);
      }
    return m;
  };
  canopy([-194.2, -189.4, 235.2, 239.8], 2.55, "#8e9c86");
  const garden = canopy([-194.2, -189.7, 240.8, 246], 2.75, "#f0e6c8");
  for (const [x, z] of [
    [-1.05, -1.2],
    [1.05, -1.2],
    [-1.05, 1.2],
    [1.05, 1.2],
  ]) {
    garden.box(x, 0.7, z, 0.85, 0.05, 0.85, "#f6f3ea");
    garden.box(x, 0.52, z, 0.87, 0.19, 0.87, NAVY);
    garden.bar([x, 0, z], [x, 0.7, z], 0.05, 0.05, "#4b4f50", 6);
    for (const k of [-1, 1]) {
      garden.box(x, 0.42, z + k * 0.75, 0.4, 0.05, 0.4, WOOD);
      garden.box(x, 0.42, z + k * 0.93, 0.4, 0.45, 0.05, WOOD);
      for (const s of [-0.16, 0.16])
        garden.box(x + s, 0, z + k * 0.75, 0.04, 0.42, 0.34, "#4b4f50");
    }
    nav.addObstacle(garden.spot(x, z), 0.6);
  }
}

export function addBars(at: At, nav: Navigation, signs: Signs) {
  arci(at, nav, signs);
  vittoria(at, nav, signs);
  caffe(at, nav, signs);
  maestrale(at, nav, signs);
}
