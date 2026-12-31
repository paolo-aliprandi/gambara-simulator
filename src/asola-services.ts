import { Wall } from "./buildings";
import type { Point } from "./geo";
import { oriented, type V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { station, totem } from "./services";
import type { Signs } from "./shops";
import { dress, onWall, pane, planter, Site } from "./site";
import { facing, fence, trimmed, type At, type Paving } from "./street";
import { elevation } from "./terrain";
import type { Feature, WorldData } from "./types";
import type { FuelPumps } from "./fuel";

type Works = {
  data: WorldData;
  at: At;
  nav: Navigation;
  signs: Signs;
  paving: Paving;
  fuel: FuelPumps;
};

const RESTAURANT: Point[] = [
  [9849.5, 4229.5],
  [9878.4, 4234],
  [9875.6, 4247.3],
  [9847, 4243.6],
  [9849.5, 4229.5],
];
/** Opened after the survey; measured on the orthophoto. */
export const NEW_BUILDINGS: Feature[] = [
  {
    id: "as-mcdonalds",
    kind: "building",
    tags: { building: "house", height: "5.4" },
    polygons: [[RESTAURANT]],
  },
];
/** Roofs over the pumps, surveyed as yards of their own colour. */
const CANOPIES = new Set([
  "as-yards4966",
  "as-yards5409",
  "as-yards3665",
  "as-yards7603",
  "as-yards3077",
]);
/** Fences and trees of the field where the restaurant stands now. */
const GONE = new Set(["as-f7219", "as-f7224", "as-f7230"]);
export function retouchServices(asola: WorldData) {
  asola.features = asola.features.filter((f) => !GONE.has(f.id));
  for (const f of asola.features)
    if (CANOPIES.has(f.id)) f.tags = { ...f.tags, color: "#aaa7a1" };
  asola.features.push(...NEW_BUILDINGS, PORCH, {
    id: "as-mcdonalds-lot",
    kind: "surface",
    tags: { surface: "parking" },
    polygons: [
      [
        [
          [9862, 4184],
          [9872, 4183],
          [9886, 4192],
          [9896, 4205],
          [9899, 4222],
          [9900, 4250],
          [9896, 4263],
          [9832, 4252],
          [9822, 4238],
          [9823, 4214],
          [9861, 4218],
          [9862, 4184],
        ],
      ],
    ],
  });
  const out: [x0: number, x1: number, z0: number, z1: number][] = [
    [10024, 10115, 4149, 4175],
    [10073, 10083, 4128, 4142],
    [9862, 9897, 4184, 4256],
    [9845, 9880, 4226, 4250],
  ];
  asola.trees = asola.trees.filter(
    ([x, z]) =>
      !out.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1),
  );
}

/** Two arches, half an ellipse each. */
export function goldenArches(m: Prop, y: number, z: number, size: number) {
  const n = 9;
  for (const k of [-1, 1]) {
    const p = (i: number): V3 => {
      const a = (i / n) * Math.PI;
      return [
        k * 0.26 * size + Math.cos(a) * 0.26 * size,
        y + Math.sin(a) ** 0.75 * size,
        z,
      ];
    };
    for (let i = 0; i < n; i++)
      m.bar(p(i), p(i + 1), size * 0.075, size * 0.075, "#ffc72c", 6);
  }
}

function parasol(m: Prop, x: number, z: number, color: string, r = 1.3) {
  m.bar([x, 0, z], [x, 2.3, z], 0.04, 0.04, "#d9dbdb", 5);
  m.bar([x, 2.15, z], [x, 2.75, z], r, 0.06, color, 8);
}

