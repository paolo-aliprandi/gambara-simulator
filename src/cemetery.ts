import { Wall, type Layers } from "./buildings";
import {
  nearestOnLine,
  noise,
  pointInPolygon,
  type Point,
  type Polygon,
} from "./geo";
import { oriented } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { PORCH, surveyed } from "./terrain";
import type { Feature } from "./types";

const CREAM = "#e6d8b2",
  LILAC = "#cdbfb8",
  OCHRE = "#d2ab84",
  WHITE = "#ebe8e1",
  IRON = "#2f3133";

/** Surveyed wings of the cemetery, keyed by a point inside. */
export const WINGS = {
  south: [-336.3, -575.3],
  north: [-348.9, -611.5],
  southGallery: [-310, -570.6],
  northGallery: [-335, -630.8],
  chapel: [-280.5, -615],
} satisfies Record<string, Point>;

/** Ground enclosed by the wings, up to the back of the porch. */
const COURT: Point[] = [
  [-338.4, -585.7],
  [-331.5, -568.9],
  [-296.76, -577.61],
  [-291.14, -579.79],
  [-286.46, -583.37],
  [-282.85, -588.1],
  [-280.77, -593.85],
  [-280.35, -600.67],
  [-280.86, -604.31],
  [-283.3, -611.46],
  [-284.45, -611.06],
  [-286.11, -615.91],
  [-284.92, -616.33],
  [-286.99, -622.15],
  [-290.45, -628.5],
  [-296.78, -633.81],
  [-303.17, -636.35],
  [-308.3, -636.79],
  [-313.64, -635.99],
  [-349.12, -623.85],
  [-349.2, -619.54],
  [-343.44, -602.81],
  [-338.4, -585.7],
];
const ROUNDEL: Point = [-307, -606];

/** Whether p belongs to the cemetery or to the strips along its walls. */
export const nearCemetery = (p: Point) =>
  Math.hypot(p[0] - ROUNDEL[0], p[1] - ROUNDEL[1]) < 62;

/** Lawns in front of the wings, kept low so that the front stays in view. */
export const inFrontOfCemetery = (p: Point) => {
  const { z } = axes();
  const out = (p[0] - PORCH.middle[0]) * z[0] + (p[1] - PORCH.middle[1]) * z[1];
  return nearCemetery(p) && out > -3 && p[1] < -568;
};

/** The cemetery on Via Brescia, shaped by eye after street-level views. */
export function addCemetery(
  features: Feature[],
  at: (p: Point, lift: (p: Point) => number) => Layers,
  nav: Navigation,
  signs: Signs,
) {
  // Following the ground everywhere, nothing floats and nothing is buried.
  const ground = (p: Point) => at(p, surveyed);
  for (const [name, inside] of Object.entries(WINGS)) {
    const wing = features.find(
      (f) =>
        f.kind === "building" &&
        f.polygons?.some((polygon) => pointInPolygon(inside, polygon)),
    );
    if (wing) addWing(name as keyof typeof WINGS, wing, ground(inside), signs);
  }
  porch(ground, nav, signs);

  const court = ground(ROUNDEL);
  court.detail.cap([COURT], 0.01, "#d3c8b4");
  for (const f of features) {
    if (f.kind !== "land" || f.tags.cover !== "yard") continue;
    for (const polygon of f.polygons ?? [])
      if (
        polygon[0].filter((p) => pointInPolygon(p, [COURT])).length >
        polygon[0].length / 2
      )
        if (pointInPolygon(ROUNDEL, polygon))
          court.detail.cap(polygon, 0.03, "#a8a49b");
        else buryIn(polygon, f.tags.color, ground, nav);
  }
  // Clipped trees along the avenue from the gate to the chapel.
  const { z: out, x: side } = axes();
  const { middle, back } = PORCH;
  for (let u = back + 8; u < 57; u += 2.8)
    for (const s of [-2.1, 2.1]) {
      const p: Point = [
        middle[0] - out[0] * u + side[0] * s,
        middle[1] - out[1] * u + side[1] * s,
      ];
      if (Math.hypot(p[0] - ROUNDEL[0], p[1] - ROUNDEL[1]) < 6.5) continue;
      const m = new Prop(ground(p), p, u);
      m.bar([0, 0, 0], [0, 0.9, 0], 0.07, 0.06, "#6d5540", 5);
      m.ball(0, 1.3, 0, 0.55, noise(u, s) < 0.5 ? "#5f8a3c" : "#6f9a45");
      nav.addObstacle(p, 0.3);
    }
}

