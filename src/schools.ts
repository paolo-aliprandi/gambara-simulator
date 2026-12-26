import type { Layers, Wall } from "./buildings";
import { pointInPolygon, type Point, type Polygon } from "./geo";
import { Prop } from "./monuments";
import type { MeshBuilder, V2, V3 } from "./mesh";
import type { Navigation } from "./navigation";
import { glazing } from "./services";
import type { Signs } from "./shops";
import { facing, fence, outward, sash, shrub, type At } from "./street";
import { elevation } from "./terrain";

/** Flat-roofed school of the seventies, with windows from wall to wall. */
export type School = {
  frame: string;
  /** Panels under the panes. */
  band: string;
  fascia: string;
  /** Concrete uprights between the windows. */
  uprights?: string;
  /** Upper part of the windows, where the blinds are down. */
  blinds?: string;
  /** Points on the walls left without windows. */
  blank?: Point[];
  solar?: boolean;
};

const GLASS = "#4d6672";

export function schoolWall(
  w: Wall,
  height: number,
  beside: (t: number) => number,
  s: School,
) {
  const n = Math.max(1, Math.round(w.length / 2.5));
  const bay = w.length / n;
  for (let i = 0; i < n; i++)
    if (beside((i + 0.5) * bay) < height - 0.3)
      w.slab(
        [i * bay, (i + 1) * bay, height - 0.5, height + 0.12],
        0.3,
        s.fascia,
      );
  const blank = s.blank?.some((p) => {
    const [x, z] = [p[0] - w.a[0], p[1] - w.a[1]];
    const t = x * w.dir[0] + z * w.dir[1];
    const out = Math.abs(x * w.dir[1] - z * w.dir[0]);
    return out < 1 && t > 0 && t < w.length;
  });
  if (blank || w.length < 3) return;
  const storeys = height > 6.8 ? 2 : 1;
  const tall = (height - 0.5) / storeys;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i * bay, (i + 1) * bay];
    const next = beside((a + b) / 2);
    for (let k = 0; k < storeys; k++) {
      const [y0, y1] = [k * tall + 0.75, (k + 1) * tall - 0.12];
      if (next > y0) continue;
      const sill = y0 + 0.45;
      w.panel("detail", [a, b, y0, y1], 0.05, s.frame);
      for (const [l, r] of [
        [a + 0.12, (a + b) / 2 - 0.05],
        [(a + b) / 2 + 0.05, b - 0.12],
      ]) {
        w.panel("detail", [l, r, y0 + 0.06, sill], 0.07, s.band);
        w.panel("detail", [l, r, sill + 0.08, y1 - 0.08], 0.07, GLASS);
        if (s.blinds)
          w.panel(
            "detail",
            [l, r, sill + 0.08 + (y1 - sill) * 0.35, y1 - 0.08],
            0.08,
            s.blinds,
          );
      }
    }
    if (s.uprights && next < 0.5)
      for (const t of i === n - 1 ? [a, b] : [a])
        w.slab(
          [
            Math.max(0, t - 0.14),
            Math.min(w.length, t + 0.14),
            0,
            height - 0.5,
          ],
          0.28,
          s.uprights,
        );
  }
}

/** Rows of panels on the roof, tilted towards the south. */
export function solarPanels(polygon: Polygon, height: number, layers: Layers) {
  const xs = polygon[0].map((p) => p[0]),
    zs = polygon[0].map((p) => p[1]);
  const y = height + 0.15;
  for (let z = Math.min(...zs) + 1.4; z < Math.max(...zs); z += 2.3)
    for (let x = Math.min(...xs) + 1.4; x < Math.max(...xs); x += 3.3) {
      const corners: Point[] = [
        [x - 0.6, z - 0.6],
        [x + 3.6, z - 0.6],
        [x + 3.6, z + 2],
        [x - 0.6, z + 2],
      ];
      if (!corners.every((p) => pointInPolygon(p, polygon))) continue;
      layers.detail.quad(
        [x, y, z + 1.4],
        [x + 3, y, z + 1.4],
        [x + 3, y + 0.55, z],
        [x, y + 0.55, z],
        "#2c3f5e",
      );
      layers.detail.quad(
        [x + 3, y, z],
        [x, y, z],
        [x, y + 0.55, z],
        [x + 3, y + 0.55, z],
        "#aeb2b3",
      );
    }
}