function mcdonalds({ data, at, nav, signs, paving }: Works) {
  const site = new Site(data, at, "as-mcdonalds");
  const DARK = "#3b3a37",
    WOOD = "#a9744a",
    GOLD = "#ffc72c",
    GREEN = "#2f5a44";
  for (const w of site.walls()) {
    const L = w.length;
    w.slab([-0.1, L + 0.1, 4.5, 5.75], 0.3, DARK, "plain");
    w.slab([-0.1, L + 0.1, 4.42, 4.52], 0.34, GOLD);
    w.slab([0, L, 0, 0.45], 0.08, "#7d7a73");
    // Glazing with timber slats between.
    const n = Math.max(2, Math.round(L / 3.6));
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i * L) / n + 0.25, ((i + 1) * L) / n - 0.25];
      if (i % 3 === 2)
        for (let t = a; t < b; t += 0.3)
          w.slab([t, t + 0.18, 0.45, 4.4], 0.1, WOOD);
      else {
        w.slab([a, b, 0.5, 3.6], 0.07, "#22262a");
        w.panel("detail", [a + 0.1, b - 0.1, 0.65, 3.5], 0.09, "#5b7681");
        w.slab([(a + b) / 2 - 0.04, (a + b) / 2 + 0.04, 0.5, 3.6], 0.12, DARK);
      }
    }
  }
  const north = site.wall([9864, 4231.7]),
    east = site.wall([9877, 4240.6]),
    south = site.wall([9861, 4245.4]);
  for (const [w, t] of [
    [north, north.length * 0.4],
    [east, east.length / 2],
    [south, south.length / 2],
  ] as [Wall, number][]) {
    signs.add(
      "McDonald's",
      w,
      t,
      4.72,
      6,
      site.floor,
      DARK,
      0.33,
      0.8,
      "#ffffff",
    );
    goldenArches(onWall(w, t + 4.3, 0.42), 4.65, 0, 1.4);
  }
  // Doors towards the car park, under a red canopy.
  const t = north.length * 0.86;
  north.slab([t - 1.1, t + 1.1, 0, 2.7], 0.16, "#8fa9b2");
  north.slab([t - 0.05, t + 0.05, 0, 2.7], 0.2, DARK);
  north.slab([t - 1.9, t + 1.9, 2.95, 3.25], 1.8, "#c4302b", "plain");
  // Drive-through windows along the southern lane.
  for (const [k, text] of [
    [0.3, "ORDINA"],
    [0.68, "RITIRA"],
  ] as const) {
    const u = south.length * k;
    south.slab([u - 1.2, u + 1.2, 0.4, 3], 0.7, DARK, "plain");
    south.panel("detail", [u - 0.8, u + 0.8, 1.1, 2.3], 0.72, "#a9c3cb");
    signs.add(text, south, u, 2.45, 1.8, site.floor, GOLD, 0.73, 0.38);
  }
  // Rooftop units and panels.
  const roof = onWall(south, south.length / 2);
  for (const [x, z, w, d] of [
    [-9, -4, 2.6, 1.8],
    [-6, -8, 2, 2],
    [-2, -5, 3.4, 1.6],
    [2, -9, 1.6, 1.6],
  ])
    roof.box(x, 5.4, z, w, 1.1, d, "#c9cbc8");
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      roof.box(6 + i * 2.4, 5.55, -3 - j * 3.2, 2.2, 0.1, 2.6, "#2c3f5e");
  goldenArches(roof, 5.75, -2.2, 2.4);

  // Tables under dark green parasols.
  const centre: Point = [9884, 4243];
  const patio = new Prop(at(centre), centre, 0.15, "detail");
  patio.slab(
    [
      [-5, -0.15],
      [5.4, -0.15],
      [5.4, 0.05],
      [-5, 0.05],
    ],
    -8,
    8,
    "#c98f62",
  );
  for (const [x, z] of [
    [-2, -5.5],
    [2.5, -5.5],
    [0.2, -1.5],
    [-2, 3],
    [2.5, 3],
  ]) {
    parasol(patio, x, z, GREEN, 1.6);
    patio.bar([x, 0.68, z], [x, 0.75, z], 0.6, 0.6, "#e9e4d6", 10);
    for (const k of [-1, 1])
      patio.box(x + k * 0.95, 0, z, 0.42, 0.45, 0.42, "#6b4f3a");
    nav.addObstacle(patio.spot(x, z), 0.6);
  }
  const bays = (a: Point, b: Point, depth: number, side: number) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d: Point = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (let s = 0; s <= L; s += 2.5) {
      const p: Point = [a[0] + d[0] * s, a[1] + d[1] * s];
      paving.marks.ribbon(
        [p, [p[0] - d[1] * depth * side, p[1] + d[0] * depth * side]],
        0.12,
        "#f1efe8",
        false,
      );
    }
  };
  bays([9873.6, 4199], [9883.8, 4200.4], 5, 1);
  bays([9873, 4204], [9883.2, 4205.4], 5, 1);
  bays([9896.3, 4204], [9898.6, 4221], 4.6, 1);
  bays([9864, 4214.6], [9886, 4217.8], 4.4, 1);
  bays([9897.5, 4238], [9897.5, 4249], 4.4, 1);
  // Crossing from the car park to the doors.
  for (let i = 0; i < 6; i++)
    paving.marks.ribbon(
      [
        [9873 + i * 0.95, 4220.6 + i * 0.13],
        [9872.4 + i * 0.95, 4225.4 + i * 0.13],
      ],
      0.45,
      "#f1efe8",
      false,
    );

  // Menu of the drive-through, and the tall sign by the road.
  const menu: Point = [9836.4, 4231];
  const board = new Prop(at(menu), menu, -1.1, "detail");
  board.box(0, 0, 0, 2.6, 2.3, 0.25, DARK);
  for (const x of [-0.85, 0, 0.85])
    board.box(x, 0.8, 0.02, 0.76, 1.3, 0.25, "#f3e9cf");
  board.box(0, 2.3, 0, 2.7, 0.25, 0.4, GOLD);
  nav.addObstacle(menu, 1);
  const p = (
    [
      [9902.4, 4235],
      [9901.8, 4226],
      [9886.5, 4229.3],
    ] as Point[]
  ).find((q) => nav.isFree(q, 0.7) && nav.roadClearance(q) > 0.5);
  if (p) {
    const pole = new Prop(at(p), p, Math.PI / 2);
    pole.box(0, -0.3, 0, 0.55, 9.6, 0.55, "#55585a");
    pole.box(0, 9, 0, 3.4, 3.2, 0.5, "#c4231f");
    goldenArches(pole, 9.45, 0.32, 2.2);
    goldenArches(pole, 9.45, -0.32, 2.2);
    pole.box(0, 7.7, 0, 2.6, 1, 0.4, DARK);
    for (const k of [-1, 1]) {
      const lift = elevation(p);
      const w = facing(
        pole.spot(-1.3, k * 0.2),
        pole.spot(1.3, k * 0.2),
        pole.spot(0, k * 5),
        at(p, lift),
      );
      signs.add("McDrive", w, 1.3, 7.9, 2.3, lift, DARK, 0.03, 0.62, GOLD);
    }
    nav.addObstacle(p, 0.5);
  }
}

const BIG: Point[] = [
  [10074.1, 4171.1],
  [10074.3, 4150.3],
  [10025.6, 4149.9],
  [10025.5, 4170.7],
  [10074.1, 4171.1],
];
const SMALL: Point[] = [
  [10081, 4139.9],
  [10081.1, 4129.9],
  [10075.1, 4129.8],
  [10075, 4139.8],
  [10081, 4139.9],
];
const LAGOON: Point[] = [
  [10090.3, 4172.2],
  [10090, 4171.1],
  [10090.1, 4170],
  [10092.5, 4157],
  [10093.2, 4155.1],
  [10094.5, 4153.5],
  [10096.2, 4152.4],
  [10098.1, 4151.8],
  [10100.2, 4151.8],
  [10108.8, 4152.6],
  [10110.8, 4153.2],
  [10112.5, 4154.4],
  [10113.7, 4155.9],
  [10114.5, 4157.8],
  [10114.6, 4159.9],
  [10114.2, 4161.9],
  [10113.2, 4163.6],
  [10105.6, 4170.9],
  [10104.8, 4171.5],
  [10104, 4171.6],
  [10103.4, 4171.4],
  [10103, 4170.8],
  [10102.4, 4169.4],
  [10101.2, 4168.9],
  [10100.2, 4169.8],
  [10099.6, 4171.5],
  [10098.5, 4173],
  [10096.8, 4174.1],
  [10094.9, 4174.5],
  [10092.7, 4174.5],
  [10091.7, 4174],
  [10090.8, 4173.2],
  [10090.3, 4172.2],
];

