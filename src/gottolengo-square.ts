import { Wall } from "./buildings";
import type { Point } from "./geo";
import { BEDS } from "./gottolengo";
import { dairy } from "./kiosks";
import { gable } from "./landmarks";
import type { V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { glazing } from "./services";
import type { Signs } from "./shops";
import { bench, dress, onWall, pane, planter, Site, type Pane } from "./site";
import { facing, kerb, outward, shrub, type At, type Paving } from "./street";
import { elevation } from "./terrain";
import { arches } from "./town";
import type { WorldData } from "./types";

const CREAM = "#f4ecd6",
  WHITE = "#f5f0e2",
  WOOD = "#6d4028",
  DARK = "#2f3a40",
  PIPE = "#4d4038",
  STONE = "#cbc5b7";

/** Arched outline lying on a wall: pointed or round, filled. */
export function arched(
  w: Wall,
  [t, y, width, height]: [number, number, number, number],
  out: number,
  color: string,
  pointed = false,
) {
  const half = width / 2,
    rise = pointed ? width * 0.8 : half,
    spring = y + height - rise,
    n = 10;
  const point = (k: number): [number, number] => {
    const u = (2 * k) / n - 1;
    // Two arcs meeting in a point, each centred beyond the axis.
    const radius = (half * half + rise * rise) / (2 * half);
    const lift = pointed
      ? Math.sqrt(
          Math.max(0, radius ** 2 - (radius - half + Math.abs(u) * half) ** 2),
        )
      : Math.sqrt(1 - u * u) * half;
    return [t + u * half, spring + lift];
  };
  w.panel("detail", [t - half, t + half, y, spring], out, color);
  for (let k = 0; k < n; k++) {
    const [a, b] = [point(k), point(k + 1)];
    w.layers.detail.tri(
      w.at(b[0], out, b[1]),
      w.at(t, out, spring),
      w.at(a[0], out, a[1]),
      color,
    );
  }
}

export type Row = { y: number; w: number; h: number; pane: Pane };
/** The same windows n times along a wall. */
export function bays(w: Wall, n: number, rows: Row[], skip: number[] = []) {
  for (let i = 0; i < n; i++)
    rows.forEach((row, level) => {
      if (!level && skip.includes(i)) return;
      pane(w, [((i + 0.5) * w.length) / n, row.y, row.w, row.h], row.pane);
    });
}

/** Three pointed doors and windows under a pediment, after photographs. */
function theatre(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const hall = new Site(data, at, "go-v566");
  const w = hall.wall([-1839.2, -4019.4]),
    L = w.length,
    top = 9.4;
  w.slab([0, L, 0, 0.5], 0.08, "#cfc6b0");
  w.slab([0, L, 4.75, 5.55], 0.07, "#efdfae");
  w.slab([0, L, 5.55, 5.65], 0.14, WHITE);
  w.slab([-0.1, L + 0.1, top - 0.45, top + 0.05], 0.35, WHITE);
  for (const side of [0, 1])
    for (let y = 0.5, i = 0; y < top - 0.6; y += 0.5, i++) {
      const size = i % 2 ? 0.5 : 0.75;
      const from = side ? L - size : 0;
      w.slab([from, from + size, y, y + 0.44], 0.06, WHITE);
    }
  for (const k of [-1, 0, 1]) {
    const t = L / 2 + k * 3.35;
    arched(w, [t, 0, 2.6, 4.6], 0.09, WHITE, true);
    arched(w, [t, 0, 2.1, 4.15], 0.11, DARK, true);
    w.slab([t - 1.05, t + 1.05, 2.3, 2.42], 0.17, WOOD);
    for (const s of [-1, 1]) {
      w.panel(
        "detail",
        [t + s * 0.52 - 0.49, t + s * 0.52 + 0.49, 0.05, 2.3],
        0.13,
        WOOD,
      );
      for (const y of [0.25, 1.3])
        w.panel(
          "detail",
          [t + s * 0.52 - 0.32, t + s * 0.52 + 0.32, y, y + 0.8],
          0.15,
          "#83523a",
        );
    }
    arched(w, [t, 5.95, 1.7, 2.85], 0.09, WHITE, true);
    arched(w, [t, 6.15, 1.25, 2.4], 0.11, DARK, true);
    w.slab([t - 0.62, t + 0.62, 6.85, 6.93], 0.15, WOOD);
    w.slab([t - 1, t + 1, 5.83, 5.97], 0.2, WHITE);
  }
  signs.add(
    "TEATRO ZANARDELLI",
    w,
    L / 2,
    4.84,
    7.4,
    hall.floor,
    "#efdfae",
    0.1,
    0.62,
    "#80583a",
  );
  gable(w, hall.layers(), [-0.2, L + 0.2, top + 0.05, 2.45], 0.26, "#efe3bd");
  for (let i = -2; i <= 2; i++)
    onWall(w, L / 2 + i * 1.7, 0.36).box(
      0,
      top + 0.05,
      0,
      0.3,
      0.12,
      0.16,
      "#fff3c4",
    );
  for (const t of [0.05, L - 0.05])
    w.slab([t - 0.07, t + 0.07, 0.1, top - 0.4], 0.2, PIPE);

  const SHUT: Pane = { frame: WHITE, roller: [1, "#cdbb94"], border: 0.08 };
  const wing = new Site(data, at, "go-theatre-wing");
  const low = wing.wall([-1846.9, -4019.3]);
  bays(low, 1, [
    { y: 1.2, w: 0.95, h: 1.5, pane: SHUT },
    { y: 4.5, w: 0.95, h: 1.7, pane: SHUT },
  ]);
  low.slab([0, low.length, 6.95, 7.3], 0.25, WHITE);
  dress(wing, nav, {
    pitch: 3.8,
    rows: [
      { y: 1.2, w: 0.95, h: 1.5, pane: SHUT },
      { y: 4.5, w: 0.95, h: 1.7, pane: SHUT },
    ],
    except: [[-1846.9, -4019.3]],
  });

  const east = new Site(data, at, "go-v232");
  const face = east.wall([-1823.2, -4020.8]);
  const upper: Row = { y: 4.9, w: 1.05, h: 1.75, pane: SHUT };
  bays(face, 5, [{ y: 1.1, w: 1.05, h: 1.7, pane: SHUT }, upper], [1, 2, 4]);
  face.slab([0, face.length, 0, 0.6], 0.06, STONE);
  face.slab([0, face.length, 4.1, 4.25], 0.09, WHITE);
  face.slab([0, face.length, 7.8, 8.2], 0.28, WHITE);
  const door = (i: number) => ((i + 0.5) * face.length) / 5;
  arched(face, [door(2), 0, 2, 3.3], 0.09, WHITE);
  arched(face, [door(2), 0, 1.6, 3], 0.11, WOOD);
  arched(face, [door(1), 0.9, 1.2, 2], 0.09, WHITE);
  arched(face, [door(1), 1, 0.9, 1.75], 0.11, DARK);
  arched(face, [door(4), 0, 1.5, 2.7], 0.09, WHITE);
  arched(face, [door(4), 0, 1.15, 2.45], 0.11, WOOD);
  dress(east, nav, {
    pitch: 4.2,
    rows: [{ y: 1.1, w: 1.05, h: 1.7, pane: SHUT }, upper],
    except: [[-1823.2, -4020.8]],
  });
}

/** Four slopes over a rectangle, with deep eaves. */
export function hipRoof(site: Site, y: number, rise: number, color: string) {
  const { ring } = site;
  const layers = site.layers();
  const c: Point = [0, 1].map(
    (k) => (ring[0][k] + ring[1][k] + ring[2][k] + ring[3][k]) / 4,
  ) as Point;
  const span = (i: number) =>
    Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]);
  const first = span(0) > span(1) ? 0 : 1;
  const [long, short] = [span(first), span(1 - first)];
  const dir = [0, 1].map((k) => (ring[first + 1][k] - ring[first][k]) / long);
  const eave = (i: number): V3 => {
    const p = ring[i % 4];
    const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
    const grow = 1 + 0.9 / d;
    return [c[0] + (p[0] - c[0]) * grow, y, c[1] + (p[1] - c[1]) * grow];
  };
  const ridge = (s: number): V3 => {
    const r = ((long - short) / 2) * s;
    return [c[0] + dir[0] * r, y + rise, c[1] + dir[1] * r];
  };
  for (let i = 0; i < 4; i++) {
    const [a, b] = [eave(i), eave(i + 1)];
    const side = (i - first + 4) % 4;
    const run = short / 2 / 2.2,
      wide = Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.2;
    if (side % 2) {
      const tip = ridge(side === 1 ? 1 : -1);
      layers.roof.tri(b, a, tip, color, [
        [wide, 0],
        [0, 0],
        [wide / 2, run],
      ]);
    } else {
      const s = side ? 1 : -1;
      layers.roof.quad(b, a, ridge(s), ridge(-s), color, [
        [wide, 0],
        [0, 0],
        [run, run],
        [wide - run, run],
      ]);
    }
    const drop = (v: V3): V3 => [v[0], y - 0.16, v[2]];
    layers.plain.quad(drop(b), drop(a), a, b, "#5b4a3f");
    const wall = ring[i],
      next = ring[(i + 1) % 4];
    layers.plain.quad(
      drop(a),
      drop(b),
      [next[0], y - 0.16, next[1]],
      [wall[0], y - 0.16, wall[1]],
      "#8b6a4e",
    );
  }
}

