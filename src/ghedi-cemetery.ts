import { niches } from "./cemetery";
import {
  nearestOnLine,
  noise,
  pointInPolygon,
  type Point,
  type Polygon,
} from "./geo";
import { Prop } from "./monuments";
import { Site } from "./site";
import { facing, fence } from "./street";
import { elevation } from "./terrain";
import type { Works } from "./town-code";
import type { WorldData } from "./types";

const BLOCKS = new Set(
  "371 583 687 832 983 2237 2800 2823 2827 3078 3239 3634 4265 4824 4861 4915 5220 6740 6879 7428 7712 8026 8447 8522 8543 8621 8652 8820 9157"
    .split(" ")
    .map((id) => `gh-v${id}`),
);
const WHITE = "#e9e7e0",
  STONE = "#bdbab1",
  IRON = "#2b2b2c";
/** Everything inside the walls, after OpenStreetMap. */
const GROUNDS: Polygon = [
  [
    [-863.3, -16884.8],
    [-883.4, -16819.3],
    [-926, -16831.4],
    [-972.7, -16674.9],
    [-857.4, -16641.8],
    [-793.1, -16864.6],
    [-863.3, -16884.8],
  ],
];
/** Tree-lined way between the two porticoes. */
const AVENUE: Polygon = [
  [
    [-862, -16881],
    [-843.5, -16876],
    [-890, -16720],
    [-908, -16724],
    [-862, -16881],
  ],
];
/** Graves, north and south of the row of chapels in the middle. */
const FIELDS: Polygon[] = [
  [
    [
      [-835, -16870],
      [-798, -16859.5],
      [-817.5, -16794],
      [-855, -16804.5],
      [-835, -16870],
    ],
  ],
  [
    [
      [-858, -16790],
      [-819, -16778.5],
      [-839.5, -16709.5],
      [-879, -16721.5],
      [-858, -16790],
    ],
  ],
];
/** Direction of the avenue. */
const HEADING = Math.atan2(-0.29, 0.957);

export function retouchGhediCemetery(data: WorldData) {
  for (const f of data.features)
    if (BLOCKS.has(f.id)) f.tags.cemetery = "ghedi";
}

function graves({ at, nav }: Works, field: Polygon) {
  const z: Point = [Math.sin(HEADING), Math.cos(HEADING)],
    x: Point = [z[1], -z[0]];
  const [ring] = field;
  const across = ring.map((p) => p[0] * x[0] + p[1] * x[1]),
    along = ring.map((p) => p[0] * z[0] + p[1] * z[1]);
  const start = Math.min(...along),
    left = Math.min(...across);
  for (let i = 0; start + i * 1.4 < Math.max(...along); i++)
    for (let j = 0; left + j * 2.9 < Math.max(...across); j++) {
      const v = start + i * 1.4,
        u = left + j * 2.9;
      const p: Point = [x[0] * u + z[0] * v, x[1] * u + z[1] * v];
      const seed = noise(p[0], p[1]);
      // Cross paths, and a few plots without a stone.
      if (seed < 0.06 || i % 15 === 14 || j % 6 === 5) continue;
      if (!pointInPolygon(p, field) || nearestOnLine(p, ring).distance < 1)
        continue;
      const marble = ["#dcd9d2", "#c9c6c0", "#a3a19d", "#8b8683"][
        Math.floor(noise(p[0], p[1], 1) * 4)
      ];
      const m = new Prop(at(p), p, HEADING + Math.PI / 2, "detail");
      m.box(0, 0, 0.1, 0.85, 0.3, 1.9, marble);
      m.box(0, 0.3, -0.75, 0.8, 0.7 + seed * 0.5, 0.13, marble);
      if (seed > 0.5)
        m.box(
          0.2,
          0.3,
          -0.45,
          0.24,
          0.26,
          0.24,
          ["#c9414f", "#e5b93c", "#f0ece2", "#d987a5"][
            Math.floor(seed * 40) % 4
          ],
        );
      nav.addObstacle(p, 0.55);
    }
}