/** Water level with a pale border; returns the height of the border. */
function pool(at: At, outline: Point[], water: string): number {
  const ring = oriented(outline);
  const top = Math.max(...ring.map(elevation)) + 0.12;
  const n = ring.length - 1;
  const out = ring.slice(0, n).map((b, i): Point => {
    const [a, c] = [ring[(i + n - 1) % n], ring[i + 1]];
    const normal = (p: Point, q: Point): Point => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    };
    const [u, v] = [normal(a, b), normal(b, c)];
    const s: Point = [u[0] + v[0], u[1] + v[1]];
    const k = 1.6 / (s[0] ** 2 + s[1] ** 2 || 1);
    return [b[0] + s[0] * k, b[1] + s[1] * k];
  });
  const layers = at(ring[0], top);
  layers.plain.cap([ring], -0.06, water);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b, c, d] = [ring[i], ring[i + 1], out[j], out[i]];
    layers.plain.quad(
      [d[0], 0, d[1]],
      [c[0], 0, c[1]],
      [b[0], 0, b[1]],
      [a[0], 0, a[1]],
      "#efece2",
    );
    new Wall(d, c, layers).panel(
      "plain",
      [0, Math.hypot(c[0] - d[0], c[1] - d[1]), -0.6, 0],
      0,
      "#d5d0c4",
    );
  }
  return top;
}

const WHITE = "#eeeeea",
  GLASS = "#4b6975";
