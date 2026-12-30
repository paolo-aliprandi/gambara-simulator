import type { Wall } from "./buildings";
import type { Point } from "./geo";
import { arched, bays, type Row } from "./gottolengo-square";
import { gable } from "./landmarks";
import type { V2, V3 } from "./mesh";
import { Prop } from "./monuments";
import { cross, pinnacle } from "./remedello-sites";
import { balusters, dress, middle, onWall, pane, Site } from "./site";
import { outward } from "./street";
import type { Works } from "./town-code";

const WHITE = "#f4f1e8",
  WOOD = "#5a3a28",
  GLASS = "#39464e",
  IRON = "#33302d",
  TILES = "#a9705a",
  METAL = "#b4b8b8",
  BIG = { frame: WHITE, glass: GLASS, border: 0.3 };

/** Tiled roof whose gable end is wall w, `depth` long and `half` wide a side. */
function saddle(
  w: Wall,
  depth: number,
  half: number,
  [y, rise]: [number, number],
  color: string,
) {
  const c = w.length / 2,
    run = Math.hypot(half, rise) / 2.2,
    along = depth / 2.2;
  const uv: V2[] = [
    [0, 0],
    [along, 0],
    [along, run],
    [0, run],
  ];
  const [near, far] = [w.at(c, 0, y + rise), w.at(c, -depth, y + rise)];
  const left = [w.at(c + half, 0, y), w.at(c + half, -depth, y)],
    right = [w.at(c - half, 0, y), w.at(c - half, -depth, y)];
  const face = (a: V3, b: V3, p: V3, q: V3) =>
    w.layers.roof.quad(a, b, p, q, color, uv as [V2, V2, V2, V2]);
  face(left[0], left[1], far, near);
  face(right[1], right[0], near, far);
  w.layers.plain.tri(right[1], far, left[1], color);
}

/** Two orders of white pilasters under a pediment. */
function front(
  site: Site,
  w: Wall,
  o: {
    wall: string;
    columns: number[];
    lower: number;
    cornice: number;
    top: number;
    rise: number;
  },
) {
  const L = w.length;
  w.slab([0, L, 0, o.top], 0.1, o.wall, "plaster");
  w.slab([0, L, 0, 0.9], 0.3, "#d9d3c5");
  for (const [y0, y1] of [
    [0.9, o.lower],
    [o.cornice, o.top - 0.9],
  ])
    for (const k of [...o.columns, ...o.columns.map((t) => L - t)]) {
      w.slab([k - 0.4, k + 0.4, y0, y1], 0.24, WHITE);
      w.slab([k - 0.52, k + 0.52, y1 - 0.4, y1], 0.32, WHITE);
    }
  for (const [y0, y1, out] of [
    [o.lower, o.lower + 0.35, 0.3],
    [o.cornice - 0.4, o.cornice, 0.75],
    [o.top - 0.9, o.top - 0.6, 0.3],
    [o.top - 0.3, o.top + 0.05, 0.65],
  ])
    w.slab([-out / 2, L + out / 2, y0, y1], out, WHITE);
  gable(
    w,
    site.layers(),
    [-0.3, L + 0.3, o.top, o.rise],
    0.35,
    o.wall,
    false,
    WHITE,
  );
}

function door(w: Wall, t: number, width: number, height: number) {
  const half = width / 2;
  w.slab([t - half - 0.4, t + half + 0.4, 0, height + 0.4], 0.28, WHITE);
  w.slab([t - half, t + half, 0, height], 0.32, WOOD);
  w.slab([t - 0.02, t + 0.02, 0, height], 0.34, "#2d1a11");
}

