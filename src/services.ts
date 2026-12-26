import * as THREE from "three";
import { addBuilding, Wall, type Taken } from "./buildings";
import { nearestOnLine, noise, type Point } from "./geo";
import { gardenWall } from "./landmarks";
import { oriented, type MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { elevation } from "./terrain";
import type { Feature, WorldData } from "./types";
import { roundAt } from "./roundabouts";
import { remodel } from "./remodel";
import { facing, outward, type At } from "./street";
import { addBridges } from "./bridges";
import { addTown } from "./town";

/** Surveyed fences that are knee-high in reality. */
const LOW_WALLS = new Set(["f7646", "f7593", "f3763"]);
/** The two paved areas of Piazza IV Novembre, and the road beside them. */
export const PLATFORM = new Set(["w136", "w328"]);
const SPOLT: Point = [-163.3, 184.2];
export const inFountain = (p: Point) =>
  Math.hypot(p[0] - SPOLT[0], p[1] - SPOLT[1]) < 6;

/** Corrects the survey where the town looks different today. */
export function retouch(data: WorldData) {
  const onRing = (p: Point) => roundAt(data.features, p, 0.3);
  const crosses = (line: Point[]) =>
    line.some((b, i) => {
      if (!i) return onRing(b);
      const a = line[i - 1];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
      return Array.from({ length: n }, (_, k) => (k + 1) / n).some((k) =>
        onRing([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]),
      );
    });
  data.features = data.features.filter(
    (f) =>
      f.kind !== "wall" ||
      (!LOW_WALLS.has(f.id) && !(f.lines ?? []).some(crosses)),
  );
  data.lamps = data.lamps.filter((p) => !onRing(p));
  data.trees = data.trees.filter((p) => !onRing(p) && !inFountain(p));
  const road = data.features.find((f) => f.id === "d367");
  if (road) road.tags.surface = "asphalt";
  remodel(data);
}

const GOODS = [
  "#c98a4b",
  "#d9c9a5",
  "#8d5a45",
  "#7f9a6a",
  "#c7b8a2",
  "#a85d4e",
];
/** Shop windows side by side, in a dark or painted frame. */
export function glazing(
  w: Wall,
  [t0, t1, y0, y1]: [number, number, number, number],
  o: {
    frame: string;
    bay?: number;
    door?: number;
    glass?: string;
    bare?: boolean;
  },
) {
  const n = Math.max(1, Math.round((t1 - t0) / (o.bay ?? 2.2)));
  const bay = (t1 - t0) / n;
  w.panel("detail", [t0, t1, y0, y1], 0.05, o.glass ?? "#34454f");
  for (let i = 0; i < n; i++) {
    const [a, b] = [t0 + i * bay, t0 + (i + 1) * bay];
    if (i === o.door) {
      // Double door, down to the pavement.
      w.panel("detail", [a + 0.1, b - 0.1, 0.02, y1 - 0.1], 0.07, "#6f8791");
      w.slab([(a + b) / 2 - 0.04, (a + b) / 2 + 0.04, 0, y1], 0.12, o.frame);
      continue;
    }
    const seed = noise(w.a[0] + a, w.a[1], 3);
    // Things on show, and a glint of sky.
    if (!o.bare)
      w.panel(
        "detail",
        [a + 0.15, b - 0.15, y0 + 0.08, y0 + 0.4 + seed * 0.6],
        0.06,
        GOODS[Math.floor(seed * GOODS.length)],
      );
    w.panel(
      "detail",
      [a + 0.12, b - 0.12, y1 - 0.55, y1 - 0.1],
      0.06,
      "#5f7986",
    );
    w.slab([a, b, 0, y0], 0.1, o.frame);
  }
  for (let i = 0; i <= n; i++) {
    const t = t0 + i * bay;
    w.slab(
      [Math.max(t0, t - 0.07), Math.min(t1, t + 0.07), y0, y1],
      0.12,
      o.frame,
    );
  }
  w.slab([t0, t1, y1, y1 + 0.12], 0.14, o.frame);
}

export const ring = (data: WorldData, id: string): Point[] =>
  data.features.find((f) => f.id === id)?.polygons?.[0]?.[0] ?? [];
export const level = (points: Point[]) =>
  points.reduce((s, p) => s + elevation(p), 0) / points.length;

const LOSIO: Point[] = [
  [573.8, -5.1],
  [573, -2.6],
  [568.9, 4.6],
  [556.9, -2.3],
];
const PANE: Point[] = [
  [65.5, -124.4],
  [76.3, -121.3],
  [81.7, -117.2],
  [85.9, -114],
  [86.1, -113],
  [83.8, -106.8],
  [78.7, -105.2],
  [66, -101.8],
];
/** Corners that are shop windows from end to end. */
export const CORNERS: Taken[] = [LOSIO, PANE].flatMap((line) =>
  line.slice(1).map((b, i): Taken => {
    const a = line[i];
    return {
      p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      half: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 - 0.4,
    };
  }),
);

function corners(at: At, nav: Navigation, signs: Signs) {
  const draw = (
    line: Point[],
    inside: Point,
    o: {
      frame: string;
      band: string;
      top: number;
      doors: number[];
      signs: [number, string, string][];
      cross?: number;
    },
  ) => {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const lift = elevation(mid);
      const layers = at(mid, lift);
      const w = facing(
        a,
        b,
        [2 * mid[0] - inside[0], 2 * mid[1] - inside[1]],
        layers,
      );
      if (nav.heightAt(w.point(w.length / 2, 0.5))) continue;
      const L = w.length;
      w.panel("detail", [0, L, -0.3, o.top + 0.55], 0.035, o.frame);
      const inset = L > 2 ? 0.25 : 0.05;
      const bays = Math.max(1, Math.round((L - inset * 2) / 2.2));
      glazing(w, [inset, L - inset, 0.4, o.top], {
        frame: o.frame,
        door: o.doors.includes(i) ? Math.floor(bays / 2) : undefined,
      });
      w.slab([-0.05, L + 0.05, o.top + 0.55, o.top + 0.72], 0.18, o.band);
      for (const [n, text, color] of o.signs)
        if (n === i)
          signs.add(
            text,
            w,
            L / 2,
            o.top + 0.1,
            L - 0.4,
            lift,
            color,
            0.16,
            0.42,
          );
      if (o.cross === i) {
        // Green pharmacy cross, sticking out from the corner.
        const m = new Prop(layers, w.point(0.5, 0.6), outward(w) + Math.PI / 2);
        m.box(0, 3.75, 0, 0.32, 1, 0.14, "#1fae5a");
        m.box(0, 4.09, 0, 1, 0.32, 0.14, "#1fae5a");
      }
    }
  };
  draw(LOSIO, [566, -4], {
    frame: "#4b423b",
    band: "#e9dfc8",
    top: 2.75,
    doors: [2],
    signs: [
      [2, "FARMACIA LOSIO", "#4b423b"],
      [3, "FARMACIA LOSIO", "#4b423b"],
    ],
    cross: 2,
  });
  draw(PANE, [79, -111], {
    frame: "#ded8ca",
    band: "#f6f3ea",
    top: 2.6,
    doors: [3, 5],
    signs: [
      [1, "PANE · PIZZA · DOLCI", "#6b4a2f"],
      [3, "NON SOLO PANE", "#6b4a2f"],
      [5, "NON SOLO PANE", "#6b4a2f"],
      [7, "PANETTERIA CAFFETTERIA", "#6b4a2f"],
    ],
  });
}

