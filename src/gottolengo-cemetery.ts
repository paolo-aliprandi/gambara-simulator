import clipping from "polygon-clipping";
import { buryIn, niches } from "./cemetery";
import { pointInPolygon, type Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { onWall, Site } from "./site";
import { facing, type At } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

/** OSM cemetery way 834215641, including the eastern extension. */
const OUTLINE: Point[] = [
  [-1624.89, -3018.49],
  [-1631.82, -2988.1],
  [-1724.37, -2994],
  [-1726.44, -2990.46],
  [-1729.24, -2987.22],
  [-1734.26, -2983.97],
  [-1738.84, -2982.05],
  [-1742.53, -2981.31],
  [-1743.56, -2978.36],
  [-1746.37, -2974.53],
  [-1748.72, -2971.87],
  [-1752.71, -2966.41],
  [-1755.22, -2961.25],
  [-1756.84, -2957.56],
  [-1791.68, -2959.77],
  [-1790.13, -2983.49],
  [-1788.46, -3009.17],
  [-1788.22, -3012.69],
  [-1784.89, -3063.64],
  [-1755.52, -3062.01],
  [-1707.54, -3047.41],
  [-1667.99, -3034.86],
  [-1624.89, -3018.49],
];
/** Burial beds traced from the orthophoto, not the survey's building holes. */
const BEDS: Point[][] = [
  [
    [-1777, -3033],
    [-1768, -3032.5],
    [-1769, -3017],
    [-1778, -3017.5],
  ],
  [
    [-1765.5, -3032],
    [-1755, -3031.3],
    [-1756, -3016],
    [-1766.5, -3016.7],
  ],
  [
    [-1744, -3028],
    [-1735, -3027.4],
    [-1736, -3014],
    [-1745, -3014.6],
  ],
  [
    [-1779, -3002],
    [-1769, -3001.4],
    [-1770, -2988],
    [-1780, -2988.6],
  ],
  [
    [-1766.5, -3001.4],
    [-1757.5, -3000.8],
    [-1758.5, -2987],
    [-1767.5, -2987.6],
  ],
  [
    [-1744, -2999.7],
    [-1736, -2999.1],
    [-1740, -2990.5],
    [-1746, -2988.5],
  ],
  [
    [-1702, -3029.5],
    [-1680.5, -3024.5],
    [-1680, -3016.5],
    [-1703, -3018],
  ],
].map((r) => [...r, r[0]] as Point[]);
const GATE: [Point, Point] = [
  [-1785.73, -3007.51],
  [-1785.4, -3015.32],
];
const BARE = new Set(["go-v854", "go-v185", "go-v1779", "go-v2000"]);
const CREAM = "#e5dfcc",
  WHITE = "#eeeae0",
  DARK = "#3e4543";

export function retouchGottolengoCemetery(data: WorldData) {
  for (const f of data.features) {
    const ring = f.polygons?.[0]?.[0];
    if (f.kind !== "building" || !ring) continue;
    const center: Point = [
      ring.reduce((s, p) => s + p[0], 0) / ring.length,
      ring.reduce((s, p) => s + p[1], 0) / ring.length,
    ];
    if (pointInPolygon(center, [OUTLINE])) f.tags.cemetery = "gottolengo";
  }
  if (data.features.some((f) => f.id.startsWith("go-cemetery-bed-"))) return;
  const court = data.features.find((f) => f.id === "go-yards598")!.polygons![0];
  for (const [i, bed] of BEDS.entries())
    data.features.push({
      id: `go-cemetery-bed-${i}`,
      kind: "surface",
      tags: { surface: "gravel" },
      polygons: clipping.intersection([bed], court),
    });
}

function entrance(at: At, nav: Navigation, signs: Signs) {
  const p: Point = [-1785.565, -3011.415],
    floor = elevation(p);
  const w = facing(...GATE, [-1795, -3013.1], at(p, floor)),
    L = w.length;
  for (const t of [0.25, L - 0.25]) {
    w.slab([t - 0.25, t + 0.25, 0, 4.35], 0.25, CREAM, "plaster", -0.25);
    w.slab([t - 0.4, t + 0.4, 4.25, 4.5], 0.4, WHITE, "plain", -0.4);
    nav.addObstacle(w.point(t, 0), 0.3);
    const leaf = onWall(w, t, -0.3);
    for (let z = -2.6; z < 0; z += 0.22)
      leaf.box(0, 0.12, z, 0.045, 2.7, 0.045, DARK);
    for (const y of [0.3, 1.5, 2.7])
      leaf.box(0, y, -1.3, 0.06, 0.07, 2.6, DARK);
    nav.addWall(w.point(t, -0.3), w.point(t, -2.9));
  }
  w.slab([0, L, 3.75, 4.35], 0.22, CREAM, "plaster", -0.15);
  signs.add(
    "CIMITERO DI GOTTOLENGO",
    w,
    L / 2,
    3.87,
    L - 1,
    floor,
    CREAM,
    0.25,
    0.38,
    DARK,
  );
  const cross = onWall(w, L / 2);
  cross.slab(
    [
      [-L / 2 - 0.2, 4.5],
      [L / 2 + 0.2, 4.5],
      [0, 5.55],
    ],
    -0.18,
    0.27,
    WHITE,
  );
  cross.slab(
    [
      [-L / 2 + 0.7, 4.65],
      [L / 2 - 0.7, 4.65],
      [0, 5.3],
    ],
    0.28,
    0.3,
    "#c4bdab",
  );
  cross.box(0, 5.55, 0, 0.09, 1.25, 0.09, DARK);
  cross.box(0, 6.3, 0, 0.7, 0.09, 0.09, DARK);
}

function chapel(data: WorldData, at: At, nav: Navigation) {
  const site = new Site(data, at, "go-v854");
  const w = site.wall([-1733, -3007.5]),
    c = w.length / 2;
  const front = onWall(w, c);
  front.box(0, 0.1, 0.12, 2.5, 3.25, 0.13, WHITE);
  front.bar([0, 3.35, 0.06], [0, 3.35, 0.2], 1.25, 1.25, WHITE, 20);
  front.box(0, 0.1, 0.22, 1.9, 3.1, 0.06, DARK);
  front.bar([0, 3.2, 0.2], [0, 3.2, 0.27], 0.95, 0.95, DARK, 20);
  front.box(0, 0.1, 0.28, 0.05, 3.8, 0.04, WHITE);
  for (const t of [0.4, w.length - 0.4])
    w.slab([t - 0.22, t + 0.22, 0, 5.3], 0.18, WHITE);
  w.slab([0, w.length, 5.05, 5.4], 0.3, WHITE);
  for (const t of [0.45, w.length - 0.45]) {
    const column = onWall(w, t, 0.5);
    column.box(0, 0, 0, 0.7, 0.25, 0.7, WHITE);
    column.bar([0, 0.25, 0], [0, 4.75, 0], 0.23, 0.19, CREAM, 10);
    column.box(0, 4.75, 0, 0.65, 0.3, 0.65, WHITE);
    nav.addObstacle(w.point(t, 0.5), 0.35);
  }
  front.slab(
    [
      [-w.length / 2 - 0.2, 5.4],
      [w.length / 2 + 0.2, 5.4],
      [0, 6.5],
    ],
    0.05,
    0.55,
    WHITE,
  );

  const drum = new Site(data, at, "go-v185"),
    p: Point = [-1724.605, -3007.205];
  const m = new Prop(drum.layers(), p, 0.06);
  for (const y of [6.8, 10.5])
    m.bar([0, y, 0], [0, y + 0.25, 0], 3.7, 3.7, WHITE, 20);
  for (let side = 0; side < 4; side++) {
    const face = new Prop(drum.layers(), p, (side * Math.PI) / 2 + 0.06);
    face.box(0, 8.15, 3.48, 1.1, 1.2, 0.1, DARK);
    face.bar([0, 9.35, 3.45], [0, 9.35, 3.56], 0.55, 0.55, DARK, 16);
  }
  const dome = new Prop(drum.layers(), p, 0.06);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 16,
      b = ((i + 1) * Math.PI) / 16;
    dome.bar(
      [0, 10.75 + 3.1 * Math.sin(a), 0],
      [0, 10.75 + 3.1 * Math.sin(b), 0],
      3.65 * Math.cos(a),
      3.65 * Math.cos(b),
      "#6c7779",
      20,
    );
  }
  dome.box(0, 13.8, 0, 0.09, 1.4, 0.09, DARK);
  dome.box(0, 14.7, 0, 0.7, 0.09, 0.09, DARK);
}