function schiantarelli({ data, at, nav, signs }: Works) {
  // Lanes, floats and starting blocks.
  const top = pool(at, BIG, "#41b6d9");
  let m = new Prop(at(BIG[0], top), [10050, 4160.5], 0.008, "detail");
  for (let i = 1; i < 8; i++)
    for (let x = -24; x < 24; x += 2)
      m.box(
        x + 1,
        -0.05,
        -10.4 + i * 2.6,
        1.9,
        0.05,
        0.12,
        (x / 2) % 2 ? "#e9e6dd" : "#d8453a",
      );
  for (let i = 0; i < 8; i++) {
    m.box(-25, 0, -9.1 + i * 2.6, 0.7, 0.6, 0.7, "#f6f5f0", 0.05);
    m.box(-25, 0.6, -9.1 + i * 2.6, 0.72, 0.06, 0.72, "#2b6fae");
  }
  pool(at, SMALL, "#7fd3e4");
  const shallow = pool(at, LAGOON, "#8edbe6");
  m = new Prop(at(LAGOON[0], shallow), [10104, 4161], 0, "detail");
  m.bar([0, -0.1, 0], [0, 2.2, 0], 0.12, 0.12, "#e9e6dd", 8);
  m.bar([0, 2.1, 0], [0, 2.9, 0], 1.6, 0.1, "#e8b62e", 10);

  // Yellow slide winding down from its tower.
  const tower: Point = [10033.5, 4196];
  m = new Prop(at(tower), tower, 0);
  for (const x of [-1.1, 1.1])
    for (const z of [-1.1, 1.1])
      m.bar([x, 0, z], [x, 6.8, z], 0.1, 0.1, "#dfe3e2", 6);
  m.box(0, 5.6, 0, 2.6, 0.18, 2.6, "#4d86b0");
  m.bar([0, 6.8, 0], [0, 7.9, 0], 2, 0.1, "#e8b62e", 4);
  for (let i = 0; i < 14; i++)
    m.box(2 + i * 0.32, 5.5 - i * 0.41, 0, 0.36, 0.1, 1, "#b9bfbf");
  nav.addObstacle(tower, 1.6);
  const bends: Point[] = [
    [0, -1.4],
    [-1.6, -4.4],
    [-0.4, -7.4],
    [4.2, -7.8],
    [7.6, -8.6],
    [8.6, -11.4],
    [6.6, -13.8],
    [2.6, -13.8],
    [-1.2, -14.6],
    [-3.2, -17.4],
    [-3.4, -20.6],
    [-3.4, -24.2],
  ];
  const path = bends.map(([x, z], i): V3 => [
    x,
    5.7 - (5.1 * i) / (bends.length - 1),
    z,
  ]);
  // Softer corners: midpoints joined through the bends.
  const smooth: V3[] = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const mid = (a: V3, b: V3) => a.map((v, j) => (v + b[j]) / 2) as V3;
    const [a, b] = [mid(path[i - 1], path[i]), mid(path[i], path[i + 1])];
    for (let k = 0; k < 5; k++) {
      const u = k / 5;
      smooth.push(
        a.map(
          (v, j) =>
            v * (1 - u) ** 2 + 2 * u * (1 - u) * path[i][j] + b[j] * u ** 2,
        ) as V3,
      );
    }
  }
  smooth.push(path[path.length - 1]);
  for (let i = 1; i < smooth.length; i++)
    m.bar(smooth[i - 1], smooth[i], 0.62, 0.62, "#f0be2c", 8);
  for (const [x, y, z] of path.slice(1, -2)) {
    m.bar([x, 0, z], [x, y - 0.5, z], 0.09, 0.09, "#dfe3e2", 6);
    nav.addObstacle(m.spot(x, z), 0.15);
  }

  // Loungers and parasols on the lawn.
  const colors = ["#2f7fb8", "#e8b62e", "#d8453a", "#f0ede4"];
  const spots: Point[] = [];
  for (let x = 10046; x < 10074; x += 4.6) spots.push([x, 4177.5], [x, 4182]);
  for (let z = 4150; z < 4182; z += 5) spots.push([10119.5, z], [10124, z + 2]);
  spots.forEach((p, i) => {
    if (!nav.isFree(p, 1.4)) return;
    const l = new Prop(at(p), p, Math.PI + 0.05, "detail");
    parasol(l, 0, 0, colors[i % 4]);
    for (const k of [-0.85, 0.85]) {
      l.box(k, 0.22, 0.2, 0.62, 0.08, 1.5, "#f4f2ea");
      l.slab(
        [
          [k - 0.31, 0.28],
          [k + 0.31, 0.28],
          [k + 0.31, 0.8],
          [k - 0.31, 0.8],
        ],
        -0.62,
        -0.55,
        "#f4f2ea",
      );
    }
    nav.addObstacle(p, 0.2);
  });
  const guard: Point = [10050, 4175];
  if (nav.isFree(guard, 0.6)) {
    const g = new Prop(at(guard), guard, Math.PI, "detail");
    for (const x of [-0.4, 0.4])
      g.bar([x * 1.4, 0, 0.4], [x, 1.8, 0], 0.05, 0.05, "#f4f2ea", 5);
    g.box(0, 1.7, 0, 0.9, 0.1, 0.7, "#d8453a");
    g.box(0, 1.8, -0.32, 0.9, 0.7, 0.08, "#d8453a");
    nav.addObstacle(guard, 0.5);
  }

  // Indoor pools: white blocks with long glazed fronts.
  for (const id of ["as-v8085", "as-v7014"]) {
    const site = new Site(data, at, id);
    const high = id === "as-v8085" ? 11 : 6.4;
    for (const w of site.walls()) {
      w.slab([-0.1, w.length + 0.1, high - 0.7, high + 0.15], 0.15, "#d4d8d9");
      if (w.length < 4) continue;
      const n = Math.max(1, Math.round(w.length / 3));
      const y0 = id === "as-v8085" ? 7 : 0.4,
        y1 = high - 1.1;
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i * w.length) / n + 0.1, ((i + 1) * w.length) / n];
        if (nav.heightAt(w.point((a + b) / 2, 0.5)) > y0 + 1) continue;
        w.slab([a, b - 0.1, y0, y1], 0.07, GLASS);
        w.slab([a - 0.1, a, y0, y1], 0.14, "#dfe3e2");
      }
      w.slab(
        [0, w.length, (y0 + y1) / 2, (y0 + y1) / 2 + 0.1],
        0.12,
        "#dfe3e2",
      );
    }
    const w = site.wall(id === "as-v8085" ? [10010.7, 4104] : [10039, 4135]);
    signs.add(
      id === "as-v8085" ? "PISCINE SCHIANTARELLI" : "CENTRO SPORTIVO",
      w,
      w.length / 2,
      high - 0.62,
      w.length - 2,
      site.floor,
      "#1f6fa8",
      0.18,
      0.8,
      "#ffffff",
    );
  }

  // Pressurised domes over the tennis courts.
  for (const x of [10043.6, 10063.2]) {
    const p: Point = [x, 4056.5];
    if (!nav.isFree(p, 1)) continue;
    const d = new Prop(at(p), p, 0.03);
    const [half, deep, high, n] = [8.8, 18.5, 7.4, 10];
    const arc = (i: number, k: number): [number, number] => {
      const a = Math.PI * (1 - i / n);
      return [Math.cos(a) * half * k, Math.sin(a) ** 0.8 * high * k];
    };
    const rows: [number, number][] = [
      [-deep, 0.62],
      [-deep + 3.4, 1],
      [deep - 3.4, 1],
      [deep, 0.62],
    ];
    const layers = at(p);
    for (let r = 1; r < rows.length; r++)
      for (let i = 0; i < n; i++) {
        const [[z0, k0], [z1, k1]] = [rows[r - 1], rows[r]];
        const v = (i: number, z: number, k: number) => {
          const [u, y] = arc(i, k);
          return d.at([u, y, z]);
        };
        layers.plain.quad(
          v(i + 1, z1, k1),
          v(i + 1, z0, k0),
          v(i, z0, k0),
          v(i, z1, k1),
          i % 2 ? "#f0f0ea" : "#e6e7e2",
        );
      }
    for (const [z, k] of [rows[0], rows[3]]) {
      const fan = Array.from({ length: n + 1 }, (_, i) => arc(n - i, k));
      d.slab(fan, z < 0 ? z : z - 0.05, z < 0 ? z + 0.05 : z, "#e2e4df");
    }
    d.box(0, 0, deep + 0.6, 2, 2.4, 1.4, "#c9cdcc");
    const corner = (u: number, z: number) => d.spot(u * half, z * deep);
    const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    ring.forEach((a, i) => nav.addWall(a, ring[(i + 1) % 4]));
  }
}

