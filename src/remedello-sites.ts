import type { Wall } from "./buildings";
import type { Point } from "./geo";
import { arched, hipRoof } from "./gottolengo-square";
import { gable } from "./landmarks";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { bench, onWall, pane, planter, Site, type Pane } from "./site";
import type { At } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

const WHITE = "#f5f1e6",
  WOOD = "#5a3726",
  GLASS = "#33424c",
  IRON = "#33302d",
  SHUTTER = "#54352a";

/** Small obelisk on its pedestal, standing on a pediment. */
export function pinnacle(w: Wall, t: number, y: number, size = 1) {
  const m = onWall(w, t, 0);
  m.box(0, y, 0, 0.5 * size, 0.45 * size, 0.5 * size, WHITE);
  m.box(
    0,
    y + 0.45 * size,
    0,
    0.36 * size,
    1.5 * size,
    0.36 * size,
    WHITE,
    0.15 * size,
  );
  m.ball(0, y + 2.02 * size, 0, 0.12 * size, WHITE);
}
export function cross(w: Wall, t: number, y: number) {
  const m = onWall(w, t, 0);
  m.box(0, y, 0, 0.5, 0.5, 0.5, WHITE);
  m.box(0, y + 0.5, 0, 0.08, 1.7, 0.08, IRON);
  m.box(0, y + 1.5, 0, 0.9, 0.08, 0.08, IRON);
}
function doorway(w: Wall, t: number, width: number, height: number) {
  w.slab(
    [t - width / 2 - 0.4, t + width / 2 + 0.4, 0, height + 0.4],
    0.16,
    WHITE,
  );
  w.slab([t - width / 2, t + width / 2, 0, height], 0.2, WOOD);
  w.slab([t - 0.02, t + 0.02, 0, height], 0.22, "#2d1a11");
  w.slab(
    [t - width / 2 - 0.65, t + width / 2 + 0.65, height + 0.4, height + 0.62],
    0.4,
    WHITE,
  );
}

/** Two orders of white pilasters on yellow, and a crown of obelisks. */
function sanDonato(data: WorldData, at: At, nav: Navigation) {
  const site = new Site(data, at, "re-v1198");
  const w = site.wall([6921, -603.8]),
    L = w.length,
    c = L / 2,
    top = 13.7;
  w.slab([0, L, 0, top], 0.08, "#f0d392", "plaster");
  w.slab([0, L, 0, 1.1], 0.2, "#e3dfd4");
  const columns = [0.7, 2, 4.5, L - 4.5, L - 2, L - 0.7];
  for (const [y0, y1] of [
    [1.1, 6.3],
    [7.9, 12.3],
  ])
    for (const t of columns) {
      w.slab([t - 0.42, t + 0.42, y0, y1], 0.24, WHITE);
      w.slab([t - 0.55, t + 0.55, y1 - 0.45, y1], 0.32, WHITE);
    }
  for (const [y0, y1, out] of [
    [6.3, 6.6, 0.28],
    [6.85, 7.25, 0.55],
    [7.25, 7.9, 0.24],
    [12.3, 12.6, 0.28],
    [13.2, 13.75, 0.6],
  ])
    w.slab([-out / 2, L + out / 2, y0, y1], out, WHITE);
  doorway(w, c, 1.8, 3.6);
  gable(w, site.layers(), [c - 1.5, c + 1.5, 4.22, 1], 0.42, WHITE, true);
  arched(w, [c, 8.3, 2.3, 3.6], 0.16, WHITE);
  arched(w, [c, 8.6, 1.6, 2.9], 0.2, GLASS);
  gable(w, site.layers(), [-0.3, L + 0.3, top, 3.6], 0.3, "#f0d392");
  onWall(w, c, 0.32).bar([0, 15.1, 0], [0, 15.1, 0.1], 0.6, 0.6, "#d9cdb0", 12);
  for (const [t, y] of [
    [0.3, 0.05],
    [2.6, 1],
    [5, 2.2],
    [L - 5, 2.2],
    [L - 2.6, 1],
    [L - 0.3, 0.05],
  ])
    pinnacle(w, t, top + y, 1.05);
  cross(w, c, top + 3.5);
  // Steps, and shrubs in pots along them.
  const m = onWall(w, c, 0);
  for (const [i, wide] of [L + 1, L - 0.2, L - 1.4].entries())
    m.box(
      0,
      i * 0.15 - 0.2,
      0.9 - i * 0.3,
      wide,
      0.35,
      1.8 - i * 0.6,
      "#cfcabd",
    );
  for (const x of [-6.5, -3.6, 3.6, 6.5])
    planter(at, nav, w.point(c + x, 2.6), 0.5);
  sides(site, [w], 4.8, { y: 8.4, w: 1.1, h: 2 });
}