function santaMaria({ data, at }: Works) {
  const nave = new Site(data, at, "is-v2523");
  const w = nave.wall([2283.2, -5893.6]),
    L = w.length,
    c = L / 2,
    top = 13;
  saddle(w, 25.8, 8.4, [top, 3.4], TILES);
  front(nave, w, {
    wall: "#e8d6c0",
    columns: [0.5, 1.7, 4.6],
    lower: 6.6,
    cornice: 7.6,
    top,
    rise: 3.7,
  });
  door(w, c, 1.9, 3.9);
  gable(w, nave.layers(), [c - 1.7, c + 1.7, 4.4, 1.5], 0.5, WHITE, true);
  onWall(w, c, 0.5).ball(0, 5.2, 0, 0.45, "#e3d9c6");
  pane(w, [c, 8.2, 2, 3.3], { ...BIG, out: 0.1 });
  w.slab([c - 1.5, c + 1.5, 11.8, 12], 0.45, WHITE);
  for (const t of [3.15, L - 3.15]) {
    arched(w, [t, 8.1, 1.7, 3.6], 0.14, WHITE);
    arched(w, [t, 8.4, 1.15, 2.9], 0.17, "#c9b8a2");
    const m = onWall(w, t, 0.3);
    m.bar([0, 8.4, 0], [0, 10.2, 0], 0.32, 0.2, WHITE, 8);
    m.ball(0, 10.45, 0, 0.18, WHITE);
  }
  const oval = onWall(w, c, 0.35);
  oval.bar([0, 14.5, 0], [0, 14.5, 0.08], 0.6, 0.6, WHITE, 12);
  oval.bar([0, 14.5, 0], [0, 14.5, 0.12], 0.42, 0.42, "#c98d74", 12);
  for (const t of [0.1, L - 0.1]) pinnacle(w, t, top + 0.1);
  cross(w, c, top + 3.6);

  // Bays of the nave, above the aisles.
  for (const b of nave.walls())
    if (b.length > 2.9 && b.length < 5)
      pane(b, [b.length / 2, 9.2, 1.2, 2.1], {
        frame: "#efe6d3",
        glass: GLASS,
      });
  const aisle = new Site(data, at, "is-v120").wall([2271.1, -5903.3]);
  aisle.slab([0, aisle.length, 6.9, 7.3], 0.25, "#d8c8ac");
  for (const t of [0.3, 6, 12, 18, aisle.length - 0.3])
    aisle.slab([t - 0.06, t + 0.06, 0, 6.9], 0.13, "#6f5a48");
  aisle.slab([7.2, 8.6, 0, 2.7], 0.08, "#efe6d3");
  aisle.slab([7.45, 8.35, 0, 2.45], 0.11, WOOD);
  aisle.slab([7.65, 8.15, 3.5, 4], 0.05, GLASS);
  aisle.slab([9.3, 10.5, 1.1, 1.9], 0.12, "#4a4d50");
  bellTower({ data, at });
}