const GROUNDS: Point[] = [
  [9139.5, 3580.9],
  [9159.4, 3530.6],
  [9169.6, 3511.9],
  [9179.1, 3501.1],
  [9194.8, 3489.3],
  [9208.9, 3482.6],
  [9219.7, 3478.7],
  [9229.4, 3476.2],
  [9238.5, 3474.6],
  [9250.9, 3474.5],
  [9295.3, 3477.7],
  [9298.6, 3482.6],
  [9298.5, 3541.7],
];
function redCross(m: Prop, x: number, y: number, z: number, s: number) {
  m.box(x, y, z, s * 1.5, s * 1.5, 0.06, "#ffffff");
  m.box(x, y + s * 0.25, z + 0.03, s * 0.34, s, 0.06, "#c8281e");
  m.box(x, y + s * 0.58, z + 0.03, s, s * 0.34, 0.06, "#c8281e");
}
function hospital({ data, at, nav, signs, paving }: Works) {
  const PALE = "#f1ede4",
    LOUVRE = "#a04a36";
  const floors = (height: number) => {
    const rows = [];
    for (let y = 1.1; y + 1.8 < height - 0.8; y += 3.4)
      rows.push({
        y,
        w: 1.7,
        h: 1.6,
        pane: {
          frame: PALE,
          roller: [0.35, LOUVRE] as [number, string],
          border: 0.1,
        },
      });
    return rows;
  };
  // Modern wings with a white top storey band.
  for (const [id, height] of [
    ["as-v7544", 14.2],
    ["as-v4135", 16],
    ["as-v5280", 10.8],
    ["as-v1254", 8.7],
    ["as-v5357", 4.7],
    ["as-v2077", 4.5],
    ["as-v149", 10.7],
  ] as [string, number][])
    dress(new Site(data, at, id), nav, {
      pitch: 3.1,
      rows: floors(height),
      bands: [
        [0, 0.6, 0.08, "#9c958a"],
        [height - 0.8, height + 0.1, 0.12, PALE],
      ],
    });
  // The nineteenth-century wing on the square.
  for (const [id, height] of [
    ["as-v5247", 10.6],
    ["as-v6082", 8.4],
  ] as [string, number][])
    dress(new Site(data, at, id), nav, {
      pitch: 3.6,
      rows: [1.2, 5.6].map((y) => ({
        y,
        w: 1.15,
        h: 2.1,
        pane: { frame: PALE, leaves: "#6d7f6a" },
      })),
      bands: [
        [0, 0.9, 0.1, "#bdb5a4"],
        [4.5, 4.8, 0.14, PALE],
        [height - 0.5, height - 0.1, 0.4, PALE],
      ],
      ends: { width: 0.7, color: PALE, top: height - 0.5 },
    });
  const old = new Site(data, at, "as-v5247");
  const front = old.wall([9228, 3589.3]),
    c = front.length / 2;
  front.slab([c - 2.4, c + 2.4, 0, 4.4], 0.5, PALE, "plain");
  front.opening("portal", c, 0, 2.4, 3.8, 0, 0.55);
  signs.add(
    "OSPEDALE DI ASOLA",
    front,
    c,
    9.1,
    11,
    old.floor,
    PALE,
    0.14,
    0.85,
  );
  const door = onWall(front, c, 0.6);
  for (const k of [-4.2, 4.2]) door.flag(k, 1.2, 6);

  // Emergency department, below its white canopy.
  const er = new Site(data, at, "as-v5357");
  const gate = er.wall([9222.1, 3488.6]),
    g = gate.length / 2;
  gate.slab([g - 2, g + 2, 0, 2.8], 0.14, "#7f9ea9");
  gate.slab([g - 0.05, g + 0.05, 0, 2.8], 0.18, PALE);
  gate.slab([g - 3, g + 3, 2.95, 3.2], 2.4, PALE, "plain");
  gate.slab([0.2, gate.length - 0.2, 3.7, 4.85], 0.2, "#c8281e", "plain");
  signs.add(
    "PRONTO SOCCORSO",
    gate,
    g,
    3.85,
    gate.length - 1,
    er.floor,
    "#c8281e",
    0.23,
    0.85,
    "#ffffff",
  );
  redCross(onWall(gate, 1.4, 0.2), 0, 4.95, 0, 1);
  const tower = new Site(data, at, "as-v4135");
  const high = tower.wall([9221.6, 3519.7]);
  redCross(onWall(high, high.length / 2, 0.2), 0, 13.4, 0, 1.6);
  const wing = new Site(data, at, "as-v7544");
  const north = wing.wall([9196, 3516.4]);
  signs.add(
    "OSPEDALE",
    north,
    north.length / 2,
    13.45,
    9,
    wing.floor,
    PALE,
    0.15,
    0.75,
    "#2b5c93",
  );
  // Big H on the asphalt, for the ambulances.
  for (const line of [
    [
      [9240, 3488.5],
      [9240, 3493],
    ],
    [
      [9243, 3488.5],
      [9243, 3493],
    ],
    [
      [9240, 3490.8],
      [9243, 3490.8],
    ],
  ] as Point[][])
    paving.marks.ribbon(line, 0.4, "#f1efe8", false);

  // Railing along the avenue, open at the driveway.
  for (let i = 1; i < GROUNDS.length; i++) {
    const line = [GROUNDS[i - 1], GROUNDS[i]];
    const [a, b] = line;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const clear = Array.from({ length: Math.ceil(l) + 1 }, (_, k): Point => {
      const t = Math.min(1, k / l);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }).every((p) => nav.isFree(p, 0.15) && nav.roadClearance(p) > 0.8);
    if (clear)
      fence(at, nav, line, {
        height: 1.1,
        post: "#6f8a80",
        bars: ["#6f8a80"],
        base: { height: 0.45, color: "#c9c4b8", cap: "#d9d5ca" },
      });
  }
}

const ROAD_SIDE = Math.atan2(-0.584, -0.812),
  WEST = Math.atan2(-0.999, 0.046);
