import type { Wall } from "./buildings";
import type { Feature } from "./types";
import type { Point } from "./geo";
import { goldenArches } from "./asola-services";
import { Prop } from "./monuments";
import { onWall, Site } from "./site";
import { trimmed } from "./street";
import type { Works } from "./town-code";

const GREEN = "#23402f",
  SLAT = "#a4553a",
  WOOD = "#8f5236",
  WHITE = "#f3f2ee",
  GLASS = "#3d4c53";
const building = (id: string, height: string, ring: Point[]): Feature => ({
  id,
  kind: "building",
  tags: { building: "house", height },
  polygons: [[[...ring, ring[0]]]],
});
const parking = (id: string, ring: Point[]): Feature => ({
  id,
  kind: "surface",
  tags: { surface: "parking" },
  polygons: [[[...ring, ring[0]]]],
});
/** Built after the regional survey; outlines from OpenStreetMap. */
export const RETAIL_PARK: Feature[] = [
  building("gh-mcdonalds", "5.4", [
    [-1969.3, -15354.8],
    [-1972.5, -15384.3],
    [-1959.4, -15385.7],
    [-1956.2, -15356.3],
  ]),
  building("gh-retail", "8", [
    [-1932, -15537],
    [-1784.6, -15489.5],
    [-1801.9, -15436.3],
    [-1818.4, -15385.5],
    [-1861.9, -15364.3],
    [-1863.8, -15364.9],
    [-1849.1, -15410.3],
    [-1836.9, -15447.6],
    [-1923.9, -15475.7],
    [-1925.3, -15471.4],
    [-1945.2, -15410.3],
    [-1965, -15416.7],
    [-1966.9, -15429.3],
    [-1950.6, -15479.6],
    [-1949.2, -15483.9],
  ]),
  parking("gh-mcdonalds-lot", [
    [-1977, -15389],
    [-1968, -15394],
    [-1935, -15390],
    [-1874, -15371],
    [-1878, -15352],
    [-1888, -15330],
    [-1916, -15318],
    [-1950, -15318],
    [-1958, -15329],
    [-1972, -15337],
    [-1978, -15350],
    [-1980, -15372],
  ]),
  parking("gh-retail-lot", [
    [-1938, -15401],
    [-1872, -15381],
    [-1859, -15383],
    [-1850, -15411],
    [-1838, -15447],
    [-1923, -15474.5],
    [-1942, -15412],
  ]),
];

/** Upper band leaning back from the wall. */
function fascia(w: Wall, [t0, t1]: [number, number], color: string, y1 = 5.7) {
  const b = w.layers.plain,
    y0 = 3.1,
    lo = 0.75,
    hi = 0.3;
  b.quad(
    w.at(t1, lo, y0),
    w.at(t0, lo, y0),
    w.at(t0, hi, y1),
    w.at(t1, hi, y1),
    color,
  );
  b.quad(
    w.at(t0, lo, y0),
    w.at(t1, lo, y0),
    w.at(t1, 0, y0),
    w.at(t0, 0, y0),
    color,
  );
  b.quad(
    w.at(t1, hi, y1),
    w.at(t0, hi, y1),
    w.at(t0, -0.3, y1),
    w.at(t1, -0.3, y1),
    color,
  );
  b.quad(
    w.at(t0, 0, y0),
    w.at(t0, lo, y0),
    w.at(t0, hi, y1),
    w.at(t0, -0.3, y1),
    color,
  );
  b.quad(
    w.at(t1, lo, y0),
    w.at(t1, 0, y0),
    w.at(t1, -0.3, y1),
    w.at(t1, hi, y1),
    color,
  );
}
function slats(w: Wall, t: [number, number]) {
  fascia(w, t, "#4d2c22", 5.8);
  for (let y = 3.15; y < 5.7; y += 0.3) {
    const out = 0.88 - ((y - 3.1) / 2.6) * 0.45;
    w.slab([...t, y, y + 0.17], out, SLAT, "detail", out - 0.14);
  }
}
function glazing(w: Wall, [t0, t1]: [number, number], y = 0.3) {
  w.slab([t0, t1, y, 3], 0.08, "#2c2f31");
  const n = Math.max(1, Math.round((t1 - t0) / 1.6)),
    step = (t1 - t0) / n;
  for (let i = 0; i < n; i++)
    w.panel(
      "detail",
      [t0 + i * step + 0.06, t0 + (i + 1) * step - 0.06, y + 0.1, 2.9],
      0.1,
      GLASS,
    );
}