/** The shopping centre with the Conad, long and low behind its car park. */
function conad(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const outline = oriented(ring(data, "v912"));
  if (!outline.length) return;
  const lift = level(outline);
  const layers = at(outline[0], lift);
  const TOP = 9.1,
    CONCRETE = "#d3c6b4",
    BAND = "#8b9a90",
    FRAME = "#33383a";
  layers.plain.cap([outline], TOP, "#8f9190");
  for (let i = 1; i < outline.length; i++) {
    const w = new Wall(outline[i - 1], outline[i], layers);
    const L = w.length;
    if (L < 0.05) continue;
    w.panel("detail", [0, L, -0.8, TOP], 0, CONCRETE);
    w.slab([0, L, TOP - 0.9, TOP + 0.45], 0.12, BAND, "detail", -0.3);
    w.slab([0, L, 4.05, 4.75], 0.1, BAND);
    const back = new Wall(w.point(L, -0.3), w.point(0, -0.3), layers);
    back.panel("detail", [0, L, TOP, TOP + 0.45], 0, BAND);
    if (L < 2.5) continue;
    const street = w.dir[1] > 0.5 || -w.dir[0] < -0.5;
    const bays = Math.max(1, Math.round(L / 4.8));
    for (let k = 0; k < bays; k++) {
      const [t0, t1] = [(k * L) / bays, ((k + 1) * L) / bays];
      const next = nav.heightAt(w.point((t0 + t1) / 2, 0.6));
      // Joints between the concrete panels.
      if (k)
        w.panel("detail", [t0 - 0.04, t0 + 0.04, 0, TOP], 0.015, "#a89c8c");
      if (next < 5.5)
        for (const f of [0.27, 0.73]) {
          const t = t0 + (t1 - t0) * f;
          w.slab([t - 0.55, t + 0.55, 5.85, 6.95], 0.06, "#eeeae0");
          w.panel("detail", [t - 0.45, t + 0.45, 5.95, 6.85], 0.07, "#4c86ad");
        }
      if (next > 0.5) continue;
      if (street)
        glazing(w, [t0 + 0.2, t1 - 0.2, 0.25, 3.3], { frame: FRAME, bay: 1.5 });
      else if (k % 4 === 2)
        w.opening("sectional", (t0 + t1) / 2, 0, 3.4, 3.4, 0, 0.05);
    }
  }

  const front = new Wall([275.5, 619], [285.7, 634.9], layers),
    L = front.length;
  const m = new Prop(layers, front.point(L / 2, 0), outward(front));
  const SPRING = 7,
    REACH = 3.2;
  const curve = (k: number, r: number): [number, number] => {
    const a = Math.PI * (1 - k / 14);
    return [Math.cos(a) * r, SPRING + (Math.sin(a) * r) / 2];
  };
  // Barrel roof running back over the building, lined with wood in front.
  for (let k = 0; k < 14; k++) {
    const [a, b] = [curve(k, 7.4), curve(k + 1, 7.4)];
    const [c, d] = [curve(k, 7), curve(k + 1, 7)];
    m.slab([c, a, b, d].reverse() as [number, number][], -32, REACH, "#c3c7c8");
    m.slab(
      [c, a, b, d].reverse() as [number, number][],
      REACH,
      REACH + 0.12,
      "#f3f1ea",
    );
    const [e, f] = [curve(k, 6.85), curve(k + 1, 6.85)];
    m.slab([e, c, d, f].reverse() as [number, number][], 0.1, REACH, "#a8764a");
    // Glass under the arch.
    m.slab(
      [[a[0] * 0.92, 5], [b[0] * 0.92, 5], f, e] as [number, number][],
      0.05,
      0.2,
      k % 2 ? "#4e6b7a" : "#46616f",
    );
  }
  for (const k of [-1, 1]) {
    m.box(k * 7.1, -0.3, REACH - 0.4, 0.8, SPRING + 0.5, 0.8, "#f3f1ea");
    m.box(k * 7.2, 0, 1.4, 0.35, SPRING, 2.6, "#e9e5da");
    nav.addObstacle(m.spot(k * 7.1, REACH - 0.4), 0.55);
  }
  m.box(0, 3.35, 0.25, 13.6, 1.75, 0.5, "#f7f6f2");
  signs.add(
    "CONAD",
    front,
    L / 2,
    3.45,
    9,
    lift,
    "#f7f6f2",
    0.53,
    1.5,
    "#d2232a",
  );
  glazing(front, [L / 2 - 6.6, L / 2 + 6.6, 0.2, 3.2], {
    frame: "#d2232a",
    bay: 2.2,
    door: 3,
  });

  const portico = facing([255.3, 590], [271.2, 614.7], [275, 598], layers);
  ["PARRUCCHIERA CLAUDIA", "MAD STORE", "MY WAY"].forEach((name, i) =>
    signs.add(
      name,
      portico,
      5 + i * 9.6,
      2.5,
      5,
      lift,
      ["#7a4a5e", "#23262a", "#a5332c"][i],
      0.2,
      0.5,
    ),
  );
  const north = facing([216.9, 613.7], [243.7, 596.3], [225, 590], layers);
  ["MIRÒ", "JEROBOAM"].forEach((name, i) =>
    signs.add(
      name,
      north,
      10 + i * 12,
      3.4,
      5,
      lift,
      ["#27466b", "#6b2a3a"][i],
      0.2,
      0.6,
    ),
  );

  // Trolleys under their shelter, beside the entrance.
  const park = m.spot(-12, 4.6);
  if (nav.isFree(park, 1.6)) {
    const lower = elevation(park);
    const s = new Prop(at(park, lower), park, outward(front));
    for (const [x, z] of [
      [-2, -1],
      [2, -1],
      [-2, 1],
      [2, 1],
    ])
      s.box(x, 0, z, 0.09, 2.3, 0.09, "#c8cccc");
    s.box(0, 2.3, 0, 4.4, 0.1, 2.5, "#b9d3dc");
    for (let i = 0; i < 7; i++) {
      s.box(-1.5 + i * 0.42, 0.45, 0, 0.3, 0.5, 0.75, "#b4b9ba", -0.03);
      s.box(-1.5 + i * 0.42, 0.95, -0.42, 0.34, 0.06, 0.08, "#d2232a");
    }
    nav.addObstacle(park, 1.5);
  }
  // Tall sign by the road.
  for (let d = 27; d > 12; d -= 0.5) {
    const p = m.spot(3, d);
    if (nav.roadClearance(p) < 1.5 || !nav.isFree(p, 0.8)) continue;
    totem(p, outward(front) + Math.PI / 2, at, nav, signs, {
      height: 8.2,
      text: "CONAD",
      board: "#d2232a",
      base: "#e9e6de",
    });
    break;
  }
}