function fuel({ data, at, nav, signs, fuel: pumps }: Works) {
  const B = {
    name: "B-PETROL",
    heading: ROAD_SIDE,
    fascia: "#f4f4f0",
    stripe: "#1f5fae",
    ink: "#1f5fae",
    pump: "#1f5fae",
    board: "#1f5fae",
  };
  station(
    {
      ...B,
      centre: [7408.6, 5208],
      width: 8.9,
      depth: 18,
      height: 5.2,
      islands: [
        { z: 4.6, pumps: [-1.6, 1.6] },
        { z: -3.4, pumps: [-1.6, 1.6] },
      ],
      pillars: [
        [0, 4.6],
        [0, -3.4],
      ],
      sign: [7390, 5199.5],
    },
    at,
    nav,
    signs,
    pumps,
  );
  station(
    {
      ...B,
      centre: [7399.6, 5219.6],
      width: 8.3,
      depth: 8.3,
      height: 5.2,
      islands: [{ z: 0, pumps: [-1.7, 1.7] }],
      pillars: [[0, 0]],
      sign: null,
    },
    at,
    nav,
    signs,
    pumps,
  );
  // Lower roof joining the pumps to the bar.
  const p: Point = [7415.3, 5203.1];
  new Prop(at(p), p, ROAD_SIDE).box(0, 3.9, 0, 8, 0.4, 5.6, "#f4f4f0");
  const bar = new Site(data, at, "as-v1815");
  const w = bar.wall([7420.5, 5203.4]);
  w.slab([0, w.length, 3.9, 4.9], 0.25, "#1f5fae", "plain");
  signs.add(
    "BAR",
    w,
    w.length / 2,
    4.05,
    5,
    bar.floor,
    "#1f5fae",
    0.28,
    0.7,
    "#ffffff",
  );
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) * w.length) / n;
    pane(w, [t, i === 2 ? 0.1 : 0.7, 1.9, i === 2 ? 2.7 : 2.1], {
      frame: "#d9dcdb",
    });
  }
  // Workshop hut at the back of the yard.
  const hut: Point = [7389.9, 5232.8];
  if (nav.isFree(hut, 2.5)) {
    const m = new Prop(at(hut), hut, ROAD_SIDE);
    m.box(0, -0.2, 0, 4, 2.9, 7.6, "#d8d2c3");
    m.box(0, 2.7, 0, 4.4, 0.2, 8, "#a39c90");
    m.box(0, 0, 3.82, 1, 2.1, 0.06, "#5d6a6e");
    nav.addStand([
      m.spot(-2, -3.8),
      m.spot(2, -3.8),
      m.spot(2, 3.8),
      m.spot(-2, 3.8),
      m.spot(-2, -3.8),
    ]);
  }

  const EH = {
    name: "EH24",
    heading: WEST,
    fascia: "#f4f4f0",
    stripe: "#2c8c4f",
    ink: "#1f6b3b",
    pump: "#2c8c4f",
    board: "#2c8c4f",
  };
  station(
    {
      ...EH,
      centre: [9684.8, 2499],
      width: 12.4,
      depth: 15.4,
      height: 5.4,
      islands: [
        { z: 4.6, pumps: [-3, 0, 3] },
        { z: -4.6, pumps: [-3, 0, 3] },
      ],
      pillars: [
        [-4.6, 4.6],
        [4.6, 4.6],
        [-4.6, -4.6],
        [4.6, -4.6],
      ],
      sign: [9675.2, 2536],
    },
    at,
    nav,
    signs,
    pumps,
  );
  station(
    {
      ...EH,
      name: "GPL",
      centre: [9699.4, 2500.6],
      width: 8.2,
      depth: 7,
      height: 4.8,
      islands: [{ z: 0, pumps: [-1.7, 1.7] }],
      pillars: [[0, 0]],
      sign: null,
    },
    at,
    nav,
    signs,
    pumps,
  );
  station(
    {
      name: "Eni",
      centre: [9892.8, 4418.7],
      heading: WEST + Math.PI,
      width: 9.6,
      depth: 15.8,
      height: 5,
      fascia: "#f4c21b",
      stripe: "#f4f4f0",
      ink: "#26323a",
      pump: "#f4c21b",
      board: "#f4c21b",
      islands: [
        { z: 3.6, pumps: [-1.7, 1.7] },
        { z: -3.6, pumps: [-1.7, 1.7] },
      ],
      pillars: [
        [0, 3.6],
        [0, -3.6],
      ],
      sign: [9902.6, 4404.5],
    },
    at,
    nav,
    signs,
    pumps,
  );
  // Car wash, open at both ends.
  const q: Point = [9693.6, 2479.4];
  const m = new Prop(at(q), q, WEST + Math.PI / 2);
  m.box(0, 3.4, 0, 6.6, 0.5, 10.5, WHITE);
  m.box(0, 3.9, 0, 2.2, 0.9, 1.8, "#b9bfbf");
  for (const x of [-3.15, 3.15]) {
    m.box(x, -0.2, 0, 0.25, 3.7, 10.3, WHITE);
    nav.addWall(m.spot(x, -5.1), m.spot(x, 5.1));
  }
  for (const x of [-1.7, 1.7])
    m.bar([x, 0, 0], [x, 2.7, 0], 0.55, 0.55, "#2f6fb2", 10);
  m.bar([-1.6, 2.9, 0.9], [1.6, 2.9, 0.9], 0.45, 0.45, "#c8443a", 10);
  for (const x of [-1.7, 1.7]) nav.addObstacle(m.spot(x, 0), 0.55);
  const lift = elevation(q),
    layers = at(q, lift);
  for (const k of [-1, 1]) {
    const face = facing(
      m.spot(-3.3, k * 5.25),
      m.spot(3.3, k * 5.25),
      m.spot(0, k * 9),
      layers,
    );
    signs.add(
      "AUTOLAVAGGIO",
      face,
      3.3,
      3.45,
      5.5,
      lift,
      "#f4f4f0",
      0.03,
      0.42,
      "#1f6fa8",
    );
  }
}