function restaurant({ data, at, signs }: Works) {
  const site = new Site(data, at, "gh-mcdonalds"),
    east = site.wall([-1957.8, -15371]),
    south = site.wall([-1962.8, -15355.5]),
    west = site.wall([-1970.9, -15369.5]),
    north = site.wall([-1966, -15385]);
  // Measured from the left of each side, as in the photographs.
  const from = (w: Wall, a: number, b: number): [number, number] => [
    w.length - b,
    w.length - a,
  ];
  const letter = (
    w: Wall,
    text: string,
    u: number,
    bg: string,
    height = 0.75,
  ) =>
    signs.add(
      text,
      w,
      w.length - u,
      4.05,
      6,
      site.floor,
      bg,
      0.82,
      height,
      WHITE,
    );
  const arches = (w: Wall, u: number, size: number, y = 4) =>
    goldenArches(onWall(w, w.length - u, 0.78), y, 0, size);

  const E = east.length;
  east.slab([...from(east, 0, 1.2), 0, 5.6], 0.6, "#dcdad3");
  fascia(east, from(east, 1.2, 12.2), GREEN);
  fascia(east, from(east, 1.4, 4.4), WHITE, 5.75);
  east.slab([...from(east, 1.9, 3.9), 3.7, 5.3], 0.79, GREEN);
  arches(east, 2.9, 1.1, 3.9);
  letter(east, "McCafé", 8.2, GREEN);
  glazing(east, from(east, 1.4, 12.2));
  slats(east, from(east, 12.2, 20.6));
  letter(east, "McDonald's", 16.4, "#4d2c22", 0.85);
  east.slab([...from(east, 12.2, 20.6), 0, 3.1], 0.12, WOOD);
  for (let y = 0.4; y < 3; y += 0.35)
    east.slab([E - 20.4, E - 12.4, y, y + 0.08], 0.16, "#6d3d2a");
  glazing(east, from(east, 13.4, 16.4), 0.05);
  fascia(east, from(east, 20.6, E), GREEN);
  east.slab([...from(east, 20.6, E), 0, 3.1], 0.1, "#d4d3ce");
  for (const u of [22.3, 25.3, 28]) {
    east.slab([E - u - 0.55, E - u + 0.55, 0, 2.2], 0.14, WHITE);
    east.slab([E - u - 0.45, E - u - 0.35, 0.95, 1.15], 0.2, "#55585a");
  }
  east.slab([E - 24.3, E - 23.4, 2.3, 2.9], 0.45, "#e6e6e2");

  const S = south.length;
  slats(south, [0, S]);
  glazing(south, [0.4, S - 0.4], 0.05);
  arches(south, 3, 1.1);
  letter(south, "McDonald's", 7.6, "#4d2c22", 0.85);

  const W = west.length;
  west.slab([0, W, 0, 3.1], 0.08, WOOD);
  west.slab([0, W, 0, 0.7], 0.12, WHITE);
  fascia(west, from(west, 0, 3), GREEN);
  slats(west, from(west, 5.6, 16));
  fascia(west, from(west, 18.8, 28), GREEN);
  slats(west, from(west, 28, W));
  letter(west, "McDonald's", 10.8, "#4d2c22", 0.85);
  letter(west, "McCafé", 23.6, GREEN);
  for (const u of [4.3, 17.4]) {
    fascia(west, from(west, u - 1.35, u + 1.4), WHITE, 6);
    signs.add(
      "DRIVE",
      west,
      W - u + 0.1,
      3.35,
      2,
      site.floor,
      WHITE,
      0.82,
      0.5,
      GREEN,
    );
    west.slab([W - u - 0.7, W - u + 0.7, 4, 5.5], 0.79, GREEN);
    arches(west, u, 0.95, 4.15);
  }
  for (const [a, b] of [
    [1, 4.4],
    [14.6, 19.4],
    [20.2, 27],
  ])
    west.panel("detail", [W - b, W - a, 1.2, 2.6], 0.13, GLASS);
  // The two windows where cars are served.
  for (const u of [8, 12]) {
    west.slab([W - u - 1.1, W - u + 1.1, 1, 2.75], 0.3, "#e8b72e");
    west.panel(
      "detail",
      [W - u - 0.8, W - u + 0.8, 1.25, 2.5],
      0.32,
      "#a9c3cb",
    );
  }

  const N = north.length;
  fascia(north, [0, N], "#33403b");
  north.slab([0, N, 0, 3.1], 0.08, "#7d6f66");
  letter(north, "McDonald's", N / 2, "#33403b", 0.85);
  for (const u of [4, 9])
    north.slab([N - u - 0.5, N - u + 0.5, 0, 2.2], 0.12, "#55504c");

  const roof = onWall(south, S / 2);
  for (const [x, z, w, d] of [
    [-3, -16, 2.6, 2],
    [2.5, -19, 2, 3],
    [0, -24, 3.4, 1.8],
  ])
    roof.box(x, 5.4, z, w, 1, d, "#c9cbc8");
  for (const x of [-3, 2])
    for (let j = 0; j < 4; j++)
      roof.box(x, 5.5, -3 - j * 1.9, 4, 0.1, 1.6, "#2c3f5e");
}