function townHall(data: WorldData, at: At, signs: Signs) {
  const site = new Site(data, at, "go-v99");
  const top = 10.6;
  const LEAF: Pane = { frame: WHITE, leaves: "#7a6a4c", border: 0.13 };
  const rows: Row[] = [
    { y: 1.35, w: 1.1, h: 2.2, pane: LEAF },
    { y: 6.35, w: 1.1, h: 2.3, pane: LEAF },
  ];
  for (const w of site.walls()) {
    const L = w.length,
      long = L > 20;
    w.slab([0, L, 0, 4.95], 0.05, "#d9a24b", "plaster");
    w.slab([0, L, 0, 0.75], 0.1, STONE);
    w.slab([-0.08, L + 0.08, 4.95, 5.35], 0.16, WHITE);
    w.slab([-0.2, L + 0.2, top - 0.6, top - 0.1], 0.3, WHITE);
    for (const t of [0, L - 0.75])
      w.slab([t, t + 0.75, 0.75, top - 0.6], 0.09, CREAM);
    // Panes stand on the darker plaster of the ground floor.
    const face = new Wall(w.point(0, 0.05), w.point(L, 0.05), w.layers);
    bays(face, long ? 9 : 2, rows, long ? [4] : []);
    if (!long) continue;
    const c = L / 2;
    arched(w, [c, 0, 2.9, 4.4], 0.12, WHITE);
    arched(w, [c, 0, 2.2, 3.95], 0.15, WOOD);
    w.slab([c - 0.03, c + 0.03, 0, 2.8], 0.17, "#4c2b1b");
    w.slab([c - 1.1, c + 1.1, 2.75, 2.87], 0.19, "#4c2b1b");
    if (w.dir[0] < 0) continue;
    signs.add(
      "MUNICIPIO",
      w,
      c,
      5.5,
      3.6,
      site.floor,
      "#ecc56b",
      0.12,
      0.5,
      "#6a4a24",
    );
    const m = new Prop(
      at(w.point(c, 0.45), site.floor + 5.9),
      w.point(c, 0.45),
      outward(w),
      "detail",
    );
    for (const x of [-2.1, 0.8]) m.flag(x, 0, 2.7);
  }
  hipRoof(site, top, 2.6, "#b4674a");
}

