import type { Wall } from "./buildings";
import { noise, type Point } from "./geo";
import { addGhediAirbase } from "./ghedi-airbase";
import { addCapirola } from "./ghedi-capirola";
import { addGhediCemetery } from "./ghedi-cemetery";
import { addGhediMcdonalds } from "./ghedi-mcdonalds";
import { addGhediServices } from "./ghedi-services";
import { addGhediSquare } from "./ghedi-square";
import { arched, bays } from "./gottolengo-square";
import { door, front, saddle } from "./isorella-sites";
import { gable } from "./landmarks";
import { Prop } from "./monuments";
import { cross, pinnacle } from "./remedello-sites";
import { balusters, dress, middle, onWall, pane, Site } from "./site";
import { facing, outward } from "./street";
import { airmen, ghediLidl } from "./ghedi-lidl";
import { iperFamila } from "./supermarkets";
import { elevation } from "./terrain";
import type { Works } from "./town-code";

const WHITE = "#f1ede2",
  CREAM = "#efe3c4",
  WOOD = "#5a3423",
  GLASS = "#39464e",
  IRON = "#33302d",
  STONE = "#d3cdbf",
  TILES = "#a9705a";

/** Two orders of cream pilasters, a serliana between two statues. */
function parish({ data, at }: Works) {
  const nave = new Site(data, at, "gh-v8042");
  const w = nave.wall([-1287.4, -16322.1]),
    L = w.length,
    c = L / 2,
    top = 19.6;
  saddle(w, 35, L / 2 + 0.5, [top + 0.4, 4.2], TILES);
  front(nave, w, {
    wall: "#dcb06a",
    columns: [0.6, 2, 5.9],
    lower: 10.2,
    cornice: 11.6,
    top,
    rise: 4.4,
  });
  door(w, c, 2.4, 5);
  gable(w, nave.layers(), [c - 1.9, c + 1.9, 5.5, 1.5], 0.4, WHITE, true);
  for (const t of [3.9, L - 3.9]) {
    pane(w, [t, 3.4, 1.4, 5.2], { frame: CREAM, glass: "#2b2d2e", out: 0.1 });
    arched(w, [t, 12.7, 2, 4.4], 0.14, CREAM);
    arched(w, [t, 13, 1.4, 3.7], 0.17, "#c79a58");
    const saint = onWall(w, t, 0.4);
    saint.bar([0, 13, 0], [0, 15.1, 0], 0.4, 0.26, WHITE, 8);
    saint.ball(0, 15.4, 0, 0.23, WHITE);
  }
  arched(w, [c, 12.6, 3, 5], 0.16, CREAM);
  arched(w, [c, 12.6, 2.2, 4.5], 0.2, "#2b2d2e");
  for (const k of [-2.3, 2.3])
    pane(w, [c + k, 12.9, 1, 2.3], {
      frame: CREAM,
      glass: "#2b2d2e",
      out: 0.1,
    });
  balusters(w, [c - 1.4, c + 1.4], 12.1, 0.35, WHITE);
  for (const t of [0.6, L - 0.6]) pinnacle(w, t, top + 0.2, 1.7);
  cross(w, c, top + 4.3);
  // Paired little arches under the eaves of the brick sides.
  for (const p of [
    [-1271.5, -16309],
    [-1275.1, -16331.3],
  ] as Point[]) {
    const side = nave.wall(p);
    side.slab([0, side.length, top - 0.2, top + 0.3], 0.45, "#6b4a38");
    for (let t = 3; t < side.length - 2; t += 5.2)
      for (const k of [-0.65, 0.65]) {
        arched(side, [t + k, 16.6, 1.05, 2.1], 0.04, "#d8b48c");
        arched(side, [t + k, 16.8, 0.75, 1.7], 0.07, "#3a2f2a");
      }
  }

  const bell = new Site(data, at, "gh-v3109");
  for (const b of bell.walls()) {
    if (b.length < 4) continue;
    const k = b.length / 2;
    b.panel("brick", [0, b.length, 0, 14], 0.04, "#b9a58f");
    for (const y of [14, 21, 28.6])
      b.slab([-0.2, b.length + 0.2, y, y + 0.35], 0.22, STONE);
    const dial = onWall(b, k);
    dial.bar([0, 19.2, 0], [0, 19.2, 0.15], 1.25, 1.25, "#f7f6f0", 18);
    dial.box(0, 19.2, 0.18, 0.1, 0.9, 0.03, IRON);
    dial.box(0.28, 19.15, 0.18, 0.65, 0.1, 0.03, IRON);
    arched(b, [k, 22.3, 3.2, 5.6], 0.06, STONE);
    arched(b, [k, 22.5, 2.5, 5], 0.1, "#2c2723");
    dial.bar([0, 24, 0.1], [0, 25.5, 0.1], 0.75, 0.4, "#5f6a55", 10);
  }
}

