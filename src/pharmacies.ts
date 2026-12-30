import type { Wall } from "./buildings";
import type { Point } from "./geo";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { dress, pane, Site } from "./site";
import { type At, pharmacyCross } from "./street";
import type { Works } from "./town-code";
import type { WorldData } from "./types";

const SLATE = "#4a4b4e",
  BLUE = "#0f56c4",
  GLASS = "#7f9aa0",
  STONE = "#c9c5ba",
  TAUPE = "#a48c79",
  LIME = "#f0eee8";

/** Shop window under a low arch. */
function lowArch(
  w: Wall,
  [t, y, half, spring, rise]: [number, number, number, number, number],
  out: number,
  color: string,
) {
  const p = (i: number) =>
    w.at(
      t + half - (half * i) / 4,
      out,
      spring + rise * (1 - ((i - 4) / 4) ** 2),
    );
  w.panel("detail", [t - half, t + half, y, spring], out, color);
  for (let i = 0; i < 8; i++)
    w.layers.detail.tri(w.at(t, out, spring), p(i + 1), p(i), color);
}

/** Farmacia Losio in Isorella: slate front, arched windows and a blue portal. */
export function losioIsorella({ data, at, nav, signs }: Works) {
  const shop = new Site(data, at, "is-v1488"),
    front: Point = [2335, -5677.6];
  dress(new Site(data, at, "is-v204"), nav, {
    pitch: 3.6,
    rows: [
      { y: 1.1, w: 1.2, h: 1.4, pane: { frame: LIME } },
      { y: 7.2, w: 1.7, h: 0.8, pane: { frame: SLATE, glass: "#39464e" } },
    ],
  });
  const w = shop.wall(front),
    L = w.length,
    door = L * 0.48,
    half = 2.1,
    base = 0.6;
  // Raised pavement along the front, with steps at the portal.
  for (const [a, b] of [
    [0, door - 3],
    [door + 3, L],
  ]) {
    w.slab([a, b, 0, base], 1.5, "#77777a");
    w.slab([a, b, base, base + 0.06], 1.55, STONE);
    w.rail(w.at(a, 1.4, base), w.at(b, 1.4, base), 0.9, b - a, "#8d9296");
    w.rail(w.at(b, 1.4, base), w.at(a, 1.4, base), 0.9, b - a, "#8d9296");
    for (let t = a + 0.8; t < b; t += 1.4)
      nav.addObstacle(w.point(t, 0.8), 0.8);
  }
  for (let i = 0; i < 4; i++)
    w.slab(
      [door - 3, door + 3, i * 0.15, (i + 1) * 0.15],
      2.2 - i * 0.35,
      STONE,
    );
  for (const f of [0.13, 0.31, 0.65, 0.85]) {
    lowArch(w, [L * f, 1.15, 2.25, 2.9, 0.5], 0.05, "#303134");
    lowArch(w, [L * f, 1.25, 2.1, 2.85, 0.45], 0.08, GLASS);
    w.panel("detail", [L * f - 2.1, L * f + 2.1, 1.25, 1.45], 0.1, "#2d62ae");
    w.slab([L * f - 0.03, L * f + 0.03, 1.25, 3.25], 0.1, "#303134");
  }
  // Portal, taller than the eaves.
  w.slab([door - half, door + half, base, 3.6], 0.35, BLUE);
  w.slab([door - half, door + half, 3.6, 6.6], 1, BLUE, "detail", -1.2);
  w.panel("detail", [door - 1.1, door + 1.1, base, 3.2], 0.38, "#2c3338");
  for (const k of [-0.55, 0.55])
    w.panel(
      "detail",
      [door + k - 0.48, door + k + 0.48, base + 0.08, 3.1],
      0.41,
      "#8ea9ad",
    );
  signs.add(
    "FARMACIA LOSIO",
    w,
    door,
    5.3,
    3.8,
    shop.floor,
    BLUE,
    1.03,
    0.7,
    "#58c93f",
  );
  signs.add("CEF", w, door, 4.2, 3.6, shop.floor, BLUE, 1.03, 0.95, "#ffffff");
  pharmacyCross(w, door - half - 0.1, 3);
}

/** Missing from the regional survey: traced on the orthophoto. */
const CONZADORI: Point[] = [
  [2242.1, 2565.9],
  [2253.8, 2571],
  [2258.4, 2560.6],
  [2246.6, 2555.4],
];
export const addConzadoriHouse = (fiesse: WorldData) =>
  fiesse.features.push({
    id: "fi-conzadori",
    kind: "building",
    tags: { building: "house", height: "6.2" },
    polygons: [[[...CONZADORI, CONZADORI[0]]]],
  });

/** Farmacia Conzadori, on the square: white brick below, taupe above. */
export function conzadori(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  const house = new Site(data, at, "fi-conzadori"),
    front: Point = [2248, 2568.5];
  const blind = { frame: LIME, glass: "#4c4f52", border: 0.08 };
  dress(house, nav, {
    pitch: 3.6,
    rows: [
      { y: 1.1, w: 1.1, h: 1.4, pane: { ...blind, bars: true } },
      { y: 4, w: 1.1, h: 1.4, pane: blind },
    ],
    bands: [[6, 6.2, 0.3, "#4b4541"]],
    except: [front],
  });
  const w = house.wall(front),
    L = w.length,
    seam = L * 0.55,
    door = L * 0.33;
  // The shop, on the right of whoever looks.
  w.slab([0, seam, 0, 3.05], 0.08, LIME);
  w.slab([door - 1.35, door + 1.35, 0, 2.55], 0.11, "#2b2e30");
  for (const k of [-0.62, 0.62])
    w.panel(
      "detail",
      [door + k - 0.55, door + k + 0.55, 0.08, 2.15],
      0.14,
      "#a99a7c",
    );
  w.panel("detail", [door - 1.2, door + 0.05, 2.2, 2.5], 0.14, "#2a5fae");
  w.slab([door - 2, door + 2, 2.72, 2.95], 0.5, LIME);
  signs.add(
    "FARMACIA",
    w,
    door,
    3.2,
    3.8,
    house.floor,
    TAUPE,
    0.12,
    0.8,
    "#ffffff",
  );
  pane(w, [door, 4.25, 2.1, 1.35], blind);
  pharmacyCross(w, 0.75, 2.2);
  // The home, with a solid balcony over its door.
  const [a, b] = [seam + 0.05, L],
    middle = (a + b) / 2;
  w.slab([a, b, 2.9, 3.1], 1.1, "#8a7768");
  for (const [l, r] of [
    [a, middle - 0.7],
    [middle + 0.7, b],
  ])
    w.slab([l, r, 3.1, 4], 1.1, TAUPE);
  w.rail(
    w.at(middle - 0.7, 1.05, 3.1),
    w.at(middle + 0.7, 1.05, 3.1),
    0.85,
    8,
    "#4b4541",
  );
  pane(w, [middle, 3.2, 1.3, 2.1], blind);
  pane(w, [middle + 0.6, 1, 1.5, 1.4], { ...blind, bars: true });
  w.slab([a + 0.5, a + 1.5, 0, 2.2], 0.07, "#5d2135");
  w.slab([seam - 0.05, seam + 0.05, 0, 6], 0.16, "#4b4541");
}