/** Outward and leftward directions of an entrance. */
function axes(heading = PORCH.heading): { z: Point; x: Point } {
  const z: Point = [Math.sin(heading), Math.cos(heading)];
  return { z, x: [z[1], -z[0]] };
}

function addWing(
  name: keyof typeof WINGS,
  f: Feature,
  layers: Layers,
  signs: Signs,
) {
  const height = parseFloat(f.tags.height);
  const gallery = name.endsWith("Gallery"),
    low = name === "south" || name === "north";
  for (const polygon of f.polygons ?? []) {
    const ring = oriented(polygon[0]);
    layers.plain.cap([ring], height + 0.05, low ? "#94897f" : "#dcd6ca");
    for (let i = 1; i < ring.length; i++) {
      const w = new Wall(ring[i - 1], ring[i], layers),
        L = w.length;
      if (L < 0.05) continue;
      w.panel("plaster", [0, L, 0, height], 0, CREAM);
      w.slab([0, L, 0, 0.55], 0.05, LILAC);
      w.slab([-0.1, L + 0.1, height - 0.3, height + 0.08], 0.28, WHITE);
      const middle = w.point(L / 2, 1);
      const inner = pointInPolygon(middle, [COURT]);
      if (gallery && inner) niches(w, height);
      else if (gallery && L > 9)
        for (let t = 2.5; t < L - 1; t += 5)
          w.slab([t - 0.15, t + 0.15, 0.55, height - 0.3], 0.16, LILAC);
      else if (low && L > 12 && !inner) crosses(w, height);
      else if (name === "southGallery" && L > 4 && w.dir[1] < -0.8)
        window(w, L / 2, 2.2, 0.9, 1.7);
      if (name !== "chapel" || !inner || L < 4) continue;
      const t = L / 2;
      w.slab([t - 1.15, t + 1.15, 0, 3.5], 0.14, WHITE);
      w.slab([t - 0.75, t + 0.75, 0, 3.05], 0.18, "#39454a");
      w.slab([t - 0.1, t + 0.1, 5.4, 7.4], 0.1, WHITE);
      w.slab([t - 0.6, t + 0.6, 6.5, 6.7], 0.1, WHITE);
      signs.add(
        "RESURRECTURIS",
        w,
        t,
        4,
        3.4,
        surveyed(w.point(t, 0)),
        CREAM,
        0.06,
      );
    }
  }
}

function window(w: Wall, t: number, y: number, width: number, h: number) {
  const half = width / 2;
  w.slab(
    [t - half - 0.18, t + half + 0.18, y - 0.18, y + h + 0.18],
    0.1,
    WHITE,
  );
  w.slab([t - half, t + half, y, y + h], 0.13, "#39454a");
}

/** Street front of the low wings: crosses and slits between pilasters. */
function crosses(w: Wall, height: number) {
  const bays = 7,
    step = w.length / bays;
  for (let i = 0; i <= bays; i++) {
    const t = Math.min(w.length - 0.2, Math.max(0.2, i * step));
    w.slab([t - 0.2, t + 0.2, 0, height - 0.3], 0.2, WHITE);
  }
  for (let i = 0; i < bays; i++) {
    const t = (i + 0.5) * step;
    if (i % 2)
      for (const o of [-0.55, 0, 0.55])
        w.slab([t + o - 0.14, t + o + 0.14, 1.4, 3.3], 0.07, WHITE);
    else {
      // Cross pattée: arms that widen towards their ends.
      w.slab([t - 0.13, t + 0.13, 1.85, 2.95], 0.08, WHITE);
      w.slab([t - 0.55, t + 0.55, 2.27, 2.53], 0.08, WHITE);
      for (const [reach, spread] of [
        [0.36, 0.19],
        [0.2, 0.27],
      ])
        for (const s of [-1, 1]) {
          const [near, far] = [0.55 - reach, 0.55].map((v) => v * s);
          const [lo, hi] = [Math.min(near, far), Math.max(near, far)];
          w.slab([t - spread, t + spread, 2.4 + lo, 2.4 + hi], 0.08, WHITE);
          w.slab([t + lo, t + hi, 2.4 - spread, 2.4 + spread], 0.08, WHITE);
        }
    }
  }
}