/** Cream front with a broken pediment over the door, tower with merlons. */
function sanRocco({ data, at, nav }: Works) {
  const nave = new Site(data, at, "gh-v7238");
  const w = nave.wall([-779.5, -16868.8]),
    L = w.length,
    c = L / 2,
    top = 9;
  saddle(w, 15.6, L / 2 + 0.5, [top, 2.2], TILES);
  w.slab([0, L, 0, 0.75], 0.12, STONE);
  for (const t of [0, L - 0.7]) w.slab([t, t + 0.7, 0.75, 8], 0.12, "#e9ddb9");
  w.slab([-0.2, L + 0.2, 8, 8.3], 0.2, CREAM);
  w.slab([-0.35, L + 0.35, 8.7, 9.05], 0.45, CREAM);
  gable(
    w,
    nave.layers(),
    [-0.3, L + 0.3, 9, 2.4],
    0.2,
    "#e6d9b2",
    false,
    CREAM,
  );
  cross(w, c, top + 2.4);
  pane(w, [c, 6, 1.4, 1.6], { frame: STONE, glass: "#22282a", bars: true });
  w.slab([c - 0.25, c + 0.25, 5, 5.35], 0.05, STONE);
  door(w, c, 1.7, 3.1);
  gable(w, nave.layers(), [c - 1.5, c + 1.5, 3.6, 0.95], 0.35, "#e2d9c4");
  for (const k of [-2.3, 2.3]) {
    pane(w, [c + k, 1.2, 0.95, 0.9], {
      frame: "#e3d9bd",
      glass: "#22282a",
      bars: true,
      border: 0.05,
    });
    w.slab([c + k - 1, c + k + 1, 0.38, 0.5], 0.6, "#c4beb0");
    const p = w.point(c + k * 0.8, 4.5);
    new Prop(at(p), p, 0).bar([0, 0, 0], [0, 1, 0], 0.16, 0.14, "#d6d2c8", 8);
    nav.addObstacle(p, 0.2);
  }
  const side = nave.wall([-770.6, -16870.7]);
  for (const b of [side, nave.wall([-773.3, -16862.1])]) {
    pane(b, [b.length * 0.45, 4.6, 1, 2.5], {
      frame: "#d8cba6",
      glass: GLASS,
      bars: true,
    });
    b.slab([0, b.length, 0, 0.7], 0.08, STONE);
    b.slab([0, b.length, top - 0.3, top + 0.02], 0.4, "#6b4a38");
  }
  // Stone tower, open at the top under its merlons.
  const tower = new Site(data, at, "gh-v6819");
  for (const b of tower.walls()) {
    const t = b.length / 2;
    if (b.length < 1.2) continue;
    b.panel("brick", [0, b.length, 0, 19.4], 0.03, "#b3a08a");
    b.slab([-0.1, b.length + 0.1, 15.2, 15.5], 0.15, STONE);
    arched(b, [t, 15.8, 1, 2.4], 0.07, "#2c2723");
    b.slab([-0.12, b.length + 0.12, 19.1, 19.5], 0.2, "#a8937c");
    for (const k of [0.25, t, b.length - 0.25])
      b.slab([k - 0.2, k + 0.2, 19.5, 20.3], 0.18, "#a8937c", "plain", -0.2);
  }
}