/** Boarding islands between the lanes of Piazzale Forchini. */
const BOARDING: [Point, Point][] = [
  [
    [9097, 3532.8],
    [9120, 3542.2],
  ],
  [
    [9095, 3541.2],
    [9118.5, 3549.5],
  ],
];
function busStation({ at, nav, signs, paving }: Works) {
  const BLUE = "#1f5fa8";
  BOARDING.forEach(([a, b], row) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const c: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const lift = elevation(c);
    // Seen from the lane south of it.
    const m = new Prop(at(c, lift), c, Math.atan2(a[1] - b[1], b[0] - a[0]));
    m.box(0, -0.4, 0, L, 0.55, 2.2, "#c9c5ba");
    m.box(0, 0.15, 1.02, L, 0.02, 0.16, "#e8c53a");
    m.box(0, 0.15, -1.02, L, 0.02, 0.16, "#e8c53a");
    const roof = L * 0.7;
    m.box(0, 3, 0, roof, 0.16, 2.9, "#e9ebe8");
    m.box(0, 2.94, 0, roof + 0.1, 0.3, 3, BLUE);
    for (let i = 0; i <= 4; i++) {
      const x = (i / 4 - 0.5) * (roof - 0.6);
      m.box(x, 0.1, 0, 0.14, 2.9, 0.14, "#8c9290");
      nav.addObstacle(m.spot(x, 0), 0.12);
      if (i === 4) continue;
      const u = x + (roof - 0.6) / 8;
      m.box(u, 0.5, 0, 2, 0.08, 0.5, "#7a5a3f");
      for (const k of [-0.8, 0.8])
        m.box(u + k, 0.1, 0, 0.07, 0.42, 0.4, "#55585a");
      m.box(u, 1.2, 0, 2.6, 1.2, 0.05, "#b5cdd4");
    }
    for (const k of [-1, 1]) {
      const w = facing(
        m.spot(-roof / 2, k * 1.5),
        m.spot(roof / 2, k * 1.5),
        m.spot(0, k * 6),
        at(c, lift),
      );
      signs.add(
        "AUTOSTAZIONE",
        w,
        w.length / 2,
        2.95,
        6,
        lift,
        BLUE,
        0.04,
        0.28,
        "#ffffff",
      );
    }
    // Stop poles, one a bay.
    for (const [i, x] of [-L / 2 + 0.6, 0.4, L / 2 - 0.6].entries()) {
      m.bar([x, 0.1, 0.8], [x, 2.7, 0.8], 0.04, 0.04, "#8c9290", 6);
      m.box(x, 2, 0.8, 0.5, 0.65, 0.05, "#f2d23a");
      m.box(x, 2.12, 0.84, 0.3, 0.3, 0.04, BLUE);
      m.box(x, 1.1, 0.8, 0.42, 0.6, 0.04, "#f4f2ea");
      if (row === 0 && i === 1) nav.addObstacle(m.spot(x, 0.8), 0.1);
    }
  });
  const p = (
    [
      [9132.5, 3551.5],
      [9134, 3541.5],
      [9131.5, 3559],
    ] as Point[]
  ).find((q) => nav.isFree(q, 0.6));
  if (p)
    totem(p, 0.38, at, nav, signs, {
      height: 5.4,
      text: "AUTOSTAZIONE",
      board: BLUE,
      base: "#eceeec",
      note: "ASOLA",
    });
  // Faint bays of the car park beyond.
  for (let i = 0; i < 12; i++) {
    const z: Point = [9042 + i * 2.6, 3528.5 + i * 1.02];
    paving.marks.ribbon([z, [z[0] + 1.8, z[1] - 4.6]], 0.12, "#d9d7cf", false);
  }
}

/** Water tower on one stem; aviation colours on top unless told otherwise. */
export function mushroom(
  at: At,
  nav: Navigation,
  p: Point,
  cone = ["#d5553a", "#f0ede4"],
  tones = ["#bdb9ae", "#cfccc2", "#d9d6cc", "#e6e3da"],
) {
  const m = new Prop(at(p), p, 0);
  m.bar([0, -0.5, 0], [0, 1, 0], 2.6, 2.3, tones[0], 14);
  m.bar([0, 1, 0], [0, 18.5, 0], 1.7, 1.5, tones[1], 14);
  m.bar([0, 18.5, 0], [0, 22.6, 0], 1.6, 6.9, tones[2], 24);
  m.bar([0, 22.6, 0], [0, 24.6, 0], 7, 7, tones[3], 24);
  const n = 16,
    layers = at(p);
  const rim = (k: number): V3 => {
    const a = (k / n) * Math.PI * 2;
    return [p[0] + Math.sin(a) * 7.1, 24.6, p[1] + Math.cos(a) * 7.1];
  };
  for (let i = 0; i < n; i++)
    layers.plain.tri(
      rim(i),
      rim(i + 1),
      [p[0], 26.9, p[1]],
      cone[i % cone.length],
    );
  m.bar([0, 26.6, 0], [0, 29.5, 0], 0.07, 0.04, "#8c9290", 6);
  m.box(0, 0, 2.25, 1, 2.2, 0.3, "#55686e");
  nav.addObstacle(p, 2.6);
}