/** Porticoes on both sides of the square, and the bank under the eastern one. */
function porticoes(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const arcade = { half: 1.3, spring: 2.3, top: 3.95, columns: false } as const;
  const style = { color: "#f1eee4", stone: "#ddd6c4" };
  const [north, south, inner]: Point[] = [
    [-1859.8, -4009.4],
    [-1864.8, -3992.2],
    [-1868.2, -3993.3],
  ];
  arches(at, nav, [north, south], [-1850, -4000], {
    ...arcade,
    ...style,
    bays: 5,
  });
  arches(at, nav, [south, inner], [-1866, -3985], {
    ...arcade,
    ...style,
    half: 1.2,
    bays: 1,
  });
  const site = new Site(data, at, "go-v739");
  const LEAF: Pane = { frame: "#ded8ca", leaves: "#6f7d5c", border: 0.1 };
  const w = site.wall([-1862.3, -4000.8]);
  bays(w, 5, [{ y: 5, w: 1, h: 1.75, pane: LEAF }]);
  bays(site.wall([-1866.5, -3992.7]), 1, [{ y: 5, w: 1, h: 1.75, pane: LEAF }]);
  w.slab([0, w.length, 4.2, 4.38], 0.1, "#ded8ca");

  const [a, b]: Point[] = [
    [-1815.2, -4012],
    [-1830.1, -3966.2],
  ];
  const BANK: Point = [-1818.2, -4003.8];
  const back = facing(a, b, [-1845, -3990], at(BANK));
  const t =
    (BANK[0] - back.a[0]) * back.dir[0] + (BANK[1] - back.a[1]) * back.dir[1];
  const BLUE = "#1d4f91";
  back.slab([t - 4.6, t + 4.6, 0, 3.05], 0.14, "#e7e3d8");
  back.slab([t - 4.6, t + 4.6, 0, 0.35], 0.18, "#8f9190");
  const face = new Wall(
    back.point(0, 0.15),
    back.point(back.length, 0.15),
    back.layers,
  );
  for (const k of [-1, 1])
    glazing(face, [t + k * 2.9 - 1.25, t + k * 2.9 + 1.25, 0.4, 2.35], {
      frame: "#dfe3e4",
      bay: 1.25,
      bare: true,
    });
  glazing(face, [t - 1, t + 1, 0, 2.35], { frame: "#dfe3e4", door: 0 });
  signs.add(
    "UBI Banco di Brescia",
    face,
    t,
    2.44,
    5.4,
    elevation(BANK),
    BLUE,
    0.08,
    0.5,
    "#ffffff",
  );
  const cash = onWall(face, t + 1.33, 0.02);
  cash.box(0, 0.75, 0, 0.5, 1.15, 0.12, BLUE);
  cash.box(0, 1.35, 0.07, 0.36, 0.3, 0.02, "#a9d3e2");
  cash.box(0, 1.08, 0.08, 0.36, 0.14, 0.1, "#b9bec0");
}