const FLAG = ["#2f8a4d", "#f4f3ee", "#c43a35"];
function flag(w: Wall, t: number, y: number) {
  FLAG.forEach((color, i) =>
    w.panel("detail", [t + i * 0.3, t + (i + 1) * 0.3, y, y + 0.6], 0.5, color),
  );
  w.slab([t - 0.05, t, y - 0.7, y + 0.7], 0.52, "#d9dbdb");
}

function bagnaschi(at: At, nav: Navigation, signs: Signs) {
  const RED = "#b9342f";
  const door: Point = [-308.4, 173.4];
  const w = facing([-300.9, 173.7], [-316, 173.1], [-308, 190], at(door));
  const c = w.length / 2;
  glazing(w, [c - 3.3, c + 3.3, 0, 2.7], {
    frame: RED,
    bay: 2.2,
    door: 1,
    bare: true,
  });
  w.slab([c - 4, c + 4, 2.95, 3.2], 2.2, RED);
  for (const t of [c - 3.8, c + 3.8]) {
    w.slab([t - 0.12, t + 0.12, 0, 3], 2.1, RED, "detail", 1.86);
    nav.addObstacle(w.point(t, 2), 0.15);
  }
  signs.add(
    "SCUOLA ELEMENTARE BAGNASCHI",
    w,
    c,
    3.7,
    9,
    elevation(door),
    "#f3f1ea",
    0.14,
    0.7,
    RED,
  );
  flag(w, c + 5.3, 4);

  // Paintings on the blind end towards Villaggio Tullio Cavalli
  const end = facing(
    [-346.7, 166.6],
    [-345.9, 149.2],
    [-360, 158],
    at([-346.3, 158]),
  );
  const paint = (t: number, y: number, a: number, b: number, color: string) =>
    end.panel("detail", [t, t + a, y, y + b], 0.05, color);
  paint(2, 0.9, 0.9, 2.2, "#a8545c");
  // An open book, and a hand full of dots
  for (const [t, color] of [
    [5.6, "#5d8f86"],
    [6.85, "#7fb0a2"],
  ] as const) {
    paint(t, 1, 1.2, 1.5, color);
    for (const y of [1.3, 1.65, 2]) paint(t + 0.2, y, 0.8, 0.08, "#f4efdf");
  }
  paint(10.2, 0.9, 0.35, 1.2, "#6aa7a0");
  ["#cf4038", "#f0c02e", "#3f9a56", "#2f6db3", "#e7873a", "#a58ac4"].forEach(
    (color, i) =>
      paint(9.5 + (i % 3) * 0.7, 2 + (i >> 1) * 0.35, 0.32, 0.32, color),
  );
}

function allegri(at: At, signs: Signs) {
  const door: Point = [-254.4, 74.3];
  const w = facing([-261.6, 74.1], [-249, 74.5], [-255, 60], at(door));
  const c = w.length / 2;
  glazing(w, [c - 3.3, c + 3.3, 0, 2.8], {
    frame: "#3f6b52",
    bay: 2.2,
    door: 1,
    bare: true,
  });
  w.slab([c - 4, c + 4, 3, 3.3], 1.8, "#8d8a80");
  signs.add(
    "SCUOLA MEDIA U. ALLEGRI",
    w,
    c,
    3.45,
    8,
    elevation(door),
    "#f3f1ea",
    0.32,
    0.65,
    "#8f2f2f",
  );
  flag(w, c + 4.6, 4.6);
  // The blind end is what one sees from Viale Martiri della Libertà.
  const end = facing(
    [-275.7, 52],
    [-261.2, 52.3],
    [-268, 40],
    at([-268, 52.1]),
  );
  signs.add(
    "SCUOLA MEDIA",
    end,
    end.length / 2,
    5.6,
    9,
    elevation([-268, 52.1]),
    "#cfae7c",
    0.06,
    1,
    "#8f2f2f",
  );
}