/** White Baroque chapel with a curved gable. */
function caravaggio({ data, at }: Works) {
  const site = new Site(data, at, "gh-v5065");
  const w = site.wall([-1755, -16662.9]),
    L = w.length,
    c = L / 2,
    top = 7.6;
  w.slab([0, L, 0, 0.6], 0.12, STONE);
  for (const t of [0, L - 0.55]) w.slab([t, t + 0.55, 0.6, 6.6], 0.14, WHITE);
  w.slab([-0.15, L + 0.15, 6.6, 6.8], 0.22, WHITE);
  w.slab([-0.2, L + 0.2, top - 0.25, top + 0.05], 0.4, WHITE);
  gable(
    w,
    site.layers(),
    [0.5, L - 0.5, top, 1.7],
    0.15,
    "#eae5d8",
    true,
    WHITE,
  );
  for (const [t, y] of [
    [0.4, top],
    [c, top + 1.7],
    [L - 0.4, top],
  ])
    pinnacle(w, t, y, 0.65);
  pane(w, [c, 4.1, 1.05, 1.5], { frame: WHITE, glass: "#22282a", bars: true });
  gable(w, site.layers(), [c - 0.75, c + 0.75, 5.7, 0.35], 0.1, WHITE, true);
  w.slab([c - 0.85, c + 0.85, 0, 2.9], 0.14, "#ddd5c3");
  arched(w, [c, 0, 1.3, 2.75], 0.18, "#6b3d25");
  w.slab([c - 0.02, c + 0.02, 0, 2.6], 0.2, "#3a1f12");
  gable(w, site.layers(), [c - 0.95, c + 0.95, 2.95, 0.4], 0.2, WHITE, true);
  for (const k of [-2, 2])
    pane(w, [c + k, 1.35, 0.5, 0.6], {
      frame: "#ddd5c3",
      glass: "#22282a",
      bars: true,
      border: 0.1,
    });
  const low = new Site(data, at, "gh-v7557");
  const s = low.wall([-1755.3, -16671.1]);
  s.slab([0.9, 1.9, 0, 2.1], 0.08, WOOD);
  s.slab([0, s.length, 4.9, 5.15], 0.3, "#6b4a38");
  const m = new Prop(low.layers(), middle(low.ring.slice(1)), outward(s));
  for (const x of [-0.45, 0.45]) m.box(x, 5.4, 0, 0.3, 1.7, 0.7, WHITE);
  m.box(0, 7.1, 0, 1.5, 0.25, 1, TILES, 0.15);
}

/** Brick hall whose grey roof runs out over four pillars. */
function campagnola({ data, at, nav }: Works) {
  const site = new Site(data, at, "gh-v5905");
  const w = site.wall([-1757.8, -17558.3]),
    L = w.length,
    c = L / 2,
    top = 7.6,
    out = 5;
  const ROOF = "#8c8b87",
    FAWN = "#e3cfae";
  saddle(w, 24, L / 2 + 0.7, [top, 2.3], ROOF);
  const p0 = w.point(0, out),
    p1 = w.point(L, out);
  const fore = facing(p0, p1, w.point(c, out + 5), site.layers());
  saddle(fore, out, L / 2 + 0.7, [top, 2.3], ROOF);
  fore.slab([-0.5, L + 0.5, top - 0.9, top], 0.05, FAWN, "plain", -0.3);
  gable(
    fore,
    site.layers(),
    [-0.6, L + 0.6, top, 2.3],
    0.05,
    FAWN,
    false,
    "#6f6a62",
  );
  for (const t of [0.35, L * 0.3, L * 0.7, L - 0.35]) {
    fore.slab([t - 0.22, t + 0.22, 0, top - 0.9], 0, "#bab5aa", "plain", -0.45);
    nav.addObstacle(fore.point(t, -0.22), 0.35);
  }
  const crucifix = onWall(fore, c, 0.12);
  crucifix.box(0, top - 0.7, 0, 0.12, 2.5, 0.1, "#7d5b3c");
  crucifix.box(0, top + 0.9, 0, 1.4, 0.12, 0.1, "#7d5b3c");
  w.slab([0, L, 6, top], 0.04, "#6a4a36");
  w.slab([c - 3, c + 3, 0, 4.4], 0.1, "#c9c2b4");
  w.slab([c - 2.2, c + 2.2, 0, 3.6], 0.15, GLASS);
  for (let i = 0; i <= 6; i++) {
    const t = c - 2.2 + (i * 4.4) / 6;
    w.slab([t - 0.05, t + 0.05, 0, 3.6], 0.19, "#d9b77a");
  }
  for (const p of [
    [-1763.2, -17567.6],
    [-1750, -17568.2],
  ] as Point[]) {
    const b = site.wall(p);
    b.panel("detail", [0.4, b.length - 0.4, 6.3, 7.3], 0.05, GLASS);
    for (let t = 0.4; t < b.length; t += 3)
      b.slab([t - 0.2, t + 0.2, 0, top], 0.12, "#bab5aa");
  }
}