/** Mushroom towers of the waterworks, and the older one on a frame. */
export const TOWERS: { p: Point; kind: "mushroom" | "frame" }[] = [
  { p: [8376, 3648], kind: "mushroom" },
  { p: [12927, 683], kind: "mushroom" },
  { p: [9379.5, 3413], kind: "frame" },
];
function waterTowers({ at, nav }: Works) {
  const CONCRETE = "#cfccc2";
  for (const { p, kind } of TOWERS) {
    const m = new Prop(at(p), p, 0);
    if (kind === "frame") {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const [a, b] = [i, i + 1].map((k): Point => [
          Math.sin((k / n) * Math.PI * 2) * 3.7,
          Math.cos((k / n) * Math.PI * 2) * 3.7,
        ]);
        m.bar([a[0], -0.5, a[1]], [a[0], 17, a[1]], 0.3, 0.26, CONCRETE, 6);
        for (const y of [5.4, 11])
          m.bar([a[0], y, a[1]], [b[0], y, b[1]], 0.2, 0.2, CONCRETE, 5);
        nav.addObstacle(m.spot(...a), 0.32);
      }
      m.bar([0, -0.5, 0], [0, 17, 0], 0.7, 0.7, "#bdb9ae", 10);
      m.bar([0, 16.6, 0], [0, 17.8, 0], 3.7, 4.5, CONCRETE, 20);
      m.bar([0, 17.8, 0], [0, 23, 0], 4.5, 4.5, "#e6e4dc", 20);
      m.bar([0, 23, 0], [0, 23.4, 0], 4.8, 4.8, CONCRETE, 20);
      m.bar([0, 23.4, 0], [0, 25, 0], 4.5, 0.4, "#b9b6ac", 20);
      nav.addObstacle(p, 0.8);
      continue;
    }
    mushroom(at, nav, p);
    const yard: Point[] = [
      [p[0] - 11, p[1] - 6.5],
      [p[0] + 11, p[1] - 6.5],
      [p[0] + 11, p[1] + 7],
      [p[0] - 11, p[1] + 7],
      [p[0] - 11, p[1] - 6.5],
    ];
    if (yard.every((q) => nav.isFree(q, 0.2) && nav.roadClearance(q) > 1))
      fence(at, nav, yard, {
        height: 1.7,
        post: "#7d8788",
        bars: ["#6f8a80"],
        net: true,
        pitch: 2.8,
      });
  }
}

/** Paving around the corner of the entrance, by the lawn. */
const PORCH: Feature = {
  id: "as-giani-porch",
  kind: "surface",
  tags: { surface: "pavement", tint: "#c9c4b8" },
  polygons: [
    [
      [
        [8007.3, 3373.5],
        [8003.4, 3372.2],
        [7995.2, 3397.4],
        [8031.9, 3411],
        [8033.1, 3407.9],
        [7999.4, 3395.7],
        [8007.3, 3373.5],
      ],
    ],
  ],
};
/** Funeral home by the roundabout: grey storey on a white overhang. */
function giani({ data, at, nav, signs }: Works) {
  const PLASTER = "#efeeea",
    GREY = "#a5a3a0",
    FRAME = "#2b2c2e",
    GLASS = "#5b7482";
  const site = new Site(data, at, "as-v272");
  const west = site.wall([8003.5, 3384.5]),
    south = site.wall([8016, 3402]);
  for (const w of site.walls()) {
    if (w.length < 6) continue;
    const front = w.a === west.a || w.a === south.a || w.length > 20;
    w.slab([0, w.length, 5.2, 8.7], 0.05, GREY, "plain");
    w.slab([-0.1, w.length + 0.1, 8.7, 9], 0.14, "#4a4b4d");
    w.slab([0, w.length, 3.3, 5.2], front ? 1.5 : 0.1, PLASTER, "plain");
    if (!front) continue;
    w.slab([0, w.length, 5.2, 5.32], 1.56, "#4a4b4d");
    // Ribbon windows in groups, up under the roof.
    const n = Math.max(1, Math.round(w.length / 11));
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i * w.length) / n + 0.9, ((i + 1) * w.length) / n - 0.9];
      w.slab([a, b, 6, 7.4], 0.12, FRAME);
      const panes = Math.round((b - a) / 1.25);
      for (let k = 0; k < panes; k++) {
        const t = a + ((b - a) * k) / panes;
        w.panel(
          "detail",
          [t + 0.06, t + (b - a) / panes - 0.06, 6.08, 7.32],
          0.14,
          GLASS,
        );
      }
    }
    // Glazed doors and big windows, set back below.
    for (let t = 2.4; t < w.length - 1.5; t += 4.1)
      pane(w, [t, 0.1, 2.5, 2.6], { frame: FRAME, glass: GLASS });
    for (let t = 0.5; t < w.length; t += 8.2) {
      const p = w.point(t, 1.1);
      if (!nav.isFree(p, 0.3)) continue;
      onWall(w, t, 1.1).box(0, -0.3, 0, 0.5, 3.65, 0.5, "#6e6d6b");
      nav.addObstacle(p, 0.35);
    }
  }
  for (const w of [west, south])
    signs.add(
      "CENTRO FUNERARIO GIANI",
      w,
      w.length / 2,
      3.8,
      Math.min(11, w.length - 3),
      site.floor,
      PLASTER,
      1.55,
      0.75,
      "#3a3b3d",
    );
  // Roses and a few trees on the lawn.
  for (const [x, z] of [
    [7992, 3395],
    [7990.5, 3393.5],
    [7993, 3397.5],
    [8009, 3405.5],
    [8015, 3407.5],
    [8021, 3409.8],
  ] as Point[]) {
    if (!nav.isFree([x, z], 0.7)) continue;
    const bush = new Prop(at([x, z]), [x, z], x, "detail");
    bush.ball(0, 0.45, 0, 0.65, "#4d7036");
    for (let k = 0; k < 7; k++)
      bush.ball(
        Math.cos(k * 0.9) * 0.5,
        0.65 + (k % 3) * 0.17,
        Math.sin(k * 0.9) * 0.5,
        0.13,
        k % 2 ? "#f2c14e" : "#f6efd9",
      );
    nav.addObstacle([x, z], 0.6);
  }
  planter(at, nav, west.point(west.length - 5.6, 2));
  planter(at, nav, west.point(west.length - 9.7, 2));
}

export function addAsolaServices(works: Works) {
  giani(works);
  mcdonalds(works);
  schiantarelli(works);
  hospital(works);
  fuel(works);
  busStation(works);
  waterTowers(works);
  trimmed(works.at, works.nav, [9903.4, 4206], [9905, 4232], 0.6);
}
