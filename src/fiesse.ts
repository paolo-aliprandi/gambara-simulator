import type { Scene } from "three";
import { Wall } from "./buildings";
import type { Point } from "./geo";
import { addDairy } from "./dairy";
import { addDepot } from "./depot";
import { front, gable } from "./landmarks";
import { punto } from "./kiosks";
import { BRONZE, Prop, shrine } from "./monuments";
import type { Navigation } from "./navigation";
import { withPlaces, type Place } from "./places";
import { retouch } from "./services";
import type { Signs } from "./shops";
import type { At } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

/** Named by the municipality, the ANPI or OpenStreetMap; put on the map by hand. */
const PLACES: [name: string, x: number, z: number, type: string][] = [
  ["Monumento ai Caduti di Fiesse", 2264.2, 2601.1, "monument"],
  ["Chiesa di San Rocco, Fiesse", 2433, 2140, "place_of_worship"],
  ["Santa Maria Maddalena, Cadimarco", 4886, 3183, "place_of_worship"],
  ["Madonnina di Fiesse", 2135, 2561, "shrine"],
  ["Cippo della famiglia Denti", 5008.4, 2655.4, "monument"],
  ["Cippo dei Martiri del 29 aprile 1945", 3010.6, 5464, "monument"],
  ["Cimitero di Fiesse", 2977, 2832, "monument"],
  ["Sala Civica San Filippo", 2013, 2458, "monument"],
  ["Parco di Fiesse", 2558, 2629, "monument"],
  ["Parco di via Bignotti", 2010, 2547, "monument"],
  ["Fermata bus Fiesse centro", 2183, 2582.7, "monument"],
  ["Farmacia Conzadori", 2308, 2608, "pharmacy"],
  ["Scuola Primaria di Fiesse", 2158, 2608, "service"],
  ["Poste Italiane di Fiesse", 2282, 2588, "post"],
  ["Deposito corriere di Fiesse", 2952, 2768, "monument"],
  ["Caseificio Scala", 2446, 1868, "company"],
  ["Biblioteca di Fiesse", 2165, 2655, "service"],
  ["Campo sportivo di Fiesse", 2131, 2740, "monument"],
  ["Isola ecologica di Fiesse", 2441, 2047, "monument"],
];
/** The parish church is surveyed with the roof as high as the front. */
const HEIGHTS: Record<string, string> = { "fi-v667": "14.6" };

/** West, north, east and south sides; surveyed as houses and churches. */
const CEMETERY = [2978, 2805, 3050, 2885];
const within = ([x, z]: Point, [w, n, e, s]: number[]) =>
  x > w && x < e && z > n && z < s;

/** Gambara with its corrections, and the neighbouring Fiesse beside it. */
export function assemble(gambara: WorldData, fiesse: WorldData): WorldData {
  gambara.places = withPlaces(gambara.places);
  retouch(gambara);
  for (const f of fiesse.features) {
    if (HEIGHTS[f.id]) f.tags.height = HEIGHTS[f.id];
    const p = f.polygons?.[0][0][0];
    if (f.kind === "building" && p && within(p, CEMETERY))
      f.tags.cemetery = "yes";
  }
  const both = <K extends "features" | "trees" | "lamps" | "pylons">(key: K) =>
    [...gambara[key], ...fiesse[key]] as WorldData[K];
  const counts = { ...gambara.metadata.counts };
  for (const [kind, n] of Object.entries(fiesse.metadata.counts))
    counts[kind] = (counts[kind] ?? 0) + n;
  return {
    boundary: fiesse.boundary,
    home: gambara.boundary,
    bounds: fiesse.bounds,
    areaKm2: gambara.areaKm2 + fiesse.areaKm2,
    terrain: fiesse.terrain,
    features: both("features"),
    trees: both("trees"),
    lamps: both("lamps"),
    pylons: both("pylons"),
    places: [
      ...gambara.places,
      ...[
        ...fiesse.places.map((p) =>
          p.name === "Punto Acqua" ? { ...p, name: `${p.name} di Fiesse` } : p,
        ),
        ...PLACES.map(([name, x, z, type]) => ({
          name,
          point: [x, z] as Point,
          type,
        })),
      ].map((p): Place => ({ ...p, group: "Fiesse e Cadimarco" })),
    ],
    metadata: { ...gambara.metadata, counts },
  };
}

const CREAM = "#ead9b2",
  WHITE = "#f3ecdc",
  STONE = "#d9d3c4",
  BRICK = "#b98a6b",
  IRON = "#3c4042";