/** Rusticated ground floor, green arched doors and the flags. */
function townHall({ data, at, signs }: Works) {
  const site = new Site(data, at, "gh-v3392");
  const GREEN = "#3f6650",
    BLIND = { frame: WHITE, glass: GLASS, leaves: GREEN, border: 0.1 };
  const w = site.wall([-1279.4, -16277.8]),
    L = w.length,
    n = 5;
  w.slab([0, L, 0, 0.45], 0.1, STONE);
  for (let y = 0.6; y < 3.6; y += 0.5)
    w.panel("detail", [0, L, y, y + 0.05], 0.02, "#c9a75f");
  w.slab([0, L, 3.7, 4.35], 0.05, "#e0a052");
  w.slab([0, L, 4.35, 4.5], 0.12, WHITE);
  w.slab([-0.3, L + 0.3, 7.3, 7.55], 0.5, "#6b4a38");
  for (const t of [0, L - 0.55])
    for (let y = 0.45, i = 0; y < 7.2; y += 0.45, i++)
      w.slab([t, t + (i % 2 ? 0.55 : 0.4), y, y + 0.4], 0.07, WHITE);
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) * L) / n;
    arched(w, [t, 0, 2.1, 3.1], 0.06, "#ddc17f");
    arched(w, [t, 0, 1.75, 2.9], 0.1, GREEN);
    w.slab([t - 0.02, t + 0.02, 0, 2.6], 0.12, "#22382b");
    pane(w, [t, 4.9, 1, 1.75], BLIND);
  }
  signs.add(
    "MUNICIPIO",
    w,
    L / 2,
    4.02,
    4.4,
    site.floor,
    "#e0a052",
    0.09,
    0.5,
    "#5a3423",
  );
  const wing = site.wall([-1300.6, -16285.8]);
  bays(wing, 6, [
    { y: 1.1, w: 0.95, h: 1.5, pane: BLIND },
    { y: 4.7, w: 0.95, h: 1.6, pane: BLIND },
  ]);
  wing.slab([0, wing.length, 7.3, 7.55], 0.45, "#6b4a38");
  // Outside stairs of the yellow wing on the right.
  const right = new Site(data, at, "gh-v8713").wall([-1263.1, -16279.2]);
  const R = right.length;
  right.slab([-0.3, R + 0.3, 7.7, 8], 0.4, "#6b4a38");
  right.slab([R * 0.62 - 0.5, R * 0.62 + 0.5, 3.2, 5.4], 0.08, GREEN);
  for (let i = 0; i < 12; i++)
    right.slab([i * 0.36, (i + 1) * 0.36, 0, 0.27 * (i + 1)], 1.3, STONE);
  right.slab([12 * 0.36, 12 * 0.36 + 1.6, 0, 3.24], 1.3, STONE);
  const p = w.point(L * 0.42, 0.6);
  const m = new Prop(at(p, site.floor + 4.4), p, outward(w), "detail");
  for (const k of [-1.2, 0, 1.2]) m.flag(k, 0, 2.6);
}