export function addGottolengoCemetery(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  const court = data.features.find((f) => f.id === "go-yards598")!.polygons![0];
  for (const f of data.features) {
    if (f.tags.cemetery !== "gottolengo") continue;
    const site = new Site(data, at, f.id),
      height = Number(f.tags.height);
    for (const w of site.walls()) {
      w.slab([0, w.length, 0, 0.4], 0.05, "#c4c0b5");
      if (!BARE.has(f.id) && pointInPolygon(w.point(w.length / 2, 0.6), court))
        niches(w, height);
    }
  }
  for (const f of data.features)
    if (f.id.startsWith("go-cemetery-bed-"))
      for (const polygon of f.polygons ?? [])
        buryIn(polygon, "#cbc5b7", (p) => at(p), nav, -1.51);
  entrance(at, nav, signs);
  chapel(data, at, nav);
  const approach = at([-1785, -3011], (p) => elevation(p) + 0.025);
  approach.plain.ribbon(
    [
      [-1785, -3011.4],
      [-1759, -3010.5],
      [-1733, -3008],
    ],
    2.7,
    "#d8d1c1",
  );
  for (const p of [
    [-1789, -3024],
    [-1790, -2999],
    [-1748, -3034],
    [-1749, -2985],
  ] as Point[]) {
    if (!nav.isFree(p, 0.7)) continue;
    const m = new Prop(at(p, elevation(p)), p, 0, "detail");
    m.bar([0, 0, 0], [0, 1.5, 0], 0.14, 0.1, "#7b6148", 6);
    m.bar([0, 1, 0], [0, 5.5, 0], 0.85, 0.55, "#385d3d", 8);
    m.bar([0, 4, 0], [0, 7, 0], 0.65, 0.03, "#456b42", 8);
    nav.addObstacle(p, 0.6);
  }
}