/** Ostello Corvione: courtyard west of the clock tower. */
function ostello(at: At, nav: Navigation, signs: Signs) {
  const PLASTER = "#f1ede2",
    RED = "#8f3b30",
    TIMBER = "#6d4a33",
    BENCHES = ["#e0b83a", "#7b5aa6", "#3f7fc0", "#cf5148", "#4f9a62"];

  // Porch with a terrace on top, and coloured benches underneath
  const deep = 3;
  const w = facing(
    [2786.4, -1836.8],
    [2787.1, -1818.8],
    [2775, -1828],
    at([2785, -1828]),
  );
  const L = w.length;
  w.panel("detail", [0, L, 0, 2.75], 0.04, "#b9ada0");
  for (const t of [2.6, 7, 11.2, 15.6])
    sash(w, [t, 0.95, 1.5, 1.35], { frame: RED });
  w.slab([0, L, 0, 0.08], deep, "#c4b5a2");
  w.slab([-0.1, L + 0.1, 2.75, 3.05], deep + 0.15, PLASTER, "plain");
  const ceiling = w.layers.plain;
  ceiling.quad(
    w.at(0, 0, 2.74),
    w.at(L, 0, 2.74),
    w.at(L, deep + 0.15, 2.74),
    w.at(0, deep + 0.15, 2.74),
    "#d9d2c4",
  );
  ceiling.quad(
    w.at(L, 0, 3.05),
    w.at(0, 0, 3.05),
    w.at(0, deep + 0.15, 3.05),
    w.at(L, deep + 0.15, 3.05),
    "#b9a995",
  );
  const bays = 5,
    bay = L / bays;
  for (let i = 0; i <= bays; i++) {
    const t = Math.min(L - 0.2, Math.max(0.2, i * bay));
    const p = w.point(t, deep - 0.15);
    new Prop(at(p), p, outward(w)).box(0, -0.1, 0, 0.4, 2.9, 0.35, PLASTER);
    nav.addObstacle(p, 0.25);
  }
  for (let i = 0; i < bays; i++) {
    const c = (i + 0.5) * bay;
    // The way in is left open.
    if (i !== 2) {
      w.slab(
        [i * bay, (i + 1) * bay, 0, 0.6],
        deep - 0.05,
        "#cfcac0",
        "plain",
        deep - 0.25,
      );
      nav.addWall(
        w.point(i * bay, deep - 0.15),
        w.point((i + 1) * bay, deep - 0.15),
      );
    }
    const p = w.point(c, 1.7);
    const m = new Prop(at(p), p, outward(w), "detail");
    const color = BENCHES[i];
    m.box(0, 0.42, 0, 2.2, 0.07, 0.4, color);
    m.box(0, 0.6, -0.22, 2.2, 0.35, 0.06, color);
    for (const x of [-0.9, 0.9]) m.box(x, 0, 0, 0.08, 0.42, 0.36, "#4b4f50");
    nav.addWall(w.point(c - 1.1, 1.7), w.point(c + 1.1, 1.7));
  }
  w.slab([0, L, 3.05, 3.17], deep + 0.1, PLASTER, "plain", deep - 0.15);
  w.slab([0, L, 3.85, 3.99], deep + 0.12, PLASTER, "plain", deep - 0.17);
  for (let t = 0.2; t < L; t += 0.36)
    w.slab(
      [t - 0.07, t + 0.07, 3.17, 3.85],
      deep + 0.04,
      PLASTER,
      "plain",
      deep - 0.09,
    );

  // Open gable over the way in
  const [a, b]: Point[] = [
    [2778, -1836.7],
    [2777.8, -1843.5],
  ];
  const front = facing(a, b, [2765, -1840], at([2777.9, -1840]));
  const heading = outward(front);
  const p = front.point(front.length / 2, 0);
  const m = new Prop(at(p), p, heading);
  const half = front.length / 2,
    back = -7.6;
  m.box(0, -0.15, back / 2, half * 2, 0.2, -back, "#b58a72");
  for (const z of [-0.25, back / 2])
    for (const x of [-half + 0.25, half - 0.25]) {
      if (z !== -0.25 && x > 0) continue;
      m.box(x, 0, z, 0.5, 4.5, 0.5, PLASTER);
      nav.addObstacle(m.spot(x, z), 0.3);
    }
  m.slab(
    [
      [-half, 0],
      [half, 0],
      [half, 4.5],
      [0, 5.9],
      [-half, 4.5],
    ],
    back - 0.3,
    back,
    PLASTER,
  );
  const eaves = half + 0.45;
  for (const [y0, y1, color, z0, z1] of [
    [4.4, 4.52, TIMBER, back - 0.4, 0.75],
    [4.52, 4.7, "#5b4a42", back - 0.45, 0.85],
  ] as const) {
    m.slab(
      [
        [0, y0 + 1.5],
        [eaves, y0],
        [eaves, y1],
        [0, y1 + 1.5],
      ],
      z0,
      z1,
      color,
    );
    m.slab(
      [
        [-eaves, y0],
        [0, y0 + 1.5],
        [0, y1 + 1.5],
        [-eaves, y1],
      ],
      z0,
      z1,
      color,
    );
  }
  for (const z of [-0.25, back / 3, (back * 2) / 3]) {
    m.box(0, 4.3, z, half * 2, 0.22, 0.2, TIMBER);
    m.box(0, 4.5, z, 0.16, 1.35, 0.16, TIMBER);
  }
  const inner = facing(
    m.spot(-half, back),
    m.spot(half, back),
    p,
    at([2777.9, -1840]),
  );
  inner.panel("plain", [0, half * 2, 1.2, 3], 0.03, "#9a4636");
  inner.panel("plain", [0, half * 2, 0, 1.2], 0.03, "#bdbab2");
  inner.slab([half - 0.75, half + 0.75, 0, 2.3], 0.07, "#e8e2d3");
  inner.panel("detail", [half - 0.6, half + 0.6, 0.05, 2.2], 0.09, "#3d5a4a");
  const lift = elevation([2777.9, -1840]);
  signs.add(
    "OSTELLO CORVIONE",
    front,
    half,
    3.55,
    half * 2 - 1.2,
    lift,
    "#2f6db3",
    0.1,
    0.75,
    "#ffffff",
  );
  front.slab(
    [0.5, half * 2 - 0.5, 3.45, 4.35],
    0.06,
    "#2f6db3",
    "detail",
    -0.05,
  );
  nav.addWall(m.spot(-half, back), m.spot(half, back));

  // Cornice and bell on top of the clock tower
  const tower: Point = [2789.7, -1815.3];
  const t = new Prop(at(tower), tower, 0);
  t.box(0, 11.9, 0, 5.5, 0.3, 5.7, PLASTER);
  t.box(0, 12.4, 0, 5.9, 0.22, 6.1, PLASTER);
  t.box(0, 12.62, 0, 5.8, 0.7, 6, "#a9674c", 1.9);
  for (const x of [-0.65, 0.65])
    t.box(x, 13.1, 0, 0.42, 2, 0.9, "#a8694c", 0, "brick");
  t.box(0, 15.1, 0, 2, 0.25, 1.2, "#cfa184");
  t.box(0, 15.35, 0, 1.5, 0.4, 0.9, "#a9674c", 0.35);
  t.bar([0, 13.9, 0], [0, 14.7, 0], 0.4, 0.18, "#5d5a4c", 10);
}