/** Two storeys on grey stone, the blue sign on the long sides. */
function station({ data, at, signs }: Works) {
  const site = new Site(data, at, "gh-v1356");
  for (const w of site.walls()) {
    const L = w.length,
      long = L > 12;
    if (L < 5) continue;
    w.panel("brick", [0, L, 0, 3.5], 0.04, "#a9a59b");
    w.slab([0, L, 3.5, 3.7], 0.1, STONE);
    w.slab([-0.3, L + 0.3, 7.3, 7.55], 0.6, "#5d4437");
    const n = long ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * L) / n;
      pane(w, [t, 4.7, 1.05, 1.7], {
        frame: "#e2d6b8",
        roller: [1, "#a4705f"],
        border: 0.08,
      });
      if (!long) continue;
      const shut = i === 0;
      w.slab([t - 0.75, t + 0.75, 0, 2.8], 0.09, "#cfcabd");
      w.slab([t - 0.6, t + 0.6, 0, 2.65], 0.12, shut ? "#6b4a38" : GLASS);
      w.slab([t - 0.03, t + 0.03, 0, 2.65], 0.14, "#cfcabd");
    }
    if (long)
      signs.add(
        "Ghedi",
        w,
        L / 2,
        4.1,
        2.6,
        site.floor,
        "#1b4b9b",
        0.2,
        0.6,
        "#ffffff",
      );
  }
}

/** Salmon box with the name in letters over two rolling shutters. */
function gabbiano({ data, at, signs }: Works) {
  const site = new Site(data, at, "gh-v9147");
  const w = site.wall([-1171, -16592.5]),
    L = w.length,
    c = L / 2,
    H = 8.2,
    PINK = "#cf9d78",
    DARK = "#9a7258",
    SHUT = "#b3aaa0";
  for (const b of site.walls()) {
    b.slab([-0.15, b.length + 0.15, H - 0.1, H + 0.35], 0.3, "#a98469");
    b.slab([0, b.length, H - 1.1, H - 0.95], 0.06, "#e0b795");
  }
  for (const [a, b] of [
    [0, c - 3.6],
    [c + 3.6, L],
  ])
    w.slab([a, b, 0, H - 1.1], 0.25, PINK, "plaster");
  for (const t of [1.7, L - 1.7])
    pane(w, [t, 5.4, 1, 1.1], { frame: DARK, roller: [1, SHUT], out: 0.25 });
  for (let i = 0; i < 4; i++)
    pane(w, [c + (i - 1.5) * 1.25, 5.8, 0.95, 0.9], {
      frame: DARK,
      roller: [1, SHUT],
      border: 0.08,
    });
  signs.add(
    "CINEMA TEATRO IL GABBIANO",
    w,
    c,
    4.95,
    6.2,
    site.floor,
    PINK,
    0.06,
    0.55,
    "#6b4c38",
  );
  w.slab([c - 3.7, c + 3.7, 3.85, 4.15], 1.5, "#a98469");
  for (const k of [-1.65, 1.65]) {
    w.slab([c + k - 1.5, c + k + 1.5, 0.4, 3.6], 0.08, SHUT);
    for (let y = 0.6; y < 3.6; y += 0.3)
      w.panel(
        "detail",
        [c + k - 1.5, c + k + 1.5, y, y + 0.04],
        0.1,
        "#857d74",
      );
  }
  for (const [i, y] of [0.13, 0.26, 0.4].entries())
    w.slab([c - 4, c + 4, 0, y], 1.8 - i * 0.35, "#aaa59b");
  w.slab([0.5, 3, 1.2, 3], 0.4, "#2b2f33");
  w.slab([0.7, 1.7, 1.4, 2.8], 0.42, "#d9d2c0");
  w.slab([1.85, 2.8, 1.4, 2.8], 0.42, "#c65a45");
  // Emergency exits on the car park.
  const side = site.wall([-1166.6, -16584.2]);
  for (const t of [2, side.length - 2])
    side.slab([t - 0.75, t + 0.75, 0, 2.3], 0.06, "#8d6148");
  side.slab([side.length / 2 - 2, side.length / 2 + 2, 1, 6.4], 0.05, SHUT);
}