function outside({ at, nav, signs, paving }: Works) {
  const prop = (p: Point, heading = 0.11) =>
    new Prop(at(p), p, heading, "detail");
  // Totem: two brown fins under three boxes.
  const pole = prop([-1966.5, -15341.5]);
  for (const x of [-0.45, 0.45]) pole.box(x, 0, 0, 0.55, 10.5, 0.7, WOOD);
  pole.box(0, 0, 0, 0.35, 10.5, 0.4, "#4d2c22");
  pole.box(0, 10.4, 0, 2.9, 2.9, 0.9, GREEN);
  pole.box(0, 8.6, 0, 2.7, 1.6, 0.9, WOOD);
  pole.box(0, 7.5, 0, 2.7, 0.95, 0.9, GREEN);
  goldenArches(pole, 10.8, 0.5, 1.9);
  goldenArches(pole, 10.8, -0.5, 1.9);
  nav.addObstacle([-1966.5, -15341.5], 0.8);

  // Terrace: green awning on posts, tables, low fence.
  const c: Point = [-1959.5, -15348.5],
    m = prop(c);
  m.box(0, -0.12, 0, 16.5, 0.17, 13.5, "#cbb79c");
  m.box(3.6, 2.9, 0.4, 5.6, 0.14, 7.4, GREEN, 0.05);
  for (const x of [1.1, 6.1])
    for (const z of [-3, 3.8]) {
      m.box(x, 0, z, 0.16, 2.9, 0.16, WOOD);
      nav.addObstacle(m.spot(x, z), 0.2);
    }
  for (const [x, z] of [
    [2.4, -1.6],
    [5, -1.6],
    [2.4, 1.6],
    [5, 1.6],
    [-1.6, -2],
    [-1.6, 2.4],
  ]) {
    m.box(x, 0.7, z, 1.3, 0.07, 0.8, "#b98256");
    m.box(x, 0, z, 0.12, 0.7, 0.12, "#33302d");
    for (const k of [-0.75, 0.75]) m.box(x, 0.4, z + k, 1.3, 0.06, 0.35, WOOD);
    nav.addObstacle(m.spot(x, z), 0.8);
  }
  for (const [a, b] of [
    [
      [8, -3.5],
      [8, 6.5],
    ],
    [
      [8, 6.5],
      [-3, 6.5],
    ],
  ] as [Point, Point][]) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.round(L / 1.8);
    for (let i = 0; i <= n; i++)
      m.box(
        a[0] + ((b[0] - a[0]) * i) / n,
        0,
        a[1] + ((b[1] - a[1]) * i) / n,
        0.12,
        1.05,
        0.12,
        WOOD,
      );
    for (const y of [0.45, 0.9])
      m.bar([a[0], y, a[1]], [b[0], y, b[1]], 0.035, 0.035, WOOD, 4);
    nav.addWall(m.spot(...a), m.spot(...b));
  }
  // Play house with its tube slide.
  const play: Point = [-1967, -15350],
    house = prop(play);
  house.box(0, 0, 0, 4, 2.9, 4.4, WHITE);
  house.box(0, 2.9, 0, 4.3, 0.5, 4.7, "#4b5052", 0.5);
  for (const k of [-1, 1]) {
    house.box(k * 2.02, 0.2, 0.9, 0.06, 2.4, 2, "#c8322c");
    house.bar([k * 2, 1.5, 0.9], [k * 2.1, 1.5, 0.9], 0.6, 0.6, "#a9c3cb", 12);
  }
  house.box(0.9, 0.2, 2.22, 1.8, 2.4, 0.06, "#c8322c");
  house.bar([0.9, 1.5, 2.2], [0.9, 1.5, 2.3], 0.6, 0.6, "#a9c3cb", 12);
  house.bar([-1.1, 2.1, 2.1], [-1.1, 1.7, 3.3], 0.5, 0.5, "#26282a", 10);
  house.bar([-1.1, 1.7, 3.3], [-1.1, 0.5, 4.2], 0.5, 0.5, "#26282a", 10);
  const box = [
    [-2.1, -2.3],
    [2.1, -2.3],
    [2.1, 4.4],
    [-2.1, 4.4],
  ].map(([x, z]) => house.spot(x, z));
  box.forEach((p, i) => nav.addWall(p, box[(i + 1) % 4]));

  // Height limit over the lane.
  const gate = prop([-1954.6, -15377], Math.PI / 2 + 0.11);
  gate.box(0, 0, 0, 0.6, 3.6, 0.5, WOOD);
  gate.box(1.7, 2.8, 0, 3.4, 0.4, 0.12, "#26282a");
  for (let x = 0.6; x < 3.3; x += 0.6)
    gate.box(x, 2.82, 0, 0.25, 0.36, 0.16, WHITE);
  nav.addObstacle([-1954.6, -15377], 0.4);

  // White roof at the end of the car park.
  for (const [p, heading, w, d] of [
    [[-1945.9, -15391.3], 0.31, 10.4, 4.6],
    [[-1943.4, -15383.6], 0.31, 3, 12.5],
  ] as [Point, number, number, number][]) {
    const r = prop(p, heading);
    r.box(0, 3.3, 0, w, 0.35, d, WHITE);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const [px, pz] = [x * (w / 2 - 0.4), z * (d / 2 - 0.4)];
        r.bar([px, 0, pz], [px, 3.3, pz], 0.08, 0.08, "#a9adae", 6);
        nav.addObstacle(r.spot(px, pz), 0.15);
      }
  }

  // Tall lamps, some green above an orange foot.
  for (const [x, z, plain] of [
    [-1951.5, -15366],
    [-1951, -15337],
    [-1926, -15356],
    [-1905, -15349],
    [-1921, -15390],
    [-1980.5, -15380, 1],
    [-1977.5, -15347, 1],
  ]) {
    const l = prop([x, z]);
    if (plain) l.bar([0, 0, 0], [0, 9, 0], 0.1, 0.06, "#a9adae", 6);
    else {
      l.bar([0, 0, 0], [0, 2, 0], 0.13, 0.13, "#e0662c", 6);
      l.bar([0, 2, 0], [0, 9, 0], 0.12, 0.08, "#62b32e", 6);
    }
    l.box(0, 8.9, 0.5, 0.3, 0.12, 1.2, "#6d7274");
    nav.addObstacle([x, z], 0.2);
  }

  // Tall hedge along Strada Costa.
  const hedge: Point[] = [
    [-1975, -15396],
    [-1981.5, -15388],
    [-1984, -15374],
    [-1982.5, -15358],
    [-1978, -15341],
    [-1969, -15329],
    [-1957, -15318],
    [-1942, -15312.5],
    [-1922, -15312],
  ];
  hedge.slice(1).forEach((p, i) => trimmed(at, nav, hedge[i], p, 1.35));

  // Bays at both sides of the lanes.
  for (const [a, b] of [
    [
      [-1939.8, -15379.3],
      [-1877, -15360.8],
    ],
    [
      [-1944.6, -15364.4],
      [-1882.2, -15344.7],
    ],
    [
      [-1950.1, -15347.1],
      [-1893.7, -15328.9],
    ],
    [
      [-1930.1, -15408.9],
      [-1867.9, -15389.9],
    ],
    [
      [-1925, -15424.2],
      [-1863, -15405.6],
    ],
    [
      [-1919.3, -15441.1],
      [-1857.8, -15422.4],
    ],
  ] as [Point, Point][]) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      d: Point = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (let s = 6; s < L - 5; s += 2.5)
      for (const k of [-1, 1]) {
        const spot = (out: number): Point => [
          a[0] + d[0] * s - d[1] * out * k,
          a[1] + d[1] * s + d[0] * out * k,
        ];
        paving.marks.ribbon([spot(3), spot(7.4)], 0.12, "#f1efe8", false);
      }
  }
}