/** Rectangle with a hipped roof; the ridge follows the longer side. */
function hip(
  m: Prop,
  roof: MeshBuilder,
  [x0, x1, z0, z1]: [number, number, number, number],
  y: number,
  color: string,
) {
  const SLOPE = 0.36,
    TILE = 2.2;
  const half = Math.min(x1 - x0, z1 - z0) / 2;
  const top = y + half * SLOPE;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const wide = x1 - x0 > z1 - z0;
  const p: V3 = wide ? [x0 + half, top, cz] : [cx, top, z1 - half];
  const q: V3 = wide ? [x1 - half, top, cz] : [cx, top, z0 + half];
  const [a, b, c, d]: V3[] = [
    [x0, y, z1],
    [x1, y, z1],
    [x1, y, z0],
    [x0, y, z0],
  ];
  const face = (points: V3[], along: 0 | 2) => {
    const uv = points.map((v): V2 => [
      v[along] / TILE,
      (v[1] - y) / SLOPE / TILE,
    ]);
    for (let i = 2; i < points.length; i++)
      roof.tri(m.at(points[0]), m.at(points[i - 1]), m.at(points[i]), color, [
        uv[0],
        uv[i - 1],
        uv[i],
      ]);
  };
  if (wide) {
    face([a, b, q, p], 0);
    face([b, c, q], 2);
    face([c, d, p, q], 0);
    face([d, a, p], 2);
  } else {
    face([a, b, p], 0);
    face([b, c, q, p], 2);
    face([c, d, q], 0);
    face([d, a, p, q], 2);
  }
}