function totem(
  p: Point,
  heading: number,
  at: At,
  nav: Navigation,
  signs: Signs,
  o: {
    height: number;
    text: string;
    board: string;
    base: string;
    note?: string;
  },
) {
  const lift = elevation(p);
  const layers = at(p, lift);
  const m = new Prop(layers, p, heading);
  m.box(0, -0.2, 0, 2.4, 0.5, 0.7, "#bdb8ac");
  for (const k of [-0.8, 0.8])
    m.box(k, 0.3, 0, 0.22, o.height - 2.3, 0.22, o.base);
  m.box(0, o.height - 2.2, 0, 2.6, 1.3, 0.34, o.board);
  m.box(0, o.height - 3.6, 0, 2.1, 1.2, 0.26, o.base);
  for (const k of [-1, 1]) {
    const z = k * 0.18;
    const [a, b] = [m.spot(-1.3, z), m.spot(1.3, z)];
    const w = facing(a, b, m.spot(0, k * 3), layers);
    signs.add(o.text, w, 1.3, o.height - 1.95, 2.4, lift, o.board, 0.02, 0.75);
    if (o.note)
      signs.add(o.note, w, 1.3, o.height - 3.2, 1.8, lift, o.base, -0.02, 0.4);
  }
  nav.addObstacle(p, 1);
}