/** The shops beside it: dark outside; their fronts on the car park are a guess. */
function shops({ data, at, signs }: Works) {
  const site = new Site(data, at, "gh-retail");
  for (const w of site.walls()) {
    w.slab([-0.1, w.length + 0.1, 7.9, 8.15], 0.12, "#2b2f32");
    w.slab([0, w.length, 0, 0.4], 0.05, "#a3a5a3");
  }
  // The wall on the provincial road, with the signs seen from there.
  const road = site.wall([-1840.2, -15374.9]);
  for (const [text, u, y, width, height, bg, color] of [
    ["italmark", 6.5, 4.6, 10.5, 2, "#43484c", "#e2382f"],
    ["BRICO OK", 17.5, 5.9, 8, 1.3, "#f3f2ee", "#d3322c"],
    ["HAPPY CASA", 28.5, 5.9, 6.5, 1.3, "#5fae45", "#ffffff"],
    ["CVG", 37, 5.9, 4.2, 1.3, "#e87a2c", "#ffffff"],
    ["SCARPE&SCARPE", 43.4, 4.7, 5.8, 0.75, "#f3f2ee", "#2d3a66"],
    ["KiK", 20.3, 4.1, 1.7, 1.2, "#d8232a", "#ffffff"],
    ["Sirene Blu", 25.2, 4.1, 4.2, 1.1, "#2b62b4", "#ffffff"],
    ["TAKKO", 31, 4.1, 3.7, 1.1, "#d9b98a", "#5a4632"],
    ["ARIS", 36.3, 4.1, 3.4, 1.1, "#f3f2ee", "#d8232a"],
  ] as [string, number, number, number, number, string, string][])
    signs.add(
      text,
      road,
      road.length - u,
      y,
      width,
      site.floor,
      bg,
      0.12,
      height,
      color,
    );
  for (const u of [9, 21, 28, 36.5]) {
    const t = road.length - u;
    road.slab([t - 1, t + 1, 0, 2.3], 0.1, "#c9cccb");
  }
  for (const p of [
    [-1935.2, -15440.8],
    [-1880.4, -15461.6],
    [-1843, -15429],
    [-1856.5, -15387.6],
  ] as Point[]) {
    const w = site.wall(p);
    w.slab([0, w.length, 0, 7.9], 0.05, "#dcdcd6");
    w.slab([0, w.length, 4.2, 5.2], 1.2, "#d9652b", "plain");
    for (let t = 1.5; t + 5 < w.length; t += 7.5) glazing(w, [t, t + 5], 0.1);
  }
}

export function addGhediMcdonalds(works: Works) {
  restaurant(works);
  outside(works);
  shops(works);
}