/** Tall dark windows on the plain sides of a church. */
function sides(
  site: Site,
  done: Wall[],
  pitch: number,
  o: { y: number; w: number; h: number },
) {
  for (const w of site.walls()) {
    if (
      w.length < 6 ||
      done.some((d) => d.a[0] === w.a[0] && d.a[1] === w.a[1])
    )
      continue;
    const n = Math.floor(w.length / pitch);
    for (let i = 0; i < n; i++)
      arched(w, [((i + 0.5) * w.length) / n, o.y, o.w, o.h], 0.06, GLASS);
  }
}

/** Brick tower of the square, with its clock and a balustraded belfry. */
function civicTower(data: WorldData, at: At) {
  const site = new Site(data, at, "re-v932");
  const RIM = "#c0a78a",
    SUNK = "#97795f";
  for (const w of site.walls()) {
    const L = w.length;
    if (L < 3) continue;
    const c = L / 2;
    w.slab([-0.2, L + 0.2, 0, 1.6], 0.2, "#9d8068");
    for (const y of [4.8, 11.4, 17, 22])
      w.slab([-0.18, L + 0.18, y, y + 0.45], 0.22, RIM);
    for (const [y0, y1] of [
      [2.1, 4.4],
      [6, 10.8],
      [12.4, 16.4],
      [18, 21.4],
    ]) {
      w.slab([c - L * 0.33, c + L * 0.33, y0, y1], 0.05, RIM);
      w.panel(
        "detail",
        [c - L * 0.29, c + L * 0.29, y0 + 0.2, y1 - 0.2],
        0.07,
        SUNK,
      );
    }
    const m = onWall(w, c, 0);
    m.bar([0, 14.4, 0], [0, 14.4, 0.16], 1.5, 1.5, "#cdbb9c", 20);
    m.bar([0, 14.4, 0], [0, 14.4, 0.2], 1.25, 1.25, "#8d8272", 20);
    m.box(0, 14.35, 0.23, 0.12, 1.05, 0.04, "#d9a92e");
    m.box(0.35, 14.34, 0.23, 0.75, 0.12, 0.04, "#d9a92e");
    arched(w, [c, 22.9, 2.3, 4.1], 0.1, RIM);
    arched(w, [c, 23.1, 1.7, 3.5], 0.13, "#2f2c2a");
    m.bar([0, 24.3, 0.16], [0, 25.4, 0.16], 0.45, 0.2, "#5d6b58", 10);
    w.slab([c - 0.95, c + 0.95, 23.75, 23.9], 0.3, RIM);
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7])
      m.box(x, 23.05, 0.18, 0.13, 0.7, 0.13, RIM);
    w.slab([-0.7, L + 0.7, 27.9, 28.5], 0.75, "#8b6b52");
  }
}

/** Portico with five arches, beside the tower. */
function arcade(data: WorldData, at: At) {
  const w = new Site(data, at, "re-v665").wall([6933, -564.6]);
  const pitch = w.length / 5;
  w.slab([0, w.length, 3.65, 3.85], 0.1, "#dcd6c8");
  w.slab([0, w.length, 6.9, 7.3], 0.25, "#dcd6c8");
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) * pitch;
    arched(w, [t, 0, 2.9, 3.3], 0.05, "#dcd6c8");
    arched(w, [t, 0, 2.5, 3.1], 0.07, "#4a4138");
    w.slab([t - 0.5, t + 0.5, 0, 2.2], 0.09, i > 2 ? "#8b9290" : WOOD);
    pane(w, [t, 4.6, 0.95, 1.6], {
      frame: "#dcd6c8",
      roller: [1, SHUTTER],
      border: 0.1,
    });
  }
}