/** Burial niches in rows, framed by pillars. */
export function niches(w: Wall, height: number) {
  const L = w.length,
    columns = Math.floor((L - 0.4) / 0.85),
    rows = Math.floor((height - 1.6) / 0.8);
  const first = (L - columns * 0.85) / 2;
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const [t, y] = [first + i * 0.85, 0.65 + j * 0.8];
      const seed = noise(w.a[0] + i, w.a[1] + j);
      w.panel(
        "detail",
        [t + 0.05, t + 0.8, y + 0.05, y + 0.75],
        0.04,
        ["#e2ded5", "#d3cfc7", "#ddd3c4"][Math.floor(seed * 3)],
      );
      if (seed < 0.85)
        w.panel(
          "detail",
          [t + 0.55, t + 0.68, y + 0.12, y + 0.34],
          0.07,
          ["#c9414f", "#e5b93c", "#7d9f4a", "#d987a5"][
            Math.floor(noise(i, j, 9) * 4)
          ],
        );
    }
  if (L > 3)
    for (let i = 0, n = Math.round(L / 4.4); i <= n; i++) {
      const t = Math.min(L - 0.2, Math.max(0.2, (i * L) / n));
      w.slab([t - 0.2, t + 0.2, 0, height - 0.3], 0.35, WHITE);
    }
  w.slab([0, L, height - 0.95, height - 0.3], 0.3, CREAM);
}

/** Rows of graves, aligned with the avenue. */
export function buryIn(
  polygon: Polygon,
  color = "#c8bfae",
  ground: (p: Point) => Layers,
  nav: Navigation,
  heading = PORCH.heading,
) {
  const { x, z } = axes(heading);
  const [ring] = polygon;
  ground(ring[0]).detail.cap(polygon, 0.03, color);
  const across = ring.map((p) => p[0] * x[0] + p[1] * x[1]),
    along = ring.map((p) => p[0] * z[0] + p[1] * z[1]);
  for (let v = Math.min(...along); v < Math.max(...along); v += 1.45)
    for (let u = Math.min(...across); u < Math.max(...across); u += 3.1) {
      const p: Point = [x[0] * u + z[0] * v, x[1] * u + z[1] * v];
      if (!pointInPolygon(p, polygon)) continue;
      if (nearestOnLine(p, ring).distance < 1.3) continue;
      const seed = noise(p[0], p[1]);
      if (seed < 0.08) continue;
      const pick = (salt: number, list: string[]) =>
        list[Math.floor(noise(p[0], p[1], salt) * list.length)];
      const marble = pick(1, ["#dcd9d2", "#c9c6c0", "#8d8c8b", "#6b6663"]);
      const m = new Prop(ground(p), p, heading + Math.PI / 2);
      const h = 0.75 + seed * 0.5;
      m.box(0, 0.03, 0.1, 0.85, 0.28, 1.9, marble);
      m.box(0, 0.31, -0.75, 0.8, h, 0.13, marble, 0.04);
      m.box(0, 0.31 + h * 0.45, -0.67, 0.18, 0.24, 0.03, "#efe9dc");
      if (seed > 0.45) {
        m.box(0, 0.31 + h, -0.75, 0.07, 0.5, 0.07, IRON);
        m.box(0, 0.6 + h, -0.75, 0.32, 0.07, 0.07, IRON);
      }
      m.box(
        0.22,
        0.31,
        -0.45,
        0.24,
        0.26,
        0.24,
        pick(2, ["#c9414f", "#e5b93c", "#f0ece2", "#d987a5", "#6f9a45"]),
        0.03,
      );
      nav.addObstacle(p, 0.55);
    }
}