/** Flat-roofed block with the entrance, at the end of the tiled wing. */
const PERONI: Point[] = [
  [-272.8, -394.4],
  [-285.3, -390.1],
  [-293.6, -414.6],
  [-276.3, -413.6],
  [-274.9, -409.6],
  [-272.2, -410.5],
  [-268.6, -400.5],
  [-270.9, -395.1],
  [-272.8, -394.4],
];
const WING: Point[] = [
  [-239, -352.7],
  [-245.4, -350.6],
  [-248, -350.2],
  [-251.1, -359],
  [-257.8, -356.6],
  [-270.9, -395.1],
  [-268.6, -400.5],
  [-272.2, -410.5],
  [-260.2, -414.6],
  [-239, -352.7],
];
function peroni(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const feature = data.features.find((f) => f.id === "v1741");
  if (!feature) return;
  const corner: Point = [-285.3, -390.1];
  const lift = level([corner, [-257.8, -356.6], [-293.6, -414.6]]);
  const layers = at(corner, lift);
  const OCHRE = "#e3b75c",
    RED = "#c9512f";
  const wing: Feature = {
    ...feature,
    tags: { ...feature.tags, height: "4.7" },
    polygons: [[WING]],
  };
  addBuilding(wing, layers, nav, {
    wall: OCHRE,
    roof: "#b5694c",
    windows: "none",
  });
  const block = oriented(PERONI);
  layers.plain.cap([block], 7.4, "#9b9c9a");
  for (let i = 1; i < block.length; i++) {
    const w = new Wall(block[i - 1], block[i], layers);
    if (w.length < 0.05) continue;
    w.panel("detail", [0, w.length, -0.6, 7.4], 0.03, RED);
    w.slab([0, w.length, 7.1, 7.5], 0.14, "#f0ece0");
  }
  const park: Point = [-300, -375];
  const front = facing([-293.6, -414.6], corner, park, layers),
    side = facing(corner, [-272.8, -394.4], [-272, -375], layers),
    long = facing([-270.9, -395.1], [-257.8, -356.6], park, layers);
  const L = front.length;
  glazing(front, [2, L - 2, 0.35, 3], { frame: "#2f7a4a", bay: 2.4, door: 5 });
  front.slab([0.6, L - 0.6, 3.5, 5.6], 0.25, "#f6f4ec");
  signs.add(
    "SUPERMERCATI PERONI",
    front,
    L / 2,
    3.95,
    L - 3,
    lift,
    "#f6f4ec",
    0.28,
    1.2,
    "#b3261e",
  );
  front.slab([L / 2 - 6, L / 2 + 6, 3.15, 3.35], 2.2, "#e9e5da");
  for (const k of [-5.6, 5.6]) {
    const p = front.point(L / 2 + k, 2);
    new Prop(layers, p, 0).box(0, -0.2, 0, 0.22, 3.4, 0.22, "#e9e5da");
    nav.addObstacle(p, 0.15);
  }
  glazing(side, [0.8, side.length - 0.8, 0.35, 3], {
    frame: "#2f7a4a",
    bay: 2.6,
  });
  signs.add("PERONI", side, side.length / 2, 3.7, 9, lift, RED, 0.1, 1.2);
  // Green windows between the pillars of the wing.
  const bays = Math.round(long.length / 4.6),
    bay = long.length / bays;
  for (let i = 0; i < bays; i++) {
    glazing(long, [i * bay + 0.45, (i + 1) * bay - 0.45, 0.45, 2.9], {
      frame: "#2f7a4a",
      bay: 1.8,
      door: i === 3 ? 1 : undefined,
    });
    long.slab([i * bay - 0.22, i * bay + 0.22, 0, 4.5], 0.3, "#d29f45");
  }
  long.slab([0, long.length, 3.3, 3.95], 0.22, "#f0ece0");
  signs.add(
    "STORE PER CASA",
    long,
    long.length / 2,
    3.38,
    8,
    lift,
    "#f0ece0",
    0.25,
    0.5,
    "#2f7a4a",
  );
  // Planted verge towards the road, open to people and cars.
  verge(at, [
    [-305.6, -399.2],
    [-297.9, -386.9],
    [-288.5, -373.8],
    [-278.9, -362.6],
  ]);
}