function cross(m: Prop, y: number, z = 0) {
  m.bar([0, y, z], [0, y + 1.3, z], 0.05, 0.04, IRON, 5);
  m.box(0, y + 0.8, z, 0.7, 0.07, 0.07, IRON);
}

/** Parish church: two orders of pilasters, after a photo on Wikimedia Commons. */
function sanLorenzo(at: At, signs: Signs) {
  const middle: Point = [1986.24, 2438.93];
  const w = new Wall([1994.51, 2437.8], [1978, 2440.07], at(middle));
  const { layers, length: L } = w;
  const ends = [0.6, 4.9, L - 4.9, L - 0.6];
  front(w, {
    height: 10.4,
    wall: CREAM,
    out: 0.15,
    pilasters: ends,
    bands: [8.4, 10.4],
    bays: [["woodDoor", L / 2, 0.3, 2.3, 4.5]],
  });
  // White portal under a broken, curling pediment.
  for (const k of [-1, 1]) {
    w.slab([L / 2 + k * 1.5 - 0.3, L / 2 + k * 1.5 + 0.3, 0, 5], 0.4, WHITE);
    w.slab([L / 2 + k * 1.5 - 0.5, L / 2 + k * 1.5 + 0.5, 5.4, 6], 0.55, WHITE);
  }
  w.slab([L / 2 - 2.1, L / 2 + 2.1, 5, 5.4], 0.6, WHITE);
  w.slab([L / 2 - 0.9, L / 2 + 0.9, 5.4, 6.9], 0.4, WHITE);
  w.slab([L / 2 - 1.1, L / 2 + 1.1, 6.9, 7.15], 0.55, WHITE);
  const [u0, u1] = [1.5, L - 1.5];
  w.slab([u0, u1, 10.4, 17], 0.1, CREAM, "plaster", -1.9);
  for (const t of [2.1, 5.2, L - 5.2, L - 2.1])
    w.slab([t - 0.4, t + 0.4, 10.6, 16.2], 0.28, WHITE, "plain");
  w.slab([u0 - 0.3, u1 + 0.3, 16.2, 17], 0.5, WHITE, "plain", -1.9);
  w.opening("bigWindow", L / 2, 11.6, 1.9, 3.4, 0, 0.16);
  gable(w, layers, [u0 - 0.3, u1 + 0.3, 17, 3.2], 0.3, CREAM);
  const m = new Prop(layers, middle, Math.atan2(2.27, 16.51));
  // The lower order is as deep as the porch, under a sloping cornice.
  m.box(0, 0, -1.25, L, 10.3, 2.1, CREAM, 0, "plaster");
  for (const k of [-1, 1]) {
    // Saints in their niches.
    const x = k * 4.6;
    m.box(x, 11.6, 0.16, 1.5, 0.25, 0.4, WHITE);
    for (const [r, z, color] of [
      [0.75, 0.16, WHITE],
      [0.55, 0.2, "#a89a7c"],
    ] as const) {
      m.box(x, 11.85, z - 0.04, r * 2, 1.75, 0.08, color);
      m.bar([x, 13.6, 0], [x, 13.6, z], r, r, color, 14);
    }
    m.bar([x, 11.85, 0.3], [x, 13.4, 0.3], 0.32, 0.2, "#f7f5ee", 8);
    m.ball(x, 13.6, 0.3, 0.19, "#f7f5ee");
    // Urns on the shoulders and obelisks on the eaves.
    const urn = k * (L / 2 - 0.8);
    m.box(urn, 10.6, -0.2, 0.6, 0.5, 0.6, WHITE);
    m.ball(urn, 11.6, -0.2, 0.42, WHITE);
    m.bar([urn, 11.9, -0.2], [urn, 12.6, -0.2], 0.16, 0.05, WHITE, 6);
    m.box(k * 6.4, 17.3, -0.3, 0.6, 0.6, 0.6, WHITE);
    m.box(k * 6.4, 17.9, -0.3, 0.45, 1.9, 0.45, WHITE, 0.2);
  }
  m.box(0, 20, -0.2, 0.7, 0.8, 0.7, WHITE, 0.15);
  m.ball(0, 21, -0.2, 0.3, WHITE);
  cross(m, 21.2, -0.2);
  signs.add(
    "LAURENTIO D.M. DICATUM",
    w,
    L / 2,
    8.95,
    4.6,
    elevation(middle),
    CREAM,
    0.18,
    0.55,
    "#8a4a30",
  );
}

