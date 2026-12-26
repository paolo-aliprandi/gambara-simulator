import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { glazing, level } from "./services";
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

export function addBars(at: At, nav: Navigation, signs: Signs) {
  arci(at, nav, signs);
  vittoria(at, nav, signs);
}