/** Clock, open belfry with its balustrade, lantern and ribbed dome. */
function bellTower({ data, at }: Pick<Works, "data" | "at">) {
  const site = new Site(data, at, "is-v994");
  const STONE = "#ddd4c2",
    top = 20;
  const walls = site.walls();
  const ring = site.ring.slice(1);
  const heading = outward(walls[0]);
  const m = new Prop(site.layers(), middle(ring), heading);
  m.box(0, top, 0, 4.5, 4.7, 4.5, "#d3c8b4");
  m.box(0, 24.7, 0, 5.3, 0.4, 5.3, STONE);
  m.bar([0, 25.1, 0], [0, 28.3, 0], 1.75, 1.75, STONE, 8);
  m.bar([0, 28.3, 0], [0, 28.6, 0], 2.05, 2.05, STONE, 8);
  const DOME = "#9a7345";
  for (const [y0, y1, r0, r1] of [
    [28.6, 29.8, 1.85, 1.65],
    [29.8, 30.8, 1.65, 1.1],
    [30.8, 31.4, 1.1, 0.3],
  ])
    m.bar([0, y0, 0], [0, y1, 0], r0, r1, DOME, 8);
  m.ball(0, 31.6, 0, 0.3, STONE);
  m.box(0, 31.8, 0, 0.08, 1.6, 0.08, IRON);
  m.box(0, 32.7, 0, 0.8, 0.08, 0.08, IRON);
  for (const w of walls) {
    const L = w.length,
      c = L / 2;
    w.slab([-0.2, L + 0.2, 0, 1.8], 0.2, "#c4b8a2");
    for (const y of [6, 12.4]) w.slab([-0.2, L + 0.2, y, y + 0.4], 0.25, STONE);
    for (const t of [0.55, L - 0.55])
      w.slab([t - 0.5, t + 0.5, 1.8, top - 0.5], 0.12, STONE);
    w.panel("detail", [1.4, L - 1.4, 7.1, 11.7], 0.05, "#e9e4d8");
    w.slab([-0.4, L + 0.4, top - 0.5, top + 0.1], 0.5, STONE);
    balusters(w, [-0.1, L + 0.1], top + 0.1, 0.15, STONE);
    // The belfry stands back from the walls.
    const face = 2.25 - 3;
    arched(w, [c, top + 0.5, 2.3, 3.7], face + 0.08, STONE);
    arched(w, [c, top + 0.6, 1.7, 3.2], face + 0.12, "#3a3633");
    onWall(w, c, face + 0.15).bar(
      [0, 21.7, 0],
      [0, 22.7, 0],
      0.5,
      0.25,
      "#6a6f58",
      8,
    );
    const light = 1.62 - 3;
    arched(w, [c, 25.6, 0.8, 2.1], light + 0.05, "#3a3633");
  }
  for (const p of [
    [2255.1, -5909.4],
    [2258.7, -5907.1],
  ] as Point[]) {
    const w = site.wall(p);
    const dial = onWall(w, w.length / 2, 0);
    dial.bar([0, 15.7, 0], [0, 15.7, 0.2], 1.35, 1.35, STONE, 20);
    dial.bar([0, 15.7, 0], [0, 15.7, 0.26], 1.12, 1.12, "#f7f6f0", 20);
    dial.box(0, 15.7, 0.3, 0.1, 0.9, 0.03, IRON);
    dial.box(0.25, 15.65, 0.3, 0.6, 0.1, 0.03, IRON);
  }
}

function sanRocco({ data, at }: Works) {
  const site = new Site(data, at, "is-v1902");
  const w = site.wall([2325.5, -5890.9]),
    c = w.length / 2,
    top = 16;
  saddle(w, 30.3, w.length / 2 + 0.4, [top, 1.9], TILES);
  const back = site.wall([2355.9, -5889]);
  for (const b of site.walls()) {
    const L = b.length;
    b.slab([-0.3, L + 0.3, top - 0.25, top + 0.05], 0.45, "#6b5a4a");
    if (b.a[0] === back.a[0] && b.a[1] === back.a[1]) {
      b.panel("brick", [0, L, 0, top - 0.3], 0.04, "#b98a6c");
      for (let y = 2; y < top - 1; y += 2.2)
        for (let t = 1; t < L; t += 1.6)
          b.panel("detail", [t, t + 0.18, y, y + 0.2], 0.06, "#4d382c");
      continue;
    }
    b.panel("plaster", [0, L, 0, 8.5], 0.03, "#e0a47c");
    b.panel("plaster", [0, L, 0, 1.7], 0.05, "#c5a58a");
    b.slab([0, L, 8.5, 9.2], 0.1, "#eee6d6");
    if (L > 8 && L < 11.7)
      pane(b, [L / 2, 10.9, 1.5, 2.3], {
        frame: "#cda878",
        glass: "#4b5558",
        bars: true,
      });
  }
  front(site, w, {
    wall: "#e9cc94",
    columns: [0.6, 1.8, 3.9],
    lower: 7.7,
    cornice: 8.9,
    top,
    rise: 2.8,
  });
  door(w, c, 1.8, 3.6);
  arched(w, [c, 4, 2.6, 1.3], 0.3, WHITE);
  pane(w, [c, 10, 1.7, 2.7], { ...BIG, out: 0.1 });
  for (const t of [0.1, w.length - 0.1]) pinnacle(w, t, top + 0.1, 0.8);
  cross(w, c, top + 2.7);

  const drum = new Site(data, at, "is-v671");
  const m = new Prop(drum.layers(), middle(drum.ring.slice(1)), 0);
  m.bar([0, 18.35, 0], [0, 18.6, 0], 6, 6, "#6b5a4a", 8);
  m.bar([0, 18.6, 0], [0, 20.4, 0], 6, 0.2, TILES, 8);

  const bell = onWall(site.wall([2350.7, -5883.4]), 6.4, -0.6);
  bell.box(0, top, 0, 1.6, 0.8, 0.8, WHITE);
  for (const x of [-0.6, 0.6]) bell.box(x, top + 0.8, 0, 0.4, 1.5, 0.6, WHITE);
  bell.box(0, top + 2.3, 0, 1.9, 0.3, 0.9, WHITE);
  bell.bar([0, top + 1.2, 0], [0, top + 1.9, 0], 0.32, 0.16, "#6a6f58", 8);
}