/** Children's paintings under a ribbon of windows. */
function school({ data, at }: Works) {
  const site = new Site(data, at, "gh-v8957"),
    H = 7;
  const PAINT = [
    "#3f9fd0",
    "#e2574c",
    "#f2c230",
    "#58a558",
    "#f0f0ea",
    "#8a62b0",
    "#ee8a3c",
  ];
  for (const w of site.walls()) {
    const L = w.length;
    if (L < 4) continue;
    w.panel("detail", [0, L, 4.4, 6], 0.05, "#35424a");
    w.slab([-0.3, L + 0.3, H - 0.7, H + 0.15], 0.6, "#c6c5bf");
    const n = Math.max(1, Math.round(L / 3.3));
    for (let i = 0; i <= n; i++) {
      const t = (i * L) / n;
      w.slab(
        [Math.max(0, t - 0.2), Math.min(L, t + 0.2), 0, H - 0.7],
        0.25,
        "#c6c5bf",
      );
      if (i === n) break;
      const x0 = t + 0.35,
        width = L / n - 0.7;
      w.panel("detail", [x0, x0 + width, 0.3, 2.4], 0.05, PAINT[(i * 2) % 7]);
      for (let k = 0; k < 7; k++) {
        const [u, v, s] = [1, 2, 3].map((j) => noise(i * 7 + k, L, j));
        const size = 0.25 + s * 0.4;
        const a = x0 + u * (width - size),
          y = 0.4 + v * (1.9 - size);
        w.panel(
          "detail",
          [a, a + size, y, y + size],
          0.06 + k * 0.005,
          PAINT[(i * 2 + 1 + k) % 7],
        );
      }
    }
  }
}

/** Villa Mondella: baroque frames, portal and the white turret. */
function mondella({ data, at }: Works) {
  const site = new Site(data, at, "gh-v7703");
  const LEAF = "#5b7f78",
    H = 8.9;
  const ends = site.wall([-1387, -16382]),
    long = site.wall([-1400.7, -16386.1]);
  for (const [w, n] of [
    [ends, 3],
    [long, 9],
  ] as [Wall, number][]) {
    const L = w.length;
    w.slab([0, L, 0, 1.2], 0.08, "#9d948a");
    w.slab([-0.3, L + 0.3, H - 0.25, H], 0.8, "#4a352a");
    for (const t of w === ends ? [0] : [L - 0.6])
      for (let y = 1.2, i = 0; y < 5; y += 0.5, i++) {
        const size = i % 2 ? 0.6 : 0.9;
        const a = t ? L - size : 0;
        w.slab([a, a + size, y, y + 0.46], 0.05, "#e3d0ab");
      }
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * L) / n;
      pane(w, [t, 4.9, 1.05, 1.95], { frame: "#cfc4b2", leaves: LEAF });
      gable(
        w,
        site.layers(),
        [t - 0.7, t + 0.7, 6.95, 0.45],
        0.02,
        "#cfc4b2",
        true,
        "#cfc4b2",
      );
      const oval = onWall(w, t);
      oval.bar([0, 7.85, 0], [0, 7.85, 0.08], 0.36, 0.36, "#cfc4b2", 10);
      oval.bar([0, 7.85, 0], [0, 7.85, 0.11], 0.24, 0.24, "#2b2d2e", 10);
      if (w === long || i === 1)
        pane(w, [t, 2, 0.7, 1], {
          frame: "#cfc4b2",
          glass: "#2b2d2e",
          bars: true,
          border: 0.08,
        });
    }
  }
  const t = ends.length * 0.84;
  arched(ends, [t, 0, 2, 3.5], 0.14, "#c9bfae");
  arched(ends, [t, 0, 1.45, 3], 0.18, "#3a2a22");
  gable(
    ends,
    site.layers(),
    [t - 1.2, t + 1.2, 3.4, 0.9],
    0.2,
    "#c9bfae",
    true,
    "#c9bfae",
  );
  const arms = onWall(ends, ends.length / 2 + 0.2);
  arms.bar([0, 4.0, 0], [0, 4.0, 0.15], 0.5, 0.5, "#c9bfae", 8);
  arms.box(0, 5.2, 0.05, 0.9, 0.55, 0.1, "#c9bfae");

  const turret = new Site(data, at, "gh-v3369");
  for (const b of turret.walls()) {
    const k = b.length / 2;
    b.slab([-0.12, b.length + 0.12, 12.4, 12.7], 0.15, WHITE);
    b.slab([-0.3, b.length + 0.3, 16.2, 16.6], 0.45, WHITE);
    for (const s of [-0.85, 0.85]) {
      arched(b, [k + s, 13, 1.5, 2.8], 0.05, "#d6cfbf");
      arched(b, [k + s, 13, 1.2, 2.6], 0.08, "#7d9096");
    }
  }
  // Round chimneys with little hats along the northern eaves.
  for (const [i, k] of [4.8, 7.4, 10, 12.4].entries()) {
    const m = onWall(long, k, -2.8 - (i % 2) * 0.8);
    m.bar([0, 9, 0], [0, 12, 0], 0.42, 0.42, "#8d7863", 8);
    m.bar([0, 12, 0], [0, 12.3, 0], 0.7, 0.7, "#6b594b", 8);
    m.bar([0, 12.3, 0], [0, 13, 0], 0.36, 0.36, "#8d7863", 8);
    m.bar([0, 13, 0], [0, 13.5, 0], 0.62, 0.08, "#6b594b", 8);
  }
}