function sanLorenzo(data: WorldData, at: At) {
  const site = new Site(data, at, "re-v571");
  const w = site.wall([6172.9, -2743.7]),
    L = w.length,
    c = L / 2,
    top = 13;
  const TRIM = "#f3dfae";
  w.slab([0, L, 0, 1.4], 0.14, "#d9d5ca");
  for (const t of [0.7, 4.3, L - 4.3, L - 0.7])
    w.slab([t - 0.45, t + 0.45, 1.4, top - 0.8], 0.14, TRIM);
  w.slab([0, L, 7.6, 8.4], 0.2, TRIM);
  w.slab([-0.2, L + 0.2, top - 0.8, top], 0.4, TRIM);
  doorway(w, c, 1.8, 3.3);
  gable(w, site.layers(), [c - 1.5, c + 1.5, 3.9, 0.7], 0.4, TRIM);
  pane(w, [c, 9, 2, 2.6], { frame: TRIM, glass: GLASS, border: 0.25 });
  gable(
    w,
    site.layers(),
    [-0.3, L + 0.3, top, 3.4],
    0.3,
    "#ecc67c",
    false,
    TRIM,
  );
  cross(w, c, top + 3.3);
  const long = site.wall([6184, -2737.2]);
  for (const k of [0.25, 0.55, 0.85])
    arched(long, [long.length * k, 10.2, 1, 1.7], 0.06, GLASS);
  const aisle = new Site(data, at, "re-v570").wall([6184, -2735.9]);
  aisle.slab([0, aisle.length, 0, 1.2], 0.08, "#d9d5ca");
  aisle.slab([0, aisle.length, 8.5, 9.4], 0.2, TRIM);
  // Bells of the eastern tower.
  for (const b of new Site(data, at, "re-v568").walls())
    if (b.length > 2)
      arched(b, [b.length / 2, 21.6, 1.2, 2.6], 0.05, "#3a3c40");
}

/** Votive church in the meadow: pale plaster, blind frames, no window. */
function gandino(data: WorldData, at: At, nav: Navigation) {
  const site = new Site(data, at, "re-v1568");
  const w = site.wall([7427.4, -3022.9]),
    L = w.length,
    c = L / 2,
    top = 8.6;
  const PALE = "#efece3",
    PANEL = "#c4b3a4";
  w.slab([0, L, 0, 0.8], 0.16, "#cfcabf");
  for (const t of [0.45, 2.35, L - 2.35, L - 0.45]) {
    w.slab([t - 0.33, t + 0.33, 0.8, 7], 0.16, PALE);
    // Fluting.
    for (const k of [-0.16, 0, 0.16])
      w.slab([t + k - 0.03, t + k + 0.03, 3, 6.6], 0.19, "#d8d3c7");
    w.slab([t - 0.42, t + 0.42, 6.7, 7.05], 0.26, PALE);
  }
  w.slab([0, L, 7.05, 7.7], 0.2, PALE);
  w.slab([-0.35, L + 0.35, 8.1, 8.6], 0.6, PALE);
  doorway(w, c, 1.35, 2.5);
  arched(w, [c, 3.6, 2.1, 3], 0.14, PALE);
  arched(w, [c, 3.85, 1.6, 2.4], 0.17, PANEL);
  w.slab([c - 1.2, c + 1.2, 3.45, 3.62], 0.3, PALE);
  for (const t of [1.4, L - 1.4]) {
    arched(w, [t, 4.1, 1, 2.2], 0.12, PALE);
    arched(w, [t, 4.3, 0.68, 1.75], 0.15, PANEL);
    w.slab([t - 0.55, t + 0.55, 3.9, 4.08], 0.26, PALE);
  }
  for (const [t, y] of [
    [c, 6.6],
    [1.4, 6.3],
    [L - 1.4, 6.3],
  ])
    onWall(w, t, 0.18).box(0, y, 0, 0.16, 0.34, 0.12, PALE, 0.05);
  gable(
    w,
    site.layers(),
    [-0.35, L + 0.35, top, 2.3],
    0.35,
    "#ddd6ca",
    false,
    PALE,
  );
  for (const t of [0.1, L - 0.1]) pinnacle(w, t, top + 0.05, 0.9);
  cross(w, c, top + 2.2);
  for (const b of new Site(data, at, "re-v1569").walls())
    arched(b, [b.length / 2, 14, 0.95, 2.1], 0.05, "#3a3c40");
  // Board with its history, by the path.
  const board: Point = [7419.5, -3031.5];
  const m = new Prop(at(board), board, -1.9, "detail");
  for (const x of [-0.7, 0.7]) m.box(x, 0, 0, 0.1, 2, 0.1, "#6b4a33");
  m.box(0, 0.9, 0.02, 1.4, 0.95, 0.06, "#eee9da");
  m.box(0, 1.95, 0, 1.8, 0.1, 0.5, "#6b4a33");
  nav.addObstacle(board, 0.7);
}