/** Kerbed strip with low shrubs, no obstacle to anyone. */
function verge(at: At, line: Point[]) {
  for (let i = 1; i < line.length; i++) {
    const w = new Wall(line[i - 1], line[i], at(line[i], elevation));
    const n = Math.round(w.length / 1.6);
    for (let k = 0; k < n; k++) {
      const p = w.point(((k + 0.5) * w.length) / n, 0);
      const m = new Prop(at(p), p, outward(w));
      m.box(0, -0.1, 0, w.length / n, 0.22, 1, "#cfc8ba");
      m.box(
        0,
        0.1,
        0,
        1.1,
        0.26 + noise(p[0], p[1]) * 0.2,
        0.65,
        ["#5f8443", "#6d9149", "#55793b"][k % 3],
        0.12,
      );
    }
  }
}

type Station = {
  name: string;
  centre: Point;
  /** Towards the road. */
  heading: number;
  width: number;
  depth: number;
  height: number;
  fascia: string;
  stripe: string;
  ink?: string;
  pump: string;
  islands: { z: number; pumps: number[] }[];
  pillars: [number, number][];
  sign: Point;
};
export const STATIONS: Station[] = [
  {
    name: "TAMOIL",
    centre: [-208.9, -283.3],
    heading: Math.atan2(0.6, -0.8),
    width: 6.6,
    depth: 11,
    height: 4.3,
    fascia: "#8fc7e6",
    stripe: "#1d4f9c",
    ink: "#12306b",
    pump: "#eef1f2",
    islands: [{ z: 0.6, pumps: [-1.7, 0, 1.7] }],
    pillars: [
      [-2.7, 0.6],
      [2.7, 0.6],
      [-2.7, -4],
      [2.7, -4],
    ],
    sign: [-196.5, -278.5],
  },
  {
    name: "ESSO",
    centre: [-412.8, -733.6],
    heading: Math.atan2(-0.87, 0.49),
    width: 8.3,
    depth: 14.5,
    height: 4.6,
    fascia: "#f5f4ef",
    stripe: "#d5202b",
    ink: "#1c4aa0",
    pump: "#d5202b",
    islands: [
      { z: 3.6, pumps: [-1.5, 1.5] },
      { z: -2.4, pumps: [-1.5, 1.5] },
    ],
    pillars: [
      [0, 3.6],
      [0, -2.4],
    ],
    sign: [-421, -738],
  },
];

function station(o: Station, at: At, nav: Navigation, signs: Signs) {
  const lift = elevation(o.centre);
  const layers = at(o.centre, lift);
  const m = new Prop(layers, o.centre, o.heading);
  const { width: W, depth: D, height: H } = o;
  m.box(0, H, 0, W, 0.75, D, o.fascia);
  // Pale underside with its lights.
  m.box(0, H - 0.05, 0, W - 0.2, 0.06, D - 0.2, "#efefea");
  m.slab(
    [
      [-W / 2 + 0.1, H - 0.06],
      [W / 2 - 0.1, H - 0.06],
      [W / 2 - 0.1, H - 0.04],
      [-W / 2 + 0.1, H - 0.04],
    ],
    -D / 2 + 0.1,
    D / 2 - 0.1,
    "#efefea",
  );
  m.box(0, H, 0, W + 0.06, 0.2, D + 0.06, o.stripe);
  const corner = (x: number, z: number) => m.spot((x * W) / 2, (z * D) / 2);
  const sides: [Point, Point, Point][] = [
    [corner(-1, 1), corner(1, 1), m.spot(0, D)],
    [corner(1, 1), corner(1, -1), m.spot(W, 0)],
    [corner(-1, 1), corner(-1, -1), m.spot(-W, 0)],
  ];
  for (const [a, b, outside] of sides) {
    const w = facing(a, b, outside, layers);
    signs.add(
      o.name,
      w,
      w.length / 2,
      H + 0.23,
      w.length - 1,
      lift,
      o.fascia,
      0.05,
      0.5,
      o.ink,
    );
  }
  for (const [x, z] of o.pillars) {
    m.box(x, -0.3, z, 0.34, H + 0.3, 0.34, "#a9adad");
    nav.addObstacle(m.spot(x, z), 0.24);
  }
  for (const { z, pumps } of o.islands) {
    m.box(0, -0.1, z, W - 1.6, 0.26, 1.05, "#d8d3c6");
    for (const x of pumps) {
      m.box(x, 0.16, z, 0.85, 1.75, 0.5, o.pump);
      m.box(x, 1.55, z, 0.87, 0.28, 0.52, o.stripe);
      m.box(x, 1.08, z, 0.6, 0.36, 0.54, "#26323a");
      for (const k of [-1, 1]) {
        m.box(x + k * 0.5, 0.75, z, 0.1, 0.42, 0.2, "#22252a");
        m.bar(
          [x + k * 0.5, 0.85, z + 0.12],
          [x + k * 0.44, 0.3, z + 0.3],
          0.03,
          0.03,
          "#22252a",
          5,
        );
      }
      nav.addObstacle(m.spot(x, z), 0.55);
    }
  }
  const clear = [
    o.sign,
    m.spot(W / 2 + 1.6, D / 2 - 1),
    m.spot(-W / 2 - 1.6, D / 2 - 1),
  ].find((p) => nav.isFree(p, 0.9) && nav.roadClearance(p) > 0.6);
  if (clear)
    totem(clear, o.heading + Math.PI / 2, at, nav, signs, {
      height: 5.6,
      text: o.name,
      board: o.name === "ESSO" ? "#f5f4ef" : "#1d4f9c",
      base: "#e9ecec",
      note: "SELF 24h",
    });
}