/** Loggetta delle Grida: arches on columns, open towards the square. */
function loggetta({ at, nav }: Works) {
  const ring: Point[] = [
    [-1326.4, -16250.8],
    [-1328.2, -16260.2],
    [-1321.9, -16261.3],
    [-1319.1, -16249.7],
  ];
  const c = middle(ring),
    floor = elevation(c),
    layers = at(c, floor);
  const [A, B, C, D] = ring,
    PLASTER = "#dcc3a9",
    H = 4.3;
  for (const [a, b, n] of [
    [D, C, 3],
    [A, D, 2],
    [B, C, 2],
  ] as [Point, Point, number][]) {
    const far: Point = [2 * a[0] - c[0], 2 * a[1] - c[1]];
    const w = facing(a, b, far, layers),
      pitch = w.length / n;
    for (let i = 0; i < n; i++) {
      const m = onWall(w, (i + 0.5) * pitch);
      m.arch(pitch / 2, pitch / 2 - 0.22, 2.2, H, -0.35, 0, PLASTER);
    }
    for (let i = 0; i <= n; i++) {
      const p = w.point(
        Math.min(w.length - 0.2, Math.max(0.2, i * pitch)),
        -0.18,
      );
      const m = new Prop(layers, p, 0);
      m.bar([0, 0, 0], [0, 2, 0], 0.24, 0.2, "#77716a", 8);
      m.box(0, 2, 0, 0.55, 0.2, 0.55, "#8d867d");
      nav.addObstacle(p, 0.35);
    }
  }
  const back = facing(A, B, c, layers),
    L = back.length;
  back.panel("plaster", [0, L, 0, H], 0.02, "#d3b7a0");
  back.panel("detail", [1.2, L - 1.2, 2.5, 3.8], 0.04, "#b98a5e");
  back.panel("detail", [2.4, L - 3, 2.8, 3.6], 0.05, "#d5b58c");
  back.panel("detail", [0.8, L - 0.8, 0.5, 2.3], 0.08, "#a9bcc0");
  nav.addWall(A, B);
  // Hipped roof with deep eaves.
  const eave = ring.map((p): [number, number, number] => [
    c[0] + (p[0] - c[0]) * 1.22,
    H - 0.1,
    c[1] + (p[1] - c[1]) * 1.14,
  ]);
  const peak: [number, number, number] = [c[0], H + 1.7, c[1]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [eave[i], eave[(i + 1) % 4]];
    layers.roof.tri(a, b, peak, TILES, [
      [0, 0],
      [4, 0],
      [2, 1.5],
    ]);
    layers.roof.tri(b, a, peak, TILES, [
      [0, 0],
      [4, 0],
      [2, 1.5],
    ]);
  }
  layers.plain.cap([[...ring, ring[0]]], 0.06, "#b5a898");
}