export const FOUNTAIN: Point = [-1846.5, -3990];
function square(at: At, nav: Navigation, paving: Paving) {
  const m = new Prop(at(FOUNTAIN), FOUNTAIN, 0.2);
  m.bar([0, -0.1, 0], [0, 0.12, 0], 2.7, 2.7, "#b9b2a3", 20);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p: Point = [
      FOUNTAIN[0] + Math.sin(a) * 2,
      FOUNTAIN[1] + Math.cos(a) * 2,
    ];
    new Prop(at(p, elevation(FOUNTAIN)), p, a).box(
      0,
      0.1,
      0,
      0.84,
      0.55,
      0.32,
      i % 2 ? "#c9c3b5" : "#beb8aa",
      0.02,
    );
  }
  m.bar([0, 0.1, 0], [0, 0.48, 0], 1.88, 1.88, "#6fa5b0", 16);
  m.bar([0, 0.1, 0], [0, 1.5, 0], 0.34, 0.26, STONE, 10);
  m.bar([0, 1.5, 0], [0, 1.72, 0], 0.3, 0.85, STONE, 14);
  m.bar([0, 1.72, 0], [0, 1.75, 0], 0.75, 0.75, "#8fbcc4", 14);
  m.ball(0, 1.95, 0, 0.22, STONE);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.bar(
      [Math.sin(a) * 0.8, 1.7, Math.cos(a) * 0.8],
      [Math.sin(a) * 1.15, 0.48, Math.cos(a) * 1.15],
      0.035,
      0.05,
      "#cfe6ea",
      5,
    );
  }
  nav.addObstacle(FOUNTAIN, 2.7);

  const corners: Point[] = [
    [-1848.9, -4002.8],
    [-1836.2, -3999.4],
    [-1842, -3976],
    [-1856, -3980],
  ];
  for (const [i, p] of corners.entries()) {
    planter(at, nav, p, 0.6);
    const q: Point = [p[0] + (i % 3 ? -1.6 : 1.6), p[1] + (i < 2 ? 0.6 : -0.6)];
    if (!nav.isFree(q, 0.2)) continue;
    const lamp = new Prop(at(q), q, 0, "detail");
    lamp.bar([0, 0, 0], [0, 0.6, 0], 0.16, 0.1, "#333b3d", 8);
    lamp.bar([0, 0.6, 0], [0, 3.6, 0], 0.06, 0.05, "#333b3d", 6);
    lamp.ball(0, 3.85, 0, 0.28, "#f7edc8");
    nav.addObstacle(q, 0.16);
  }
  bench(at, nav, [-1844.8, -4002], 0.26);
  bench(at, nav, [-1840.6, -4000.9], 0.26);
  bench(at, nav, [-1853.6, -3990], 1.83);
  bench(at, nav, [-1840, -3985], -1.31);
  // Zebra chevrons keeping the front of the theatre clear.
  for (let i = 0; i < 4; i++) {
    const x = -1838.8 + i * 2.7;
    paving.marks.ribbon(
      [
        [x, -4014.6],
        [x + 1.9, -4012],
        [x, -4009.4],
      ],
      0.8,
      "#e9e7df",
      false,
    );
  }
}

/** Planted dividers of Via Roma, with a proper kerb all round. */
function beds(at: At, nav: Navigation) {
  for (const ring of BEDS) {
    kerb(at, ring, {
      width: 0.2,
      height: 0.15,
      color: "#cfcabd",
      fill: "#7f9850",
    });
    const c = ring
      .slice(1)
      .reduce(
        (s, p) => [
          s[0] + p[0] / (ring.length - 1),
          s[1] + p[1] / (ring.length - 1),
        ],
        [0, 0],
      );
    ring.slice(1).forEach((p, i) => {
      if (i % 2) return;
      const q: Point = [p[0] + (c[0] - p[0]) * 0.3, p[1] + (c[1] - p[1]) * 0.3];
      if (nav.isFree(q, 0.3))
        shrub(at, q, 0.4, i % 4 ? undefined : ["#e58fb0", "#f4f0e6"]);
    });
  }
}

export const YOGURT: Point = [-1985.5, -3754];
export function addGottolengoSquare(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
  paving: Paving,
) {
  theatre(data, at, nav, signs);
  townHall(data, at, signs);
  porticoes(data, at, nav, signs);
  square(at, nav, paving);
  beds(at, nav);
  dairy(YOGURT, -Math.PI / 2, at, nav, signs);
}