/** Its bell tower: brick, one opening a side, dome on an octagonal drum. */
function campanile(at: At) {
  const middle: Point = [1974.87, 2408.45],
    heading = 0.155,
    half = 2.6;
  const layers = at(middle);
  const m = new Prop(layers, middle, heading);
  m.box(0, -1, 0, half * 2, 30, half * 2, BRICK, 0, "brick");
  for (const y of [13, 20.2, 22.2])
    m.box(0, y, 0, half * 2 + 0.4, 0.35, half * 2 + 0.4, "#a5775b");
  m.box(0, 28.6, 0, half * 2 + 1, 0.55, half * 2 + 1, STONE);
  m.bar([0, 29.1, 0], [0, 31.8, 0], 2.15, 2.15, "#dcc9a4", 8);
  m.bar([0, 31.8, 0], [0, 32.1, 0], 2.5, 2.5, STONE, 8);
  const dome: [number, number][] = [
    [32.1, 2.3],
    [33, 2.35],
    [34, 1.95],
    [34.8, 1.25],
    [35.4, 0.7],
    [37.4, 0.12],
  ];
  for (let i = 1; i < dome.length; i++)
    m.bar(
      [0, dome[i - 1][0], 0],
      [0, dome[i][0], 0],
      dome[i - 1][1],
      dome[i][1],
      "#8d8577",
      8,
    );
  cross(m, 37.3);
  for (let i = 0; i < 4; i++) {
    const side = new Prop(layers, middle, heading + (i * Math.PI) / 2);
    const z = half + 0.03;
    side.box(0, 15, z, 3.3, 4.4, 0.08, "#dfceab");
    side.arch(1.35, 0.95, 26.2, 27.8, z - 0.02, z + 0.12, "#dcc9a4");
    side.box(0, 23.4, z, 1.9, 2.8, 0.06, "#2a2420");
    side.bar([0, 26.2, z - 0.1], [0, 26.2, z + 0.03], 0.95, 0.95, "#2a2420");
    side.box(0, 22.7, z + 0.05, 2.1, 0.7, 0.2, WHITE);
    side.bar([0, 24.4, z + 0.06], [0, 25.5, z + 0.06], 0.55, 0.25, BRONZE, 8);
    side.bar(
      [0, 30.3, 2],
      [0, 30.3, 2.06],
      0.45,
      0.45,
      i % 2 ? "#e9e4d4" : "#3a4650",
      10,
    );
    for (const x of [-1, 1])
      side.box(x * 2.1, 29.1, 2.1, 0.5, 1.6, 0.5, STONE, 0.2);
  }
}

/** Small white church at the fork, after the photo on the municipal website. */
function sanRocco(at: At) {
  const w = new Wall([2438.35, 2139.75], [2431.6, 2135.45], at([2435, 2137.6]));
  const { layers, length: L } = w;
  const EDGE = "#a8947c";
  w.slab([0, L, 0, 4.4], 0.15, "#f1efe8", "plaster", -0.3);
  w.slab([0, L, 0, 0.5], 0.2, "#a7a298", "plain");
  gable(w, layers, [-0.35, L + 0.35, 4.4, 2.2], 0.15, "#f1efe8", false, EDGE);
  for (const t of [0.32, L - 0.32])
    w.slab([t - 0.32, t + 0.32, 0, 4.5], 0.28, EDGE, "plain");
  const m = new Prop(
    layers,
    w.point(L / 2, 0.15),
    Math.atan2(w.dir[1], -w.dir[0]),
  );
  // Open arch below, a mixtilinear window above, two low ones beside.
  m.arch(1.25, 0.88, 2.1, 3.45, 0, 0.14, EDGE);
  m.box(0, 0, 0.03, 1.76, 2.1, 0.06, "#1f1c1a");
  m.bar([0, 2.1, -0.05], [0, 2.1, 0.06], 0.88, 0.88, "#1f1c1a", 16);
  for (const [x, y, wide, high] of [
    [0, 3.7, 1.35, 1.8],
    [-2.35, 1.05, 1.15, 0.85],
    [2.35, 1.05, 1.15, 0.85],
  ]) {
    m.box(x, y, 0.03, wide, high, 0.1, EDGE);
    m.box(x, y + 0.2, 0.06, wide - 0.4, high - 0.4, 0.1, "#2a2624");
  }
  m.box(0, 6.5, -0.1, 0.4, 0.3, 0.4, EDGE);
  cross(m, 6.8, -0.1);
}