const LEAF: Pane = {
  frame: "#e8e4da",
  roller: [1, SHUTTER],
  border: 0.17,
};
/** Doors with a low arch below, shuttered windows above. */
function storeys(w: Wall, n: number, high: number, doors: boolean) {
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) * w.length) / n;
    if (doors) {
      w.slab([t - 0.8, t + 0.8, 0, 2.95], 0.08, "#e8e4da");
      w.slab([t - 0.55, t + 0.55, 0, 2.7], 0.11, "#8c8168");
      w.slab([t - 0.4, t + 0.4, 0.8, 2.45], 0.13, GLASS);
      w.slab([t - 0.03, t + 0.03, 0, 2.7], 0.15, "#8c8168");
    } else pane(w, [t, 1.1, 1, 1.7], LEAF);
    pane(w, [t, high, 1.05, 1.75], LEAF);
    w.slab([t - 0.55, t + 0.55, high + 1.85, high + 2.02], 0.09, "#e8e4da");
  }
}
function clock(w: Wall, t: number) {
  const m = onWall(w, t, 0.35);
  m.box(0, 2.95, 0, 0.75, 0.75, 0.2, "#d6d4cc");
  m.box(0, 3, 0.11, 0.62, 0.62, 0.02, "#f7f7f2");
  m.box(0, 3.3, 0.13, 0.04, 0.24, 0.02, IRON);
  m.box(0.08, 3.3, 0.13, 0.18, 0.04, 0.02, IRON);
}

function stationSopra(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const site = new Site(data, at, "re-v1887");
  for (const w of site.walls()) {
    const L = w.length,
      long = L > 15;
    w.slab([0, L, 0, 0.6], 0.08, "#dcd8cd");
    w.slab([0, L, 3.75, 4], 0.1, "#e8e4da");
    for (const t of [0, L - 0.55])
      w.slab([t, t + 0.55, 0, 7.9], 0.09, "#e8e4da");
    storeys(w, long ? 4 : 2, 4.7, long);
    if (long) clock(w, L * 0.625);
    else
      signs.add(
        "REMEDELLO SOPRA",
        w,
        L / 2,
        4.1,
        3.6,
        site.floor,
        "#efece2",
        0.11,
        0.45,
        "#6f3f6b",
      );
  }
  hipRoof(site, 8, 2, "#a9654a");
  // Shelter for bicycles, with a curved cover.
  const p: Point = [6694.5, -2601];
  const m = new Prop(at(p, elevation), p, 0.3 + Math.PI / 2, "detail");
  for (const x of [-3, 0, 3]) {
    m.box(x, 0, -0.8, 0.08, 2.1, 0.08, IRON);
    m.bar([x - 0.6, 0.35, 0.2], [x + 0.6, 0.35, 0.2], 0.03, 0.03, "#9aa0a2", 5);
  }
  m.slab(
    [
      [-3.3, 2.05],
      [3.3, 2.05],
      [3.3, 2.15],
      [-3.3, 2.15],
    ],
    -1,
    1,
    "#6b5b4a",
  );
  for (const x of [-3, 0, 3]) nav.addObstacle(m.spot(x, -0.8), 0.15);
  bench(at, nav, [6714.6, -2589.6], 0.3 + Math.PI / 2);
}

