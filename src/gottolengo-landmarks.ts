import { Wall } from "./buildings";
import { PARISH_TOWER } from "./gottolengo";
import { front, gable } from "./landmarks";
import { BRONZE, Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { onWall, pane, Site } from "./site";
import type { At } from "./street";
import type { WorldData } from "./types";
import { elevation } from "./terrain";

const CREAM = "#e5dfcb",
  WHITE = "#f3eee1",
  STONE = "#dedbd1";

function statue(m: Prop, y: number, height: number, color: string) {
  m.box(0, y, 0, height * 0.3, height * 0.12, height * 0.3, color);
  m.box(
    0,
    y + height * 0.12,
    0,
    height * 0.27,
    height * 0.6,
    height * 0.22,
    color,
    height * 0.06,
  );
  m.ball(0, y + height * 0.84, 0, height * 0.105, color);
  for (const k of [-1, 1])
    m.bar(
      [k * height * 0.12, y + height * 0.65, 0],
      [k * height * 0.26, y + height * 0.42, height * 0.08],
      height * 0.055,
      height * 0.04,
      color,
      6,
    );
}

/** Two orders, portal and pediment after the west-facade photograph. */
function parish(data: WorldData, at: At, signs: Signs) {
  const site = new Site(data, at, "go-v89");
  const w = site.wall([-1833, -3856]),
    L = w.length,
    c = L / 2;
  const pilasters = [0.7, 5.2, L - 5.2, L - 0.7];
  front(w, {
    height: 27.7,
    wall: CREAM,
    out: 0.12,
    pilasters,
    bands: [13.5, 14.5, 27.4],
    bays: [["woodDoor", c, 0.15, 2.8, 7.6]],
  });
  for (const t of pilasters)
    for (const [bottom, top] of [
      [0.8, 13],
      [15, 26.9],
    ]) {
      w.slab([t - 0.55, t + 0.55, bottom, bottom + 0.3], 0.4, WHITE);
      w.slab([t - 0.6, t + 0.6, top - 0.45, top], 0.45, WHITE);
      for (const side of [-0.37, 0.37])
        onWall(w, t + side, 0.53).bar(
          [0, top - 0.35, 0],
          [0, top - 0.35, 0.12],
          0.18,
          0.18,
          WHITE,
          8,
        );
    }
  for (const t of [2.95, L - 2.95])
    for (const [bottom, top] of [
      [2.3, 11.7],
      [16.4, 25.3],
    ]) {
      w.slab([t - 1.25, t + 1.25, bottom, top], 0.2, WHITE);
      w.panel(
        "plain",
        [t - 1.02, t + 1.02, bottom + 0.25, top - 0.25],
        0.22,
        "#d5ceba",
      );
    }
  for (const k of [-1, 1])
    w.slab([c + k * 1.7 - 0.2, c + k * 1.7 + 0.2, 0, 8.6], 0.35, WHITE);
  w.slab([c - 2, c + 2, 7.8, 8.7], 0.4, WHITE);
  gable(w, site.layers(), [c - 2.2, c + 2.2, 8.8, 1.3], 0.4, CREAM);
  signs.add(
    "D.O.M.",
    w,
    c,
    8.05,
    2.1,
    site.floor,
    WHITE,
    0.43,
    0.35,
    "#716953",
  );
  const window = new Wall(w.point(0, 0.18), w.point(L, 0.18), w.layers);
  pane(window, [c, 17.4, 3.2, 6.5], {
    frame: WHITE,
    glass: "#4b5a61",
    border: 0.3,
  });
  w.slab([c - 2.2, c + 2.2, 24.3, 24.65], 0.4, WHITE);
  gable(w, site.layers(), [-0.2, L + 0.2, 27.7, 4], 0.3, CREAM);
  statue(onWall(w, c, 0), 31.9, 2.5, WHITE);
  const christ = onWall(w, c + 0.9, 0);
  christ.box(0, 32.5, 0, 0.1, 2.7, 0.1, "#777266");
  christ.box(0, 34.1, 0, 1.1, 0.1, 0.1, "#777266");
  for (const t of [0.5, L - 0.5]) {
    statue(onWall(w, t, 0.2), 14.7, 2.15, WHITE);
    const urn = onWall(w, t, 0);
    urn.bar([0, 27.8, 0], [0, 28.5, 0], 0.25, 0.45, WHITE, 8);
    urn.ball(0, 28.65, 0, 0.3, WHITE);
  }

  const m = new Prop(at(PARISH_TOWER, site.floor), PARISH_TOWER, 0.074);
  m.box(0, 0, 0, 5.6, 32.2, 5.6, CREAM);
  for (const x of [-2.5, 2.5])
    for (const z of [-2.5, 2.5]) m.box(x, 0, z, 0.5, 37.5, 0.5, WHITE);
  for (const y of [26, 31.6, 37.3]) m.box(0, y, 0, 6.1, 0.45, 6.1, WHITE);
  m.box(0, 32, 0, 5.5, 5.3, 5.5, CREAM);
  for (let side = 0; side < 4; side++) {
    const face = new Prop(
      at(PARISH_TOWER, site.floor),
      PARISH_TOWER,
      0.074 + (side * Math.PI) / 2,
    );
    face.box(0, 32.6, 2.81, 2.7, 2.9, 0.05, "#353c3b");
    face.bar([0, 35.5, 2.8], [0, 35.5, 2.88], 1.35, 1.35, "#353c3b", 16);
    face.bar([0, 33.2, 2.92], [0, 34, 2.92], 0.6, 0.25, BRONZE, 10);
  }
  const crown = new Prop(at(PARISH_TOWER, site.floor), PARISH_TOWER, 0.074);
  crown.bar([0, 37.8, 0], [0, 39.2, 0], 2.8, 2.5, WHITE, 8);
  crown.bar([0, 39.2, 0], [0, 40.5, 0], 2.5, 3.2, "#626568", 8);
  crown.bar([0, 40.5, 0], [0, 43.5, 0], 3.2, 0.25, "#555b5e", 8);
  crown.bar([0, 43.5, 0], [0, 45.8, 0], 0.07, 0.05, "#3d4344", 6);
  crown.box(0, 44.8, 0, 0.9, 0.09, 0.09, "#3d4344");
}

/** White memorial shaft, bronze figure and paired Ionic approach columns. */
function memorial(at: At, nav: Navigation, signs: Signs) {
  const p: [number, number] = [-2004.8, -3918.5];
  const m = new Prop(at(p), p, -0.12);
  for (let i = 0; i < 3; i++)
    m.box(0, i * 0.2, 0, 4.8 - i * 0.7, 0.2, 4 - i * 0.6, STONE);
  m.box(0, 0.6, 0, 2.8, 1.4, 2.3, STONE, 0.35);
  m.box(0, 2, 0, 2.2, 0.3, 1.8, WHITE);
  m.box(0, 2.3, 0, 1.65, 6.6, 1.35, STONE, 0.18);
  for (const y of [2.6, 8.8, 9.1]) m.box(0, y, 0, 1.9, 0.18, 1.6, WHITE);
  m.bar([0, 9.3, 0], [0, 10.15, 0], 0.22, 0.17, BRONZE, 6);
  m.bar([0, 10.15, 0], [0, 10.8, 0], 0.17, 0.02, BRONZE, 6);
  statue(new Prop(at(p), m.spot(0, 1.15), -0.12), 1.65, 2.1, BRONZE);
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10;
    m.ball(
      Math.sin(a) * 0.43,
      1.65 + Math.cos(a) * 0.47,
      1.57,
      0.12,
      "#48633e",
    );
  }
  for (const [i, color] of ["#368250", "#eeeae0", "#b93433"].entries())
    m.box((i - 1) * 0.12, 0.65, 1.65, 0.1, 0.75, 0.05, color);
  nav.addObstacle(p, 2.05);
  for (const x of [-3.3, 3.3]) {
    m.box(x, 0, 6, 0.95, 0.23, 0.95, STONE);
    m.bar([x, 0.23, 6], [x, 2.9, 6], 0.33, 0.3, STONE, 12);
    m.box(x, 2.9, 6, 0.9, 0.15, 0.75, WHITE);
    for (const side of [-0.3, 0.3])
      m.bar(
        [x + side, 2.94, 6.32],
        [x + side, 2.94, 6.45],
        0.17,
        0.17,
        WHITE,
        10,
      );
    nav.addObstacle(m.spot(x, 6), 0.5);
  }
  const label = new Wall(m.spot(0.75, 0.58), m.spot(-0.75, 0.58), at(p));
  signs.add(
    "AI CADUTI",
    label,
    0.75,
    6.3,
    1.4,
    elevation(p),
    STONE,
    0.02,
    0.25,
    "#77736a",
  );
}

function oratorio(data: WorldData, at: At, signs: Signs) {
  const site = new Site(data, at, "go-v3642"),
    w = site.wall([-1853, -3766]),
    c = w.length / 2,
    plaster = "#eee1c0";
  w.panel("plain", [c - 5.3, c + 5.3, 7.1, 8.35], 0.34, plaster);
  for (const [text, y, height] of [
    ["ORATORIO", 7.92, 0.35],
    ["SAN LUIGI GONZAGA", 7.16, 0.6],
  ] as const)
    signs.add(text, w, c, y, 10, site.floor, plaster, 0.36, height, "#364e60");
}

export function addGottolengoLandmarks(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  parish(data, at, signs);
  memorial(at, nav, signs);
  oratorio(data, at, signs);
}