/** Two storeys of tall windows over a green door and two arches. */
function oldTownHall({ data, at }: Works) {
  const hall = new Site(data, at, "is-v3159"),
    wing = new Site(data, at, "is-v1028");
  const main = hall.wall([2242.2, -5965.9]),
    porch = wing.wall([2238.1, -5974.6]);
  const GREEN = "#3d5a43";
  // Measured from the left of who looks at it.
  const spot = (u: number): [Wall, number] =>
    u < main.length
      ? [main, main.length - u]
      : [porch, porch.length - (u - main.length)];
  for (const w of [main, porch]) {
    w.slab([0, w.length, 0, 0.7], 0.06, "#d8d5cb");
    w.slab([0, w.length, 3.75, 3.85], 0.06, "#dcd9cf");
  }
  for (const u of [1.3, 3.9, 6.5, 9.3, 12.8, 16.8]) {
    const [w, t] = spot(u);
    if (u !== 9.3)
      pane(w, [t, 4.8, 0.95, 1.95], {
        frame: "#d5d0c2",
        glass: GLASS,
        border: 0.08,
      });
    pane(w, [t, 8.1, 0.8, 0.5], {
      frame: "#dcd9cf",
      glass: GLASS,
      border: 0.05,
    });
  }
  for (const u of [3.9, 6.5]) {
    const [w, t] = spot(u);
    pane(w, [t, 1.1, 0.95, 1.8], {
      frame: "#d5d0c2",
      glass: GLASS,
      bars: true,
      border: 0.08,
    });
  }
  const [w, t] = spot(8.9);
  w.slab([t - 0.95, t + 0.95, 0, 3.3], 0.1, "#dcd7c9");
  w.slab([t - 0.75, t + 0.75, 0, 3.1], 0.13, GREEN);
  w.slab([t - 0.02, t + 0.02, 0, 3.1], 0.15, "#25372a");
  w.slab([t - 0.6, t + 0.6, 4, 6.7], 0.1, GREEN);
  w.slab([t - 1.35, t + 1.35, 3.75, 4], 1, "#dcd7c9");
  balusters(w, [t - 1.3, t + 1.3], 4, 0.85, "#dcd7c9");
  for (const u of [12.8, 16.8]) {
    const [b, k] = spot(u);
    arched(b, [k, 0, 3.2, 3.5], 0.05, "#dcd7c9");
    arched(b, [k, 0, 2.9, 3.35], 0.08, "#a39c8d");
    b.slab([k - 0.65, k + 0.65, 0, 2.3], 0.1, GREEN);
  }
  // The house behind, towards Via Garibaldi.
  const house = new Site(data, at, "is-v68");
  const side = house.wall([2215.7, -5974.4]);
  const SHUT = { frame: "#d8c4a6", roller: [1, "#e9e5da"] as [number, string] };
  const rows: Row[] = [
    { y: 1.1, w: 1.1, h: 1.5, pane: SHUT },
    { y: 4.6, w: 1.1, h: 1.5, pane: SHUT },
  ];
  bays(side, 3, rows, [1]);
  const k = side.length / 2;
  side.slab([k - 0.5, k + 0.5, 0, 2.3], 0.1, "#e9e5da");
  side.slab([k - 1.2, k + 1.2, 3.7, 3.85], 0.9, "#cfc3ae");
  side.rail(
    side.at(k - 1.2, 0.9, 3.85),
    side.at(k + 1.2, 0.9, 3.85),
    0.95,
    2.4,
    IRON,
  );
  bays(house.wall([2226.1, -5978.8]), 2, rows);
  // Last, because it raises the origin of what is drawn.
  const p = w.point(t, 0.8);
  const m = new Prop(at(p, hall.floor + 4), p, outward(w), "detail");
  m.flag(0.4, 0, 2.6);
}