/** Low hedge between the Tamoil forecourt and the road. */
function hedge(a: Point, b: Point, at: At, nav: Navigation) {
  const w = new Wall(a, b, at(a, elevation));
  const n = Math.round(w.length / 1.5);
  for (let k = 0; k < n; k++) {
    const p = w.point(((k + 0.5) * w.length) / n, 0);
    new Prop(at(p), p, outward(w)).box(
      0,
      -0.1,
      0,
      w.length / n + 0.05,
      0.85 + noise(p[0], p[1]) * 0.12,
      0.7,
      ["#55793b", "#4d7036", "#5f8443"][k % 3],
      0.06,
    );
  }
  nav.addWall(a, b);
}

/** Paved round with the stone fountain in the park of the Spolt. */
function fountain(
  at: At,
  nav: Navigation,
  paving: { asphalt: MeshBuilder },
  scene: THREE.Scene,
) {
  const circle = (r: number): Point[] =>
    Array.from({ length: 33 }, (_, i): Point => {
      const a = ((i % 32) / 32) * Math.PI * 2;
      return [SPOLT[0] + Math.sin(a) * r, SPOLT[1] + Math.cos(a) * r];
    });
  const rings: [number, string][] = [
    [5.5, "#cfc3ad"],
    [5.2, "#e6d6bd"],
    [4, "#dcb9a0"],
    [3.6, "#e6d6bd"],
  ];
  for (const [r, color] of rings) paving.asphalt.cap([circle(r)], 0, color);
  const lift = elevation(SPOLT);
  const m = new Prop(at(SPOLT, lift), SPOLT, 0.3);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p: Point = [
      SPOLT[0] + Math.sin(a) * 2.35,
      SPOLT[1] + Math.cos(a) * 2.35,
    ];
    new Prop(at(p, lift), p, a).box(
      0,
      -0.1,
      0,
      0.86,
      0.6,
      0.4,
      i % 2 ? "#b5b1a6" : "#aaa69b",
      0.03,
    );
  }
  m.bar([0, 0, 0], [0, 0.32, 0], 2.2, 2.2, "#6fa5b0", 20);
  // Rough grey blocks, leaning together.
  m.box(0, 0.2, 0, 1.3, 0.6, 1.1, "#8f8d86", 0.12);
  m.box(-0.25, 0.7, 0, 0.55, 1.9, 0.6, "#9c9a93", 0.1);
  m.box(0.33, 0.7, 0.1, 0.45, 1.35, 0.5, "#86847d", 0.08);
  m.box(-0.05, 2.45, 0, 0.95, 0.28, 0.6, "#a5a39b", 0.06);
  nav.addObstacle(SPOLT, 2.6);

  const COUNT = 60;
  const drops = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.07, 0.14, 0.07),
    new THREE.MeshBasicMaterial({
      color: "#dff1f5",
      transparent: true,
      opacity: 0.8,
    }),
    COUNT,
  );
  drops.userData.lively = true;
  drops.frustumCulled = false;
  scene.add(drops);
  const matrix = new THREE.Matrix4();
  return (seconds: number, viewer: Point) => {
    drops.visible =
      Math.hypot(viewer[0] - SPOLT[0], viewer[1] - SPOLT[1]) < 160;
    if (!drops.visible) return;
    for (let i = 0; i < COUNT; i++) {
      const a = ((i % 10) / 10) * Math.PI * 2;
      const k = (seconds * 0.9 + i / COUNT + (i % 10) * 0.13) % 1;
      const r = 0.25 + k * 1.55;
      matrix.setPosition(
        SPOLT[0] + Math.sin(a) * r,
        lift + 2.7 + k * 1.5 - k * k * 3.85,
        SPOLT[1] + Math.cos(a) * r,
      );
      drops.setMatrixAt(i, matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}

/** Low stone walls keep the square of the memorial off the two roads. */
export const LEDGES: [Point, Point][] = [
  [
    [511.3, 6.9],
    [536.4, 13.6],
  ],
  [
    [527, 14.6],
    [539.4, 20.3],
  ],
  [
    [539.4, 20.3],
    [522, 43.7],
  ],
];
function square(at: At, nav: Navigation) {
  for (const [a, b] of LEDGES) {
    gardenWall(at(a, elevation), a, b, 0.7, "#cfccc2", "plain", "#e9e6dd");
    nav.addWall(a, b);
  }
}

type Front = {
  a: Point;
  b: Point;
  outside: Point;
  /** Middle of the entrance along the wall, and its size. */
  door: [along: number, width: number, height: number];
  frame: string;
  board: string;
  lines: [text: string, y: number, size: number][];
  ink: string;
};
const COMPANIES: Record<string, Front> = {
  offices: {
    a: [152, 513],
    b: [144, 503],
    outside: [160, 495],
    door: [0.5, 5, 2.7],
    frame: "#3a4a63",
    board: "#f3f1ea",
    lines: [
      ["ALIPRANDI", 4.05, 0.85],
      ["BEVERAGE COMPANY", 3.55, 0.42],
    ],
    ink: "#24406e",
  },
  warehouse: {
    a: [554, 877],
    b: [536, 825],
    outside: [520, 860],
    door: [0.12, 7, 3.6],
    frame: "#e4e6e4",
    board: "#e9ebe9",
    lines: [
      ["ALIPRANDI", 4.75, 1],
      ["BEVERAGE COMPANY", 4.2, 0.45],
    ],
    ink: "#24406e",
  },
  ebano: {
    a: [448, 1008],
    b: [490, 986],
    outside: [480, 1015],
    door: [0.68, 11, 6.2],
    frame: "#b9b9b4",
    board: "#9b4a3c",
    lines: [["Z. EBANO  ARREDAMENTI", 7.1, 1]],
    ink: "#f4efe6",
  },
  lucas: {
    a: [-376, -460],
    b: [-383, -490],
    outside: [-360, -478],
    door: [0.5, 5, 2.8],
    frame: "#2f3236",
    board: "#f5f4ef",
    lines: [["LUCA'S MODA", 3.55, 0.95]],
    ink: "#23262a",
  },
};
export const COMPANY_DOORS: Taken[] = Object.values(COMPANIES).map(
  ({ a, b, door }) => ({
    p: [a[0] + (b[0] - a[0]) * door[0], a[1] + (b[1] - a[1]) * door[0]],
    half: door[1] / 2 + 0.4,
  }),
);

function companies(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  for (const f of Object.values(COMPANIES)) {
    const middle: Point = [
      f.a[0] + (f.b[0] - f.a[0]) * f.door[0],
      f.a[1] + (f.b[1] - f.a[1]) * f.door[0],
    ];
    // Rounded corners would leave the front inside its wall.
    const [a, b] = nearestEdge(data, middle);
    const lift = elevation(middle);
    const layers = at(middle, lift);
    const w = facing(a, b, f.outside, layers);
    const t = Math.hypot(middle[0] - w.a[0], middle[1] - w.a[1]);
    const [, width, height] = f.door;
    const [t0, t1] = [t - width / 2, t + width / 2];
    w.slab([t0 - 0.35, t1 + 0.35, height, height + 0.4], 0.5, f.frame);
    for (const s of [t0 - 0.35, t1])
      w.slab([s, s + 0.35, 0, height], 0.5, f.frame);
    glazing(w, [t0, t1, 0.15, height], {
      frame: f.frame,
      bay: 1.8,
      door: Math.floor(Math.round(width / 1.8) / 2),
      glass: "#4b616e",
      bare: f !== COMPANIES.ebano,
    });
    const [low, top] = [f.lines.at(-1)![1], f.lines[0][1] + f.lines[0][2]];
    const half = Math.max(2.6, f.lines[0][2] * f.lines[0][0].length * 0.38);
    const [s0, s1] = [
      Math.max(0.1, t - half),
      Math.min(w.length - 0.1, t + half),
    ];
    w.slab([s0, s1, low - 0.12, top + 0.12], 0.14, f.board);
    for (const [text, y, size] of f.lines)
      signs.add(
        text,
        w,
        (s0 + s1) / 2,
        y,
        s1 - s0 - 0.2,
        lift,
        f.board,
        0.17,
        size,
        f.ink,
      );
    if (f === COMPANIES.ebano)
      // Strip of windows beside the portal.
      glazing(w, [2, t0 - 1.2, 0.6, 2.8], { frame: "#3a3c3d", bay: 2 });
  }

  // The warehouse is blue up to its windows, behind a row of cypresses.
  const hall = oriented(ring(data, "v2601"));
  const floor = level(hall);
  for (let i = 1; i < hall.length; i++) {
    const w = new Wall(hall[i - 1], hall[i], at(hall[i - 1], floor));
    if (w.length > 0.05)
      w.panel("detail", [0, w.length, 0, 3.4], 0.02, "#4d679c");
  }
  for (let k = 0; k < 6; k++) {
    const p: Point = [548 - k * 2.6, 868 - k * 7.6];
    const spot: Point = [p[0] - 3.4, p[1] + 1.2];
    if (!nav.isFree(spot, 0.6) || nav.roadClearance(spot) < 1) continue;
    const m = new Prop(at(spot), spot, 0);
    m.bar([0, 0, 0], [0, 1.4, 0], 0.4, 0.62, "#3f5f38", 7);
    m.bar([0, 1.4, 0], [0, 5 + noise(...spot), 0], 0.62, 0.08, "#466a3e", 7);
    nav.addObstacle(spot, 0.45);
  }
  // Leaning slab with the name, on gravel in the lawn by the roundabout.
  const spot = (
    [
      [540, 903],
      [538, 899],
      [548, 898],
      [551, 895],
      [552, 891],
      [555, 889],
    ] as Point[]
  ).find((p) => nav.isFree(p, 1.6) && nav.roadClearance(p) > 1.5);
  if (!spot) return;
  const lift = elevation(spot);
  const layers = at(spot, lift);
  const m = new Prop(layers, spot, Math.atan2(-0.75, 0.66));
  m.box(0, -0.1, 0, 5.4, 0.22, 2, "#bdb9b0", 0.3);
  m.box(0, 0.1, 0, 4.6, 1.75, 0.3, "#dfe2e1");
  for (const k of [-1, 1]) {
    const w = facing(
      m.spot(-2.3, k * 0.15),
      m.spot(2.3, k * 0.15),
      m.spot(0, k * 5),
      layers,
    );
    signs.add(
      "ALIPRANDI",
      w,
      2.3,
      0.95,
      4.2,
      lift,
      "#dfe2e1",
      0.02,
      0.8,
      "#24406e",
    );
    signs.add(
      "BEVERAGE COMPANY",
      w,
      2.3,
      0.45,
      4,
      lift,
      "#dfe2e1",
      0.02,
      0.4,
      "#24406e",
    );
  }
  nav.addObstacle(spot, 1.8);
}
/** The wall of a building that passes closest to p. */
function nearestEdge(data: WorldData, p: Point): [Point, Point] {
  let best = Infinity,
    edge: [Point, Point] = [p, p];
  for (const f of data.features) {
    if (f.kind !== "building") continue;
    const outline = f.polygons?.[0]?.[0] ?? [];
    for (let i = 1; i < outline.length; i++) {
      const [a, b] = [outline[i - 1], outline[i]];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 5) continue;
      const { distance } = nearestOnLine(p, [a, b]);
      if (distance < best) [best, edge] = [distance, [a, b]];
    }
  }
  return edge;
}

export function addServices(
  data: WorldData,
  scene: THREE.Scene,
  at: At,
  nav: Navigation,
  signs: Signs,
  paving: { asphalt: MeshBuilder; marks: MeshBuilder },
) {
  corners(at, nav, signs);
  companies(data, at, nav, signs);
  conad(data, at, nav, signs);
  peroni(data, at, nav, signs);
  for (const s of STATIONS) station(s, at, nav, signs);
  hedge([-202.6, -286.3], [-190.7, -277.4], at, nav);
  square(at, nav);
  addTown(data, at, nav, signs, paving);
  addBridges(data, at, nav, paving);
  // JCN: just a kerb between the parking places and the street.
  for (const [a, b] of [
    [
      [135.4, 158.4],
      [148.9, 197.6],
    ],
    [
      [129.4, 141],
      [135.1, 155.9],
    ],
  ] as [Point, Point][])
    gardenWall(at(a, elevation), a, b, 0.18, "#c9c4b8", "plain", "#d8d3c7");
  // Bays of the car parks.
  for (const [a, b, outside] of [
    [
      [262, 598],
      [303.5, 659.3],
      [300, 620],
    ],
    [
      [-285.3, -390.1],
      [-264, -375],
      [-300, -375],
    ],
  ] as [Point, Point, Point][]) {
    const w = facing(a, b, outside, at(a));
    for (let t = 1; t < w.length; t += 2.6) {
      const [p, q] = [w.point(t, 9), w.point(t, 13.6)];
      if (
        [p, q].every(
          (s) =>
            nav.isFree(s, 0.5) &&
            nav.roadClearance(s) > 0.5 &&
            /asphalt|parking/.test(nav.groundAt(s)),
        )
      )
        paving.marks.ribbon([p, q], 0.12, "#efede5", false);
    }
  }
  return fountain(at, nav, paving, scene);
}