/** Concrete mushroom of the waterworks, measured on the orthophoto. */
function waterTower({ at, nav }: Works) {
  const p: Point = [-1357.5, -16966.4],
    m = new Prop(at(p), p, 0),
    GREY = "#c4c0b4";
  m.bar([0, 0, 0], [0, 27, 0], 1.9, 1.7, "#c9ab74", 16);
  m.bar([0, 25.5, 0], [0, 32.5, 0], 2, 7.4, GREY, 20);
  m.bar([0, 32.5, 0], [0, 35, 0], 7.4, 7.4, GREY, 20);
  m.bar([0, 35, 0], [0, 35.8, 0], 7.5, 2, "#ecebe5", 20);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2,
      [x, z] = [Math.sin(a), Math.cos(a)];
    m.bar(
      [x * 2.1, 25.6, z * 2.1],
      [x * 7.5, 32.5, z * 7.5],
      0.14,
      0.14,
      "#a9a599",
      4,
    );
    m.bar(
      [x * 7.5, 32.5, z * 7.5],
      [x * 7.5, 35, z * 7.5],
      0.14,
      0.14,
      "#a9a599",
      4,
    );
  }
  m.box(0, 0, 1.75, 1, 2.2, 0.4, "#5c6a6b");
  nav.addObstacle(p, 2.2);
}

/** Round steel silos beside the feed mill, seen from above. */
function silos({ at, nav }: Works) {
  for (const [x, z, r, h] of [
    [18, -13391, 7, 13],
    [47, -13403, 6, 12],
  ]) {
    const p: Point = [x, z];
    if (!nav.isFree(p, 1)) continue;
    const m = new Prop(at(p), p, 0);
    m.bar([0, 0, 0], [0, h, 0], r, r, "#b9bfc0", 18);
    m.bar([0, h, 0], [0, h + r * 0.45, 0], r + 0.15, 0.5, "#cdd2d2", 18);
    for (let y = 2; y < h; y += 2.2)
      m.bar([0, y, 0], [0, y + 0.12, 0], r + 0.08, r + 0.08, "#949b9c", 18);
    nav.addObstacle(p, r + 0.2);
  }
}

/** White stone sail on the roundabout by the Lidl. */
function sail({ at, nav }: Works) {
  const p = SAIL,
    m = new Prop(at(p), p, 0.6);
  m.box(0, 0, 0, 1.5, 0.5, 1.2, "#d6d2c6");
  m.box(0, 0.5, 0, 1.1, 0.7, 0.9, "#dedad0", 0.08);
  m.slab(
    [
      [-0.45, 1.2],
      [0.5, 1.2],
      [0.62, 2.4],
      [0.4, 3.7],
      [-0.25, 5],
    ],
    -0.2,
    0.2,
    "#e4e0d6",
  );
  nav.addObstacle(p, 1);
}
export const SAIL: Point = [-1385, -17030];

export function addGhediSites(works: Works) {
  parish(works);
  sanRocco(works);
  caravaggio(works);
  campagnola(works);
  townHall(works);
  station(works);
  gabbiano(works);
  school(works);
  mondella(works);
  loggetta(works);
  waterTower(works);
  silos(works);
  sail(works);
  addGhediSquare(works);
  iperFamila(works);
  ghediLidl(works);
  airmen(works);
  addCapirola(works);
  addGhediMcdonalds(works);
  addGhediCemetery(works);
  addGhediAirbase(works);
  addGhediServices(works);
  const { data, at, nav } = works;
  dress(new Site(data, at, "gh-v4060"), nav, {
    pitch: 3.4,
    rows: [0, 1, 2, 3, 4].map((k) => ({
      y: 4.4 + k * 3.1,
      w: 1.2,
      h: 1.5,
      pane: { frame: WHITE, roller: [0.5, "#b0713f"] },
    })),
    bands: [1, 2, 3, 4, 5].map((k) => [
      k * 3.1 + 0.6,
      k * 3.1 + 0.8,
      0.1,
      WHITE,
    ]),
  });
}