/** Dark stone and a band of glass, before a long white building. */
function townHall({ data, at, nav, signs }: Works) {
  const long = new Site(data, at, "is-v2039");
  const DARK = "#4b4d52",
    BLACK = { frame: "#2b2f33", glass: "#5b6f79", border: 0.1 };
  const flank = long.wall([2164, -5918.8]),
    corner = long.wall([2161.4, -5926.8]);
  dress(long, nav, {
    pitch: 3.6,
    rows: [
      { y: 3, w: 1.3, h: 1.7, pane: BLACK },
      { y: 6, w: 1.3, h: 1.7, pane: BLACK },
    ],
    bands: [[9.3, 9.65, 0.5, "#a9adad"]],
    except: [
      [2164, -5918.8],
      [2161.4, -5926.8],
    ],
  });
  // Panels pierced with little holes.
  const pierced = (w: Wall, y0: number, y1: number) => {
    w.slab([0, w.length, y0, y1], 0.12, "#e6e9e8");
    for (let y = y0 + 0.3, i = 0; y < y1 - 0.2; y += 0.55, i++)
      for (let t = 0.3 + (i % 2) * 0.35; t < w.length - 0.2; t += 0.7)
        w.panel("detail", [t, t + 0.16, y, y + 0.16], 0.14, "#5f666a");
  };
  for (const p of [
    [2202.4, -5959.9],
    [2208.3, -5962.5],
    [2216, -5953.7],
  ] as Point[])
    pierced(long.wall(p), 0, 2.7);
  corner.slab([0, corner.length, 7.4, 9.3], 0.1, DARK);
  pierced(corner, 0, 7.4);
  const F = flank.length;
  flank.slab([0, F, 0, 9.3], 0.06, DARK);
  for (const y of [0, 4.4]) {
    flank.slab([F / 2 - 0.65, F / 2 + 0.65, y, y + 2.4], 0.1, WHITE);
    flank.slab([F / 2 - 0.45, F / 2 + 0.45, y, y + 2.2], 0.13, GLASS);
  }
  // Outside stair, down towards the garden.
  flank.slab([F / 2 - 1.2, F / 2 + 2, 4.2, 5.4], 1.3, WHITE, "detail", 1.2);
  flank.slab([F / 2 - 1.2, F / 2 + 2, 4.2, 4.35], 1.3, "#c9cccb");
  for (let i = 0; i < 12; i++) {
    const t = F / 2 - 1.2 - (i + 1) * 0.36;
    if (t < 0.1) break;
    const y = 4.2 - (i + 1) * 0.33;
    flank.slab([t, t + 0.36, y, y + 1.1], 1.3, WHITE, "detail", 1.2);
    flank.slab([t, t + 0.36, y, y + 0.12], 1.3, "#c9cccb");
  }

  const box = new Site(data, at, "is-v1376");
  const w = box.wall([2177.5, -5941]),
    L = w.length,
    c = L / 2;
  for (const p of [
    [2177.5, -5941],
    [2185, -5944.7],
    [2172.8, -5934],
  ] as Point[]) {
    const b = box.wall(p);
    b.panel("detail", [0, b.length, 4.1, 7.5], 0.05, "#9db4bf");
    const n = Math.round(b.length / 1.1);
    for (let i = 0; i <= n; i++) {
      const t = (i * b.length) / n;
      b.slab([t - 0.05, t + 0.05, 4.1, 7.5], 0.12, "#dfe3e4");
    }
    for (const y of [4.1, 6.6, 7.4])
      b.slab([0, b.length, y, y + 0.1], 0.12, "#dfe3e4");
    b.slab([-1.2, b.length + 1.2, 7.55, 7.85], 1.3, METAL);
    for (const y of [1.35, 2.7])
      b.panel("detail", [0, b.length, y, y + 0.03], 0.02, "#393b3f");
  }
  w.panel("detail", [c - 2.4, c + 2.4, 0, 3.5], 0.04, "#d6d4cd");
  w.panel("detail", [c - 2.4, c + 2.4, 3.1, 3.5], 0.05, "#8f8d88");
  pane(w, [c + 0.9, 0.5, 2, 2.4], { ...BLACK, frame: WHITE });
  w.slab([c - 1.3, c - 0.95, 0, 3.5], 0.3, "#c9c7c0");
  for (const [i, y] of [0.16, 0.32, 0.48].entries())
    w.slab([c - 2.2, c + 2.2, 0, y], 0.75 - i * 0.22, "#b5b3ad");
  for (const [text, t, room] of [
    ["MUNICIPIO", c + 4.6, 3.4],
    ["BIBLIOTECA", c - 4.4, 2.8],
  ] as const)
    signs.add(text, w, t, 2.9, room, box.floor, "#eceeed", 0.1, 0.6, "#3a3d40");
  // Last, because it raises the origin of what is drawn.
  const p = long.wall([2202.4, -5959.9]).point(4, 1.6);
  const m = new Prop(at(p), p, outward(w), "detail");
  m.flag(0, 0, 6.5);
}
/** Low brick hall of the oratory, with slits, little holes and a lunette. */
function sanGiovanniBosco({ data, at }: Works) {
  const hall = new Site(data, at, "is-v33");
  const SUNK = "#7a4a36";
  const west = hall.wall([2422, -5644.2]),
    c = west.length / 2;
  arched(west, [c, 4.2, 2.9, 1.45], 0.05, "#a06a4e");
  arched(west, [c, 4.2, 2.6, 1.3], 0.08, "#7d95a1");
  for (let i = -2; i <= 2; i++)
    west.panel(
      "detail",
      [c + i * 0.8 - 0.19, c + i * 0.8 + 0.19, 0.5, 3.5],
      0.05,
      SUNK,
    );
  const south = hall.wall([2441.6, -5643.9]),
    S = south.length;
  south.slab([0, S, 0, 0.3], 0.05, "#cfc9bd");
  for (const u of [4, 7.6, 20.5, 24])
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 4; k++) {
        const t = S - u - i * 0.62,
          y = 1.4 + k * 0.52;
        south.panel("detail", [t - 0.36, t, y, y + 0.3], 0.04, SUNK);
      }
  for (const y of [1.9, 2.7])
    south.panel("detail", [S - 18, S - 11, y, y + 0.55], 0.05, GLASS);
  south.slab([S - 0.35, S - 0.2, 0, 4.7], 0.16, "#6b3f30");
}