/** Cadimarco: one order of pilasters, facing the street to the west. */
function maddalena(at: At) {
  const w = new Wall([4891.75, 3189.92], [4890.54, 3176.49], at([4891, 3183]));
  const L = w.length;
  front(w, {
    height: 11.3,
    wall: "#efe2c2",
    out: 0.15,
    pilasters: [0.6, 3.8, L - 3.8, L - 0.6],
    bands: [10.2, 11.2],
    bays: [
      ["woodDoor", L / 2, 0.3, 2, 3.7],
      ["bigWindow", L / 2, 6.2, 2.2, 2.9],
    ],
  });
  for (const k of [-1, 1])
    w.slab(
      [L / 2 + k * 1.25 - 0.2, L / 2 + k * 1.25 + 0.2, 0, 4.1],
      0.3,
      STONE,
    );
  w.slab([L / 2 - 1.7, L / 2 + 1.7, 4.1, 4.4], 0.45, STONE);
  gable(w, w.layers, [L / 2 - 1.7, L / 2 + 1.7, 4.4, 0.8], 0.3, WHITE);
  gable(w, w.layers, [0, L, 11.3, 2.7], 0.2, "#efe2c2");
  const m = new Prop(
    w.layers,
    w.point(L / 2, 0),
    Math.atan2(w.dir[1], -w.dir[0]),
  );
  for (const [x, y] of [
    [-L / 2 + 0.5, 11.4],
    [0, 14],
    [L / 2 - 0.5, 11.4],
  ]) {
    m.box(x, y, -0.1, 0.5, 0.6, 0.5, WHITE);
    m.ball(x, y + 0.9, -0.1, 0.32, WHITE);
  }
}

/** Bronze soldier on a tapering plinth, after the ANPI record of the memorial. */
function fallen(at: At, nav: Navigation) {
  const p: Point = [2264.2, 2601.1];
  const m = new Prop(at(p), p, -0.47);
  [2.1, 1.7, 1.3].forEach((r, i) => {
    m.box(0, i * 0.22, 0, r * 2, 0.24, r * 1.7, STONE);
    m.box(0, i * 0.22, 0, r * 1.4, 0.24, r * 2, STONE);
  });
  m.box(0, 0.66, 0, 1.3, 2.3, 1.3, "#e7e1d2", 0.13);
  m.box(0, 1.2, 0.62, 0.85, 1.05, 0.06, "#f7f5ee");
  for (const x of [-0.36, 0.36])
    for (const y of [1.27, 2.1]) m.box(x, y, 0.66, 0.06, 0.06, 0.04, BRONZE);
  for (let i = 0; i < 5; i++)
    m.box(0, 1.4 + i * 0.15, 0.655, 0.55, 0.05, 0.01, "#6b655a");
  m.soldier(2.96, 1, BRONZE, 0.1);
  m.flag(2.9, -0.6, 7);
  nav.addObstacle(p, 2.1);
}

/** Roadside stone with a plaque. */
function stone(p: Point, heading: number, at: At, nav: Navigation) {
  const m = new Prop(at(p), p, heading);
  m.box(0, 0, 0, 1.5, 0.2, 1, STONE);
  m.box(0, 0.2, 0, 0.9, 1.5, 0.35, "#ebe6d9", 0.06);
  m.box(0, 0.75, 0.17, 0.6, 0.55, 0.04, "#6f6a61");
  for (const x of [-0.45, 0.45]) m.ball(x, 0.35, 0.35, 0.16, "#c74a4f");
  nav.addObstacle(p, 0.8);
}

function townHall(at: At, signs: Signs) {
  const w = new Wall([2034.85, 2457.06], [2017, 2456.74], at([2026, 2457]));
  signs.add(
    "COMUNE DI FIESSE",
    w,
    w.length / 2,
    3.6,
    5,
    elevation([2026, 2458]),
    "#e9e4d6",
    0.1,
    0.55,
  );
  new Prop(w.layers, w.point(w.length / 2 - 3.4, 0.5), 0).flag(0, 0, 7.4);
}

/** What everybody in Fiesse would recognise, modelled by hand. */
export function addFiesse(scene: Scene, at: At, nav: Navigation, signs: Signs) {
  sanLorenzo(at, signs);
  campanile(at);
  sanRocco(at);
  maddalena(at);
  townHall(at, signs);
  fallen(at, nav);
  shrine([2135, 2561], at, nav);
  stone([5008.4, 2655.4], 0, at, nav);
  stone([3010.6, 5464], 0, at, nav);
  addDepot(at, nav, signs);
  addDairy(scene, at, nav);
  punto([2171.9, 2693.5], 0, at, nav, signs);
}