/** Entrance porch: five bays with a dedication, an angel on the cornice. */
function porch(ground: (p: Point) => Layers, nav: Navigation, signs: Signs) {
  const { middle, heading, half, back, rise } = PORCH;
  const m = new Prop(ground(middle), middle, heading);
  const block = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    color: string,
  ) =>
    m.slab(
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
      z0,
      z1,
      color,
    );
  const wall = (x0: number, z0: number, x1: number, z1: number) =>
    nav.addWall(m.spot(x0, z0), m.spot(x1, z1));
  const OPEN = 7.1,
    TOP = 7,
    LINTEL = 5.3;
  const rear = -back;

  // Floor and steps, down to the street and into the courtyard.
  block(-half, half, 0, rise, rear, 0.35, "#c9c4ba");
  for (const [z0, z1] of [
    [0.35, 0.7],
    [rear - 0.35, rear],
  ])
    block(-half, half, 0, (rise * 2) / 3, z0, z1, "#b5afa4");
  for (const [z0, z1] of [
    [0.7, 1.05],
    [rear - 0.7, rear - 0.35],
  ])
    block(-half, half, 0, rise / 3, z0, z1, "#a7a196");

  for (const s of [-1, 1]) {
    const span = (a: number, b: number): [number, number] =>
      s > 0 ? [a, b] : [-b, -a];
    // Piers lean inwards, banded in two colours.
    const pier = (y0: number, y1: number, z: number, color: string) => {
      const lean = (y: number) => half - (0.45 * y) / TOP;
      const outline: [number, number][] = [
        [s * OPEN, y0],
        [s * lean(y0), y0],
        [s * lean(y1), y1],
        [s * OPEN, y1],
      ];
      m.slab(s > 0 ? outline : outline.reverse(), -0.9, z, color);
    };
    pier(rise, TOP - 0.3, 0, LILAC);
    for (let y = rise + 0.9; y < TOP - 1.2; y += 0.7)
      pier(y, y + 0.52, 0.05, CREAM);
    block(...span(OPEN + 0.05, half - 0.4), rise, TOP - 0.3, rear, -0.9, CREAM);
    block(...span(OPEN, OPEN + 0.05), rise, LINTEL + 0.7, rear, -0.9, OCHRE);
    // Parapet with the columns standing on it.
    block(...span(1.1, OPEN), rise, rise + 0.85, -0.55, 0, CREAM);
    block(...span(1.05, OPEN), rise + 0.85, rise + 0.97, -0.62, 0.07, LILAC);
    for (const c of [1.5, 4.4]) {
      const x = s * c,
        y = rise + 0.97;
      m.bar([x, y, -0.3], [x, LINTEL - 0.75, -0.3], 0.35, 0.3, WHITE, 12);
      for (let k = y + 0.6; k < LINTEL - 0.9; k += 0.62)
        m.bar([x, k, -0.3], [x, k + 0.04, -0.3], 0.36, 0.36, "#c9c6c0", 12);
      m.bar(
        [x, LINTEL - 0.75, -0.3],
        [x, LINTEL - 0.15, -0.3],
        0.3,
        0.5,
        WHITE,
        8,
      );
      m.box(x, LINTEL - 0.15, -0.3, 1, 0.15, 0.8, WHITE);
      block(x - 0.3, x + 0.3, rise + 0.15, rise + 0.7, 0, 0.03, WHITE);
      // Pilasters answer the columns on the back wall.
      block(
        x - 0.25,
        x + 0.25,
        rise,
        LINTEL,
        rear + 0.4,
        rear + 0.5,
        "#dcb994",
      );
    }
    m.box(s * 2.95, rise + 0.97, -0.3, 0.8, 0.3, 0.35, WHITE);
    for (const o of [-0.2, 0.2])
      m.ball(s * 2.95 + o, rise + 1.5, -0.3, 0.27, "#4d7a3a");
    // Handrail beside the gate.
    for (const z of [0.1, 0.95]) {
      const y = z < 0.5 ? rise : rise / 3;
      m.bar([s * 1.2, y, z], [s * 1.2, y + 1, z], 0.05, 0.04, IRON, 6);
    }
    m.bar(
      [s * 1.2, rise + 1, 0.1],
      [s * 1.2, rise / 3 + 1, 0.95],
      0.04,
      0.04,
      IRON,
      6,
    );
    // Rough stone markers at the ends of the cornice.
    m.box(s * 7.7, TOP, -0.7, 1.05, 1.15, 0.9, "#b99c80", 0.14);
    m.ball(s * 7.7, TOP + 1.25, -0.7, 0.36, "#a78c73");

    wall(s * 1.1, -0.28, s * OPEN, -0.28);
    wall(s * OPEN, -0.28, s * half, -0.28);
    wall(s * OPEN, -0.28, s * OPEN, rear);
    wall(s * 0.9, rear + 0.2, s * half, rear + 0.2);
  }

  // Back wall with barred windows on either side of the gate.
  const face = (x0: number, x1: number, y0: number, y1: number) => {
    block(x0, x1, y0, y1, rear + 0.2, rear + 0.4, OCHRE);
    block(x0, x1, y0, y1, rear, rear + 0.2, CREAM);
  };
  const openings: [x: number, half: number, sill: number, top: number][] = [
    [-5.8, 0.5, 1.75, 3.75],
    [-2.95, 0.5, 1.75, 3.75],
    [0, 0.9, rise, 3.4],
    [2.95, 0.5, 1.75, 3.75],
    [5.8, 0.5, 1.75, 3.75],
  ];
  let from = -half + 0.4;
  for (const [x, w, sill, top] of openings) {
    face(from, x - w, rise, TOP - 0.3);
    if (sill > rise) face(x - w, x + w, rise, sill);
    face(x - w, x + w, top, TOP - 0.3);
    from = x + w;
    for (const s of [-1, 1])
      block(
        x + (s > 0 ? w : -w - 0.18),
        x + (s > 0 ? w + 0.18 : -w),
        sill,
        top,
        rear - 0.06,
        rear + 0.46,
        WHITE,
      );
    block(
      x - w - 0.3,
      x + w + 0.3,
      top,
      top + 0.3,
      rear - 0.1,
      rear + 0.5,
      WHITE,
    );
    if (sill === rise) continue;
    block(
      x - w - 0.25,
      x + w + 0.25,
      sill - 0.12,
      sill,
      rear,
      rear + 0.55,
      WHITE,
    );
    for (let i = 1; i < 5; i++)
      m.box(
        x - w + (i * w * 2) / 5,
        sill,
        rear + 0.2,
        0.03,
        top - sill,
        0.03,
        IRON,
      );
    for (let y = sill + 0.35; y < top; y += 0.4)
      m.box(x, y, rear + 0.2, w * 2, 0.03, 0.03, IRON);
  }
  face(from, half - 0.4, rise, TOP - 0.3);

  // Entablature, ceiling and cornice.
  block(-8.65, 8.65, LINTEL, TOP - 0.3, -0.9, 0, LILAC);
  block(-OPEN, OPEN, LINTEL + 0.6, LINTEL + 0.7, rear + 0.4, -0.9, "#dcc3a4");
  for (const x of [-4.4, -1.5, 1.5, 4.4])
    block(
      x - 0.2,
      x + 0.2,
      LINTEL + 0.2,
      LINTEL + 0.6,
      rear + 0.4,
      -0.9,
      OCHRE,
    );
  block(-half - 0.2, half + 0.2, TOP - 0.3, TOP, rear - 0.35, 0.55, WHITE);
  m.bar([0, 4.6, -3], [0, LINTEL + 0.6, -3], 0.02, 0.02, IRON, 4);
  m.box(0, 4.2, -3, 0.35, 0.45, 0.35, IRON, 0.06);

  const lift = surveyed(middle);
  const front = new Wall(m.spot(half, 0), m.spot(-half, 0), ground(middle));
  const rearWall = new Wall(
    m.spot(half, rear + 0.4),
    m.spot(-half, rear + 0.4),
    ground(middle),
  );
  const bays = [-5.8, -2.95, 0, 2.95, 5.8];
  ["REQUIEM", "AETERNAM", "DONA", "EIS", "DOMINE"].forEach((word, i) => {
    const x = bays[i];
    block(x - 1.15, x + 1.15, LINTEL + 0.4, LINTEL + 1.02, 0, 0.05, WHITE);
    signs.add(
      word,
      front,
      half - x,
      LINTEL + 0.46,
      2.2,
      lift,
      WHITE,
      0.08,
      0.5,
    );
  });
  ["ET", "LUX", "PERPETUA", "LUCEAT", "EIS"].forEach((word, i) =>
    signs.add(
      word,
      rearWall,
      half - bays[i],
      4.55,
      2.2,
      lift,
      OCHRE,
      0.03,
      0.4,
    ),
  );

  // The angel.
  const STONE = "#c9c5bb";
  m.box(0, TOP, -0.5, 1, 0.35, 0.9, WHITE);
  m.bar([0, TOP + 0.35, -0.5], [0, TOP + 1.75, -0.5], 0.34, 0.2, STONE, 9);
  m.ball(0, TOP + 1.95, -0.5, 0.17, STONE);
  for (const s of [-1, 1]) {
    const wing: [number, number][] = [
      [s * 0.08, TOP + 0.75],
      [s * 0.4, TOP + 0.6],
      [s * 0.52, TOP + 1.6],
      [s * 0.3, TOP + 2.05],
      [s * 0.08, TOP + 1.6],
    ];
    m.slab(s > 0 ? wing : wing.reverse(), -0.82, -0.72, STONE);
    m.bar(
      [s * 0.24, TOP + 1.6, -0.45],
      [s * 0.06, TOP + 1.4, -0.12],
      0.08,
      0.06,
      STONE,
      6,
    );
  }
}