/** Shrine open on three sides, at a fork of Via Cavour. */
function valbona({ data, at }: Works) {
  const site = new Site(data, at, "is-v1373");
  const BRICK = "#b78d6d",
    INSIDE = "#6f6a62";
  const w = site.wall([1961.4, -6160.8]),
    c = w.length / 2;
  arched(w, [c, 0, 1.75, 2.75], 0.05, BRICK);
  arched(w, [c, 0, 1.4, 2.55], 0.08, INSIDE);
  w.slab([-0.1, w.length + 0.1, 3, 3.2], 0.12, "#dcd8cd");
  const m = onWall(w, c, 0.05);
  m.box(0, 0.9, 0.05, 0.9, 0.1, 0.05, "#d6d0c3");
  m.box(0, 1, 0.05, 0.42, 0.95, 0.05, "#9db0c4");
  m.bar([0, 3.45, 0], [0, 3.45, 0.1], 0.24, 0.24, "#cfc8b8", 12);
  m.box(0, 4, -0.3, 0.05, 1.1, 0.05, IRON);
  m.box(0, 4.65, -0.3, 0.55, 0.05, 0.05, IRON);
  for (const p of [
    [1961.3, -6158],
    [1959.2, -6159.3],
  ] as Point[]) {
    const s = site.wall(p);
    for (const k of [0.28, 0.72]) {
      arched(s, [s.length * k, 0.6, 1.6, 2.1], 0.04, BRICK);
      arched(s, [s.length * k, 0.6, 1.25, 1.9], 0.07, INSIDE);
    }
  }
}