/** The front follows Street View; the inside is read from above. */
export function addGhediCemetery(works: Works) {
  const { data, at, nav } = works;
  for (const f of data.features) {
    if (!BLOCKS.has(f.id)) continue;
    const height = Number(f.tags.height);
    for (const w of new Site(data, at, f.id).walls()) {
      const L = w.length,
        out = w.point(L / 2, 0.7);
      if (!pointInPolygon(out, GROUNDS)) {
        w.slab([0, L, height - 0.25, height + 0.05], 0.18, "#77756e");
        continue;
      }
      if (!nav.isFree(w.point(L / 2, 0.4), 0.05)) continue;
      if (L > 1.2) niches(w, height);
      if (L < 8 || !pointInPolygon(w.point(L / 2, 2), AVENUE)) continue;
      // Portico on square pillars along the avenue.
      const top = Math.max(height, 4.6);
      w.slab([0, L, top - 0.5, top + 0.05], 3.6, WHITE, "plain", 0);
      for (let i = 0, n = Math.round(L / 3.6); i <= n; i++) {
        const t = Math.min(L - 0.25, Math.max(0.25, (i * L) / n));
        w.slab([t - 0.2, t + 0.2, 0, top - 0.5], 3.45, WHITE, "plain", 3.05);
        nav.addObstacle(w.point(t, 3.25), 0.3);
      }
    }
  }
  for (const field of FIELDS) graves(works, field);
  // Railings between the pavilions, open in the middle.
  const rail = {
    height: 2.3,
    post: IRON,
    bars: [IRON],
    pitch: 0.18,
    base: { height: 0.5, color: STONE, cap: "#d2cfc6" },
  };
  for (const [a, b] of [
    [
      [-858.8, -16884],
      [-854.6, -16882.8],
    ],
    [
      [-849.4, -16881.3],
      [-844.8, -16880],
    ],
    [
      [-832.2, -16876],
      [-796.4, -16865.6],
    ],
  ] as [Point, Point][])
    fence(at, nav, [a, b], rail);
  for (const p of [
    [-854.6, -16882.8],
    [-849.4, -16881.3],
  ] as Point[]) {
    const m = new Prop(at(p), p, HEADING);
    m.box(0, 0, 0, 0.7, 3, 0.7, STONE);
    m.box(0, 3, 0, 0.9, 0.2, 0.9, "#d2cfc6");
    nav.addObstacle(p, 0.5);
  }
  // Blocks like merlons and an iron cross on each pavilion of the front.
  for (const [id, p] of [
    ["gh-v6740", [-861.3, -16885.3]],
    ["gh-v8621", [-842, -16879.3]],
    ["gh-v2237", [-834.5, -16877.2]],
    ["gh-v8026", [-793.7, -16864.9]],
  ] as [string, Point][]) {
    const site = new Site(data, at, id),
      w = site.wall(p),
      L = w.length,
      top = Number(data.features.find((f) => f.id === id)!.tags.height);
    w.slab([0, L, 0, top], 0.05, STONE);
    w.slab([-0.1, L + 0.1, top - 0.6, top - 0.3], 0.25, "#d2cfc6");
    for (const t of [0.4, L / 2, L - 0.4])
      w.slab([t - 0.35, t + 0.35, top, top + 0.7], 0.1, STONE, "plain", -0.6);
    w.slab([L / 2 - 0.55, L / 2 + 0.55, 0, 2.5], 0.12, IRON);
    const p0 = w.point(L / 2, -0.25);
    const cross = new Prop(at(p0, site.floor), p0, 0);
    cross.box(0, top + 0.7, 0, 0.08, 1.2, 0.08, IRON);
    const bar = facing(
      w.point(L / 2 - 0.35, 0),
      w.point(L / 2 + 0.35, 0),
      w.point(L / 2, 2),
      site.layers(),
    );
    bar.slab([0, 0.7, top + 1.4, top + 1.48], -0.2, IRON, "detail", -0.3);
  }
}