function stationSotto(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const site = new Site(data, at, "re-v388");
  const name = (w: Wall, t: number, y: number) =>
    signs.add(
      "REMEDELLO SOTTO",
      w,
      t,
      y,
      3.6,
      site.floor,
      "#17509e",
      0.1,
      0.6,
      "#ffffff",
    );
  const { ring } = site;
  for (const w of site.walls()) {
    const L = w.length,
      long = L > 10;
    w.slab([0, L, 0, 0.5], 0.08, "#cfcabd");
    storeys(w, long ? 3 : 1, 4.4, long);
    if (long) {
      clock(w, L / 3);
      name(w, L * 0.7, 3.45);
      continue;
    }
    name(w, L / 2, 3.45);
    gable(
      w,
      site.layers(),
      [0, L, 7.3, 1.9],
      0.02,
      "#eee8d8",
      false,
      "#7d5a4a",
    );
    onWall(w, L / 2, 0).bar(
      [0, 7.75, 0],
      [0, 7.75, 0.1],
      0.4,
      0.4,
      "#e8e4da",
      14,
    );
    onWall(w, L / 2, 0).bar(
      [0, 7.75, 0],
      [0, 7.75, 0.14],
      0.28,
      0.28,
      GLASS,
      14,
    );
  }
  gabled(site, ring, at);
  bench(at, nav, [7438.4, -248.6], 0.3 + Math.PI / 2);
}

/** Two slopes between the gables on the short sides. */
function gabled(site: Site, ring: Point[], at: At) {
  const layers = at(ring[0], site.floor);
  const span = (i: number) =>
    Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]);
  const first = span(0) > span(1) ? 0 : 1;
  const c = (i: number) => ring[i % 4];
  const [a, b, d, e] = [c(first), c(first + 1), c(first + 2), c(first + 3)];
  const l = span(first);
  const dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const half = Math.hypot(d[0] - b[0], d[1] - b[1]) / 2;
  const ridge = (p: Point, q: Point, s: number): [number, number, number] => [
    (p[0] + q[0]) / 2 + dir[0] * s,
    9.25,
    (p[1] + q[1]) / 2 + dir[1] * s,
  ];
  const out = [(b[0] - d[0]) / (2 * half), (b[1] - d[1]) / (2 * half)];
  const eave = (p: Point, s: number, k: number): [number, number, number] => [
    p[0] + dir[0] * s + out[0] * k,
    7.15,
    p[1] + dir[1] * s + out[1] * k,
  ];
  const [r0, r1] = [ridge(a, e, -0.6), ridge(b, d, 0.6)];
  for (const [p, q, x, y] of [
    [eave(a, -0.6, 0.6), eave(b, 0.6, 0.6), r1, r0],
    [eave(d, 0.6, -0.6), eave(e, -0.6, -0.6), r0, r1],
  ])
    for (const [layer, face] of [
      ["roof", [q, p, y, x]],
      ["plain", [p, q, x, y]],
    ] as const) {
      const n = l / 2.2,
        m = half / 2.2;
      layers[layer].quad(
        face[0],
        face[1],
        face[2],
        face[3],
        layer === "roof" ? "#7d5a4a" : "#6b4c3a",
        layer === "roof"
          ? [
              [n, 0],
              [0, 0],
              [0, m],
              [n, m],
            ]
          : undefined,
      );
    }
}

export function addRemedelloSites(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  sanDonato(data, at, nav);
  sanLorenzo(data, at);
  civicTower(data, at);
  arcade(data, at);
  gandino(data, at, nav);
  stationSopra(data, at, nav, signs);
  stationSotto(data, at, nav, signs);
}