/** Red brick under a strip of red windows, glass turret and canopy. */
function primarySchool({ data, at, nav }: Works) {
  const RED = "#a03a34",
    site = new Site(data, at, "is-v2735");
  const w = site.wall([2570.3, -6394.9]),
    L = w.length;
  for (const b of site.walls()) {
    b.slab([-0.4, b.length + 0.4, 9.6, 9.95], 0.6, "#8f9596");
    if (b.length < 8) continue;
    const long = b.length > 40;
    b.panel("brick", [0, b.length, 0, long ? 5.2 : 1.8], 0.05, "#a85d4d");
    if (!long) continue;
    b.panel("detail", [0.4, b.length - 0.4, 5.3, 7.9], 0.07, "#c3d0d4");
    for (let t = 0.4; t < b.length; t += 1.27)
      b.slab([t - 0.06, t + 0.06, 5.2, 8], 0.12, RED);
    for (const y of [5.2, 7.9])
      b.slab([0.3, b.length - 0.3, y, y + 0.15], 0.14, RED);
  }
  const c = L / 2;
  pane(w, [c, 0.1, 5, 2.8], { frame: RED, glass: "#6d8088" });
  w.slab([c - 2, c + 2, 8, 12], 0.8, "#a9c0ca", "detail", -1.5);
  for (const t of [-2, -0.7, 0.7, 2])
    w.slab([c + t - 0.08, c + t + 0.08, 8, 12], 0.9, RED);
  gable(
    w,
    site.layers(),
    [c - 2.2, c + 2.2, 12, 0.9],
    0.9,
    "#a9c0ca",
    false,
    RED,
  );
  const m = onWall(w, c, 3);
  if (nav.isFree(w.point(c, 3), 0.5)) {
    for (const x of [-3.6, 3.6])
      for (const z of [-1.8, 1.8]) m.box(x, 0, z, 0.2, 3.1, 0.2, RED);
    for (const s of [-1, 1])
      m.bar([s * 4.2, 3.1, 0], [0, 4.4, 0], 0.12, 0.12, RED, 6);
    m.box(0, 3.1, 0, 8, 0.18, 4.6, RED);
    m.box(0, 3.3, 0, 7.6, 0.9, 4.4, "#e6ddc9", 0.4);
  }
}