/** Asilo Mettica, Frazione Corvione 21: a brick villa behind iron gates. */
function mettica(at: At, nav: Navigation, signs: Signs) {
  const BRICK = "#b5674c",
    WHITE = "#e9e4d8",
    SHUTTER = "#5a4334",
    IRON = "#3b3431",
    TOP = 10.4;
  const front: Point = [3143.7, -1848.95];
  const layers = at(front);

  const arched = (
    m: Prop,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
  ) => {
    const outline = (r: number, foot: number, rise: number) => {
      const o: [number, number][] = [
        [x - r, foot],
        [x + r, foot],
      ];
      for (let i = 0; i <= 6; i++) {
        const k = 1 - i / 3;
        o.push([x + r * k, y + h - 0.35 + rise * Math.sqrt(1 - 0.75 * k * k)]);
      }
      return o;
    };
    m.slab(outline(w / 2 + 0.3, y - 0.05, 0.62), -0.05, 0.08, BRICK);
    m.slab(outline(w / 2, y, 0.35), -0.05, 0.12, fill);
    m.box(x, y, 0.1, 0.07, h - 0.05, 0.08, "#33261f");
    for (const k of [0.35, 0.68])
      m.box(x, y + h * k, 0.1, w, 0.06, 0.07, "#33261f");
    m.box(x, y - 0.17, 0.12, w + 0.5, 0.17, 0.3, WHITE);
  };

  // Corners listed anticlockwise from the west wing; then what each side has.
  const sides: [Point, Point, Point, number][] = [
    [[3132, -1847], [3139.7, -1847.3], [3136, -1830], 2],
    [[3139.6, -1848.8], [3147.7, -1849.1], [3143, -1830], 3],
    [[3147.7, -1847.5], [3155.3, -1847.9], [3151, -1830], 2],
    [[3155.3, -1847.9], [3154.6, -1861.3], [3180, -1855], 3],
    [[3154.1, -1861.3], [3147.2, -1860.9], [3150, -1890], 2],
    [[3146.9, -1863.3], [3138.2, -1863], [3142, -1890], 3],
    [[3138.3, -1860.5], [3131.5, -1860.3], [3135, -1890], 2],
    [[3131.5, -1860.3], [3132, -1847], [3110, -1853], 3],
  ];
  sides.forEach(([a, b, outside, count], side) => {
    const w = facing(a, b, outside, layers);
    const m = new Prop(layers, w.point(w.length / 2, 0), outward(w));
    const half = w.length / 2;
    const entrance = side === 1;
    const beside = nav.heightAt(w.point(half, 0.5));
    const low = beside < 1;
    if (low) w.panel("brick", [0, w.length, 0, 1.25], 0.06, BRICK);
    const string = beside > 5.4 ? beside + 0.1 : 5.35;
    w.slab([0, w.length, string, string + 0.28], 0.12, BRICK);
    w.panel("brick", [0, w.length, TOP - 0.95, TOP], 0.06, BRICK);
    w.slab([0, w.length, TOP - 1.05, TOP - 0.92], 0.12, WHITE);
    // Brick corners, banded with stone
    if (!entrance)
      for (const x of [-half + 0.35, half - 0.35]) {
        m.box(
          x,
          low ? 0 : beside,
          0,
          0.75,
          TOP - (low ? 0 : beside),
          0.3,
          BRICK,
          0,
          "brick",
        );
        for (const y of [1.25, 5.3, 8.9])
          if (low || y > beside) m.box(x, y, 0, 0.85, 0.32, 0.36, WHITE);
      }
    const bay = (w.length - (entrance ? 0.4 : 1.6)) / count;
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * bay;
      arched(m, x, 6.55, 1.35, 2.35, SHUTTER);
      if (!low) continue;
      if (entrance) arched(m, x, 0.5, 1.7, 3.2, "#475a63");
      else arched(m, x, 1.95, 1.35, 2.45, SHUTTER);
    }
    if (!entrance) return;
    // Canopy over the way in, steps and the flag in its flower bed
    m.box(0, 4.35, 0.8, w.length, 0.16, 1.7, "#5b4a42");
    for (const [y, z] of [
      [0, 2.6],
      [0.16, 2.1],
      [0.32, 1.6],
    ])
      m.box(0, y, z / 2, w.length - 0.3, 0.17, z, WHITE);
    nav.addWall(m.spot(-half, 2.6), m.spot(half, 2.6));
    m.box(0, 0, 4.4, 2.2, 0.6, 1.6, WHITE);
    m.box(0, 0.6, 4.4, 1.9, 0.05, 1.3, "#5f7a3d");
    nav.addObstacle(m.spot(0, 4.4), 1.1);
    for (const x of [-0.6, 0, 0.6]) shrub(at, m.spot(x, 4.4), 0.62);
    m.bar([0.9, 0.6, 4.9], [0.9, 4.4, 4.9], 0.04, 0.03, "#c9cccb", 6);
    m.box(0.55, 3.7, 4.9, 0.65, 0.5, 0.03, "#c97b2e");
  });

  // Wide eaves, each wing under its own hips
  const m = new Prop(
    layers,
    front,
    outward(facing([3132, -1847], [3155.3, -1847.9], [3143, -1800], layers)),
  );
  const TILES = "#b9805f";
  for (const [k, box] of (
    [
      [-12.6, 12.6, -13.5, 1.2],
      [-12.7, -3.1, -13.4, 2.6],
      [3.1, 12.7, -13.4, 2.6],
      [-6.4, 4.2, -15.3, -5],
    ] as [number, number, number, number][]
  ).entries()) {
    const [x0, x1, z0, z1] = box;
    const y = TOP + 0.02 + k * 0.012;
    m.box(
      (x0 + x1) / 2,
      y - 0.02,
      (z0 + z1) / 2,
      x1 - x0,
      0.2,
      z1 - z0,
      "#54402f",
    );
    m.slab(
      [
        [x0, y - 0.02],
        [x1, y - 0.02],
        [x1, y],
        [x0, y],
      ],
      z0,
      z1,
      "#6f5643",
    );
    hip(m, layers.roof, box, y + 0.19, TILES);
  }

  // Railing on a low wall, and iron gates left open between brick piers
  const west: Point = [3138.2, -1832.8],
    east: Point = [3148.2, -1833.3];
  for (const line of [
    [[3116.7, -1831.6], west],
    [east, [3170.1, -1834.2]],
  ] as Point[][]) {
    fence(at, nav, line, {
      height: 1.35,
      post: "#a39c90",
      bars: ["#a39c90"],
      pitch: 3.6,
      base: { height: 1, color: "#b9b2a2", cap: "#8d877b" },
    });
    const w = facing(line[0], line[1], [3143, -1800], at(line[0], elevation));
    const n = Math.round(w.length / 3.6);
    for (let i = 0; i <= n; i++) {
      const t = Math.min(w.length - 0.3, Math.max(0.3, (i * w.length) / n));
      w.slab([t - 0.3, t + 0.3, 0, 0.98], 0.2, BRICK, "brick");
      new Prop(at(w.point(t, 0)), w.point(t, 0), outward(w)).box(
        0,
        1,
        0,
        0.24,
        1.55,
        0.2,
        "#96705f",
        0.03,
      );
    }
  }
  const gates = facing(west, east, [3143, -1800], at([3143, -1833]));
  const g = new Prop(
    at([3143, -1833]),
    gates.point(gates.length / 2, 0),
    outward(gates),
  );
  const iron = new Prop(
    at([3143, -1833]),
    gates.point(gates.length / 2, 0),
    outward(gates),
    "detail",
  );
  const L = gates.length / 2;
  const PIERS = [
    [-L + 0.2, 3],
    [-L + 3, 3.5],
    [L - 0.3, 3.5],
  ];
  for (const [x, h] of PIERS) {
    g.box(x, -0.2, 0, 1, 0.7, 1, "#c9c4b8", 0.06);
    g.box(x, 0.5, 0, 0.8, h - 0.5, 0.8, "#c0694c", 0, "brick");
    g.box(x, h, 0, 1, 0.3, 1, "#cbc6ba");
    g.box(x, h + 0.3, 0, 0.94, 0.22, 0.94, "#bdb8ab", 0.12);
    nav.addObstacle(g.spot(x, 0), 0.5);
  }
  const leaf = (x: number, width: number) => {
    for (const y of [0.2, 1.1, 1.95])
      iron.box(x, y, -width / 2 - 0.4, 0.05, 0.07, width, IRON);
    for (let z = 0.4; z <= width + 0.4; z += 0.2)
      iron.box(
        x,
        0.15,
        -z,
        0.035,
        2 + 0.35 * Math.sin((z / width) * 3),
        0.035,
        IRON,
      );
    nav.addWall(g.spot(x, -0.4), g.spot(x, -width - 0.4));
  };
  leaf(-L + 0.65, 1.7);
  leaf(-L + 3.4, 2.9);
  leaf(L - 0.75, 2.9);
  // Name on the wall beside the gate
  const board = facing(east, [3170.1, -1834.2], [3155, -1800], at(east));
  signs.add(
    "ASILO METTICA",
    board,
    board.length - 4.2,
    1.35,
    4.2,
    elevation(east),
    "#f3f1ea",
    0.16,
    0.7,
    "#7a3527",
  );
}

export function addSchools(at: At, nav: Navigation, signs: Signs) {
  bagnaschi(at, nav, signs);
  allegri(at, signs);
  mettica(at, nav, signs);
  ostello(at, nav, signs);
}