/** Grey concrete with yellow bands between strips of windows. */
function middleSchool({ data, at, nav }: Works) {
  const YELLOW = "#e9b14c";
  const heights: Record<string, number> = {
    "is-v1764": 7.9,
    "is-v610": 7.3,
    "is-v513": 7.3,
    "is-v974": 9,
    "is-v992": 6.7,
    "is-v2017": 8.8,
  };
  for (const [id, high] of Object.entries(heights))
    for (const w of new Site(data, at, id).walls()) {
      const L = w.length;
      if (L < 3 || nav.heightAt(w.point(L / 2, 0.5)) > 3) continue;
      const hall = id === "is-v2017";
      w.slab([-0.3, L + 0.3, high - 0.25, high + 0.05], 0.4, "#a9adad");
      if (!hall) {
        w.slab([0.4, L - 0.4, 3, 4.3], 0.08, YELLOW);
        w.slab([0.4, L - 0.4, high - 1, high - 0.3], 0.08, YELLOW);
      }
      const [y0, y1] = hall ? [high - 2.3, high - 0.9] : [4.3, high - 1];
      w.panel("detail", [0.6, L - 0.6, y0, y1], 0.06, "#5e7480");
      for (let t = 0.6; t < L - 0.5; t += 1.4)
        w.slab([t - 0.05, t + 0.05, y0, y1], 0.1, "#e6e4dd");
    }
}

/** An old field gun in the flower bed of Piazza Roma. */
function gun({ at, nav }: Works) {
  const p: Point = [2249, -5989];
  if (!nav.isFree(p, 0.8)) return;
  const OLIVE = "#77704a",
    m = new Prop(at(p), p, 0.6, "detail");
  for (const x of [-0.75, 0.75]) {
    m.bar([x - 0.08, 0.55, 0], [x + 0.08, 0.55, 0], 0.55, 0.55, "#4c4833", 14);
    m.bar([x - 0.1, 0.55, 0], [x + 0.1, 0.55, 0], 0.25, 0.25, OLIVE, 10);
  }
  m.bar([-0.7, 0.55, 0], [0.7, 0.55, 0], 0.09, 0.09, OLIVE, 6);
  m.box(0, 0.55, 0, 0.6, 0.5, 0.9, OLIVE);
  m.box(0, 0.6, 0.45, 1.3, 0.9, 0.06, OLIVE);
  m.bar([0, 1.05, -0.5], [0, 1.45, 2.3], 0.13, 0.08, OLIVE, 8);
  for (const x of [-1, 1])
    m.bar([x * 0.2, 0.55, -0.3], [x * 0.7, 0.08, -2.2], 0.08, 0.06, OLIVE, 6);
  nav.addObstacle(p, 1);
}

/** Saint Barbara on a stepped pillar of rough stone. */
function gunners({ at, nav }: Works) {
  const p: Point = [2611, -6078];
  if (!nav.isFree(p, 0.8)) return;
  const m = new Prop(at(p), p, Math.PI, "detail");
  const STONE = "#b9b3a6";
  m.box(0, -0.1, 0, 2, 0.9, 1.6, "#7d6a5c");
  m.box(0, 0.8, 0, 2.2, 0.15, 1.8, STONE);
  [1.1, 0.95, 0.8, 0.65].forEach((size, i) =>
    m.box(0, 0.95 + i * 0.36, 0, size, 0.34, size, STONE, 0.05),
  );
  m.bar([0, 2.4, 0], [0, 3.5, 0], 0.24, 0.13, "#d9d5ca", 8);
  m.ball(0, 3.65, 0, 0.13, "#d9d5ca");
  m.flag(2, 0.3, 4.5);
  nav.addObstacle(p, 1.2);
}

export function addIsorellaSites(works: Works) {
  santaMaria(works);
  sanRocco(works);
  oldTownHall(works);
  townHall(works);
  sanGiovanniBosco(works);
  valbona(works);
  primarySchool(works);
  middleSchool(works);
  gun(works);
  gunners(works);
}
