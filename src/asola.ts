import { Wall, type Style } from "./buildings";
import type { Point } from "./geo";
import { front, gable } from "./landmarks";
import type { V3 } from "./mesh";
import { BRONZE, Prop } from "./monuments";
import { retouchRailway } from "./railway";
import { addAsolaServices, retouchServices } from "./asola-services";
import { addAsolaCemetery, retouchCemetery } from "./asola-cemetery";
import { addAsolaSites, FORECOURT_PAVING } from "./asola-sites";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { outward, type At } from "./street";
import { ASOLA_ITALMARK, asolaItalmark } from "./supermarkets";
import { elevation } from "./terrain";
import { arches } from "./town";
import type { WorldData } from "./types";

/** Buildings whose walls are drawn by hand. */
export const HANDMADE: Record<string, Style> = Object.fromEntries(
  Object.values(ASOLA_ITALMARK).map((id, i): [string, Style] => [
    id,
    {
      wall: "#f1efea",
      brick: false,
      windows: "none",
      flat: true,
      roof: i ? "#a5a197" : "#98a39f",
    },
  ]),
);
/** Named by the municipality or OpenStreetMap; put on the map by hand. */
export const PLACES: [name: string, x: number, z: number, type: string][] = [
  ["Piazza XX Settembre", 9362, 3814, "monument"],
  ["Cattedrale di Sant'Andrea", 9362, 3791, "place_of_worship"],
  ["Fontana di Ercole", 9361, 3832, "monument"],
  ["Monte dei Pegni e Museo Bellini", 9321, 3758, "monument"],
  ["Monumento a Garibaldi", 9483, 3612, "monument"],
  ["Ospedale di Asola", 9230, 3607, "service"],
  ["Stazione di Asola", 8544, 3871, "monument"],
  ["Cimitero Monumentale di Asola", 10010.5, 4448, "monument"],
  ["Centro Funerario Giani", 7996, 3392, "service"],
  ["Autostazione di Asola", 9112, 3541, "monument"],
  ["Centro Sportivo Schiantarelli", 10022, 4130, "monument"],
  ["Istituto Falcone", 10002, 3245, "service"],
  ["Ex Scuola Media di Asola", 9623, 3767, "monument"],
  ["Palazzina Liberty di Via Libertà", 9595, 3813, "monument"],
  ["Caserma dei Carabinieri di Asola", 9478, 3597, "service"],
  ["Acquedotto di Asola", 9379, 3421, "monument"],
  ["Torre dell'Acquedotto di Asola", 8376, 3657, "monument"],
  ["Torre dell'Acquedotto di Castelnuovo", 12927, 692, "monument"],
  ["Italmark", 9415.7, 3480, "supermarket"],
  ["Parcheggio Piazza Mangeri", 9180, 3725, "monument"],
];
/** Told apart from those of the other towns, or known by a better name. */
const NAMES: Record<string, string> = {
  "Poste Italiane": "Poste Italiane di Asola",
  Eni: "Eni di Asola",
  "San Carlo": "Cinema San Carlo",
  "San Pietro": "San Pietro, Asola",
  Chiesa: "Chiesa di San Pietro",
};
/** Kinds of OpenStreetMap that have a front here under another name. */
const TYPES: Record<string, string> = {
  post_office: "post",
  cafe: "bar",
  pub: "bar",
  ice_cream: "bar",
};
/** Listed by hand under another name. */
const REPEATED = new Set([
  "Chiesa di Sant'Andrea",
  "Museo civico Goffredo Bellini",
]);

/** Corrections to the survey of Asola. */
const SHADED = /^as-(green980|yards(732|1182|3018|3889))$/;
export function retouchAsola(asola: WorldData) {
  retouchRailway(asola);
  retouchServices(asola);
  retouchCemetery(asola);
  asola.features.push(FORECOURT_PAVING);
  // Yards round the Italmark that the aerial photograph shows in full shade.
  for (const f of asola.features)
    if (SHADED.test(f.id)) f.tags.color = "#8d8d8a";
  // The mapped parking aisles cross the surveyed bays: run between the rows.
  for (const [id, middle, keep] of [
    [
      "as-way/74574023",
      [
        [9149, 3717.5],
        [9205, 3717.5],
      ],
      1,
    ],
    [
      "as-way/1549004833",
      [
        [9205, 3732.5],
        [9149, 3732.5],
      ],
      2,
    ],
  ] as [string, Point[], number][]) {
    const f = asola.features.find((f) => f.id === id);
    if (!f?.lines?.[0]) continue;
    const line = f.lines[0];
    f.lines = [[line[0], ...middle, ...line.slice(-keep)]];
    f.widths = [f.lines[0].slice(1).map(() => 0)];
  }
  asola.places = asola.places
    .filter((p) => !REPEATED.has(p.name))
    .map((p) => ({
      ...p,
      name: NAMES[p.name] ?? p.name,
      type: TYPES[p.type] ?? p.type,
    }));
}

const TERRA = "#dc8a60",
  TERRA_DARK = "#c4714c",
  STUCCO = "#e6d8bf",
  SUN = "#f5e2a4",
  STONE = "#e2dccb",
  WHITE = "#f4f0e4",
  HALL = "#f3dfa3",
  SKY = "#c3dbe0",
  BRICK = "#b98f72",
  DARK = "#2b2826",
  IRON = "#3c4042";

const facingWall = (w: Wall, t: number, out = 0) =>
  new Prop(w.layers, w.point(t, out), outward(w));
/** Flat disc on a wall. */
const disc = (m: Prop, y: number, z: number, r: number, color: string) =>
  m.bar([0, y, z - 0.25], [0, y, z], r, r, color, 24);
function cross(m: Prop, y: number, high = 1.3) {
  m.bar([0, y, 0], [0, y + high, 0], 0.06, 0.04, IRON, 5);
  m.box(0, y + high * 0.62, 0, high * 0.55, 0.08, 0.08, IRON);
}

/** Dial with its hands; ticks for the hours. */
function dial(
  m: Prop,
  y: number,
  r: number,
  [rim, face, ink]: [string, string, string],
  hands: [number, number],
) {
  disc(m, y, 0.3, r, rim);
  disc(m, y, 0.34, r * 0.8, face);
  const ray = (turn: number, from: number, to: number, w: number) => {
    const [s, c] = [Math.sin(turn * 2 * Math.PI), Math.cos(turn * 2 * Math.PI)];
    m.bar(
      [s * from, y + c * from, 0.38],
      [s * to, y + c * to, 0.38],
      w,
      w,
      ink,
      4,
    );
  };
  for (let h = 0; h < 12; h++) ray(h / 12, r * 0.62, r * 0.77, r * 0.03);
  ray(hands[0], 0, r * 0.42, r * 0.05);
  ray(hands[1], 0, r * 0.68, r * 0.035);
}

/** Corner pilasters and cornice in terracotta over pale plaster. */
function order(w: Wall, from: number, top: number, ends: number[], out = 0.3) {
  for (const t of ends)
    w.slab([t - 0.65, t + 0.65, from, top], out, TERRA, "plain");
  w.slab([-0.1, w.length + 0.1, top - 0.9, top - 0.5], out, TERRA, "plain");
  w.slab([-0.2, w.length + 0.2, top - 0.45, top], out + 0.3, TERRA_DARK);
}
function lancet(w: Wall, t: number, y: number, h: number, wide = 1.3) {
  const m = facingWall(w, t);
  for (const [r, z, color] of [
    [wide / 2 + 0.25, 0.14, STONE],
    [wide / 2, 0.18, "#a99f8d"],
  ] as const) {
    m.box(0, y, z - 0.07, r * 2, h, 0.14, color);
    m.bar([0, y + h, 0], [0, y + h, z], r, r, color, 14);
  }
  for (let k = 1; k < 4; k++)
    m.box(0, y + (h * k) / 4, 0.2, wide, 0.08, 0.05, TERRA_DARK);
}
function oculus(w: Wall, t: number, y: number, r: number) {
  const m = facingWall(w, t);
  disc(m, y, 0.2, r * 1.3, "#c8a67c");
  disc(m, y, 0.26, r, "#4c5654");
}

/** Sant'Andrea, side towards the square; masses and heights are surveyed. */
function cathedral(at: At) {
  const layers = at([9362, 3780]);
  const wall = (a: Point, b: Point) => new Wall(a, b, layers);

  const left = wall([9354.2, 3782.7], [9345.1, 3783.6]);
  order(left, 0, 17.4, [left.length - 0.65]);
  lancet(left, left.length / 2, 5, 5.4);
  const right = wall([9371.1, 3780.9], [9364, 3781.6]);
  order(right, 0, 17.8, [0.65]);
  lancet(right, right.length / 2, 5, 5.2, 1.1);
  for (const [a, b] of [
    [
      [9353, 3774.8],
      [9344, 3775.9],
    ],
    [
      [9370, 3773.3],
      [9362.8, 3774.2],
    ],
  ] as [Point, Point][]) {
    const nave = wall(a, b);
    order(nave, 18, 22.9, [0.65, nave.length - 0.65], 0.2);
    lancet(nave, nave.length / 2, 19.2, 1.7, 0.7);
  }

  // Yellow bay with the two dials, under a scrolled gable with a bell.
  const bay = wall([9364, 3781.6], [9354.2, 3782.7]);
  const L = bay.length;
  bay.slab([0, L, 0, 25.2], 0.12, SUN, "plaster", -0.5);
  for (const t of [0.75, L - 0.75]) {
    bay.slab([t - 0.75, t + 0.75, 0, 25.2], 0.4, TERRA, "plain", -0.5);
    bay.slab([t - 0.95, t + 0.95, 24.7, 25.3], 0.7, TERRA_DARK, "detail", -0.5);
  }
  for (const [y, h] of [
    [15.2, 0.35],
    [17.3, 0.6],
    [22.9, 0.35],
  ])
    bay.slab([-0.15, L + 0.15, y, y + h], 0.62, TERRA_DARK);
  lancet(bay, L / 2, 5, 5.6);
  gable(bay, layers, [0.9, L - 0.9, 25.2, 3.4], 0.12, SUN, true, TERRA);
  const m = facingWall(bay, L / 2);
  dial(m, 20.3, 2.35, ["#e9e4d8", "#de8d57", "#f6ecd0"], [0.69, 0.19]);
  dial(m, 25.4, 1.6, [TERRA, "#f6edd0", DARK], [0.95, 0.42]);
  for (const k of [-1, 1])
    for (const [x, y] of [
      [L / 2 - 1.2, 25.8],
      [1.75, 28],
    ])
      for (const [r, z, color] of [
        [0.72, 0.5, TERRA],
        [0.42, 0.56, "#efd9b4"],
        [0.2, 0.62, TERRA],
      ] as const)
        m.bar([k * x, y, -0.4], [k * x, y, z], r, r, color, 14);
  m.box(0, 28, 0, 1.9, 1.3, 0.9, SUN);
  m.box(0, 29.3, 0, 2.4, 0.3, 1.2, TERRA_DARK);
  for (const x of [-0.6, 0.6])
    m.bar([x, 29.6, 0], [0, 31.7, 0], 0.05, 0.05, IRON, 5);
  m.bar([0, 30, 0], [0, 31.2, 0], 0.55, 0.22, "#6f6a4e", 10);
  cross(m, 31.6);

  // Transept, with its rose and the tall Gothic window.
  const arm = wall([9384.3, 3782.2], [9371.5, 3784.3]);
  const W = arm.length;
  order(arm, 0, 22.9, [0.8, W - 0.8]);
  gable(arm, layers, [0, W, 22.9, 2.8], 0.15, STUCCO, false, TERRA);
  oculus(arm, W / 2, 18.3, 1.55);
  const g = facingWall(arm, W / 2);
  for (const [r, z, color] of [
    [1.15, 0.2, "#b8976f"],
    [0.75, 0.26, "#4a4f4b"],
  ] as const)
    g.slab(
      [
        [-r, 4.4 - r / 4],
        [r, 4.4 - r / 4],
        [r, 12],
        [r * 0.6, 12.9 + r * 0.5],
        [0, 13.4 + r],
        [-r * 0.6, 12.9 + r * 0.5],
        [-r, 12],
      ],
      0,
      z,
      color,
    );
  g.box(0, 4.3, 0.28, 0.12, 9.2, 0.06, "#c9b48f");
  g.box(0, 8.4, 0.28, 1.5, 0.5, 0.06, "#c9b48f");

  // West front, seen from the street of the Monte dei Pegni.
  const nave = wall([9344, 3775.9], [9341.9, 3760.9]);
  order(nave, 0, 22.9, [0.65, nave.length - 0.65]);
  oculus(nave, nave.length / 2, 15.5, 1.7);
  const middle = nave.length / 2,
    porch = facingWall(nave, middle);
  for (const [r, z, color] of [
    [1.75, 0.16, STONE],
    [1.45, 0.2, "#d8c39f"],
  ] as const)
    porch.slab(
      [
        [-r, 0],
        [r, 0],
        [r, 4.6],
        [r * 0.6, 5.5 + r * 0.4],
        [0, 6 + r * 0.6],
        [-r * 0.6, 5.5 + r * 0.4],
        [-r, 4.6],
      ],
      0,
      z,
      color,
    );
  nave.slab([middle - 1.2, middle + 1.2, 0, 4.2], 0.26, STONE);
  nave.opening("woodDoor", middle, 0.3, 1.9, 3.6, 0, 0.3);
  for (let i = 0; i < 3; i++)
    porch.box(
      0,
      -0.4,
      0.3 + i * 0.15,
      3.6 + i * 0.6,
      0.7 - i * 0.1,
      0.8 + i * 0.3,
      "#cfc9bb",
    );
  for (const [a, b, h] of [
    [[9345.1, 3783.6], [9344, 3775.9], 17.4],
    [[9341.9, 3760.9], [9340.8, 3753.4], 16.5],
  ] as [Point, Point, number][]) {
    const aisle = wall(a, b);
    order(aisle, 0, h, [0.65, aisle.length - 0.65]);
    oculus(aisle, aisle.length / 2, 10, 1);
  }

  // North side, over the lane.
  for (const [a, b, from, top] of [
    [[9340.8, 3753.4], [9366.7, 3750.5], 0, 16.7],
    [[9341.9, 3760.9], [9367.7, 3757.8], 16.7, 22.9],
    [[9367.7, 3757.8], [9366.3, 3747.3], 0, 22.9],
    [[9366.3, 3747.3], [9378.6, 3745.4], 0, 22.9],
  ] as [Point, Point, number, number][]) {
    const side = wall(a, b),
      n = Math.max(1, Math.round((side.length - 1.3) / 8));
    const at = (i: number) => 0.65 + ((side.length - 1.3) * i) / n;
    order(
      side,
      from,
      top,
      Array.from({ length: n + 1 }, (_, i) => at(i)),
      0.2,
    );
    if (n < 2) continue;
    for (let i = 0; i < n; i++)
      if (from) lancet(side, at(i + 0.5), 19, 1.7, 0.7);
      else oculus(side, at(i + 0.5), 10, 0.9);
  }
}

/** Square brick tower; one arch a side, open gallery and a tall spire. */
function belfry(at: At) {
  const middle: Point = [9383, 3750.4],
    heading = 0.13,
    half = 3.1;
  const layers = at(middle);
  const m = new Prop(layers, middle, heading);
  m.box(0, -1, 0, half * 2, 44, half * 2, BRICK, 0, "brick");
  for (const y of [33.4, 42.6])
    m.box(0, y, 0, half * 2 + 0.7, 0.5, half * 2 + 0.7, "#d2b69a");
  m.box(0, 43.1, 0, half * 2 + 1.3, 0.3, half * 2 + 1.3, "#d2b69a");
  m.bar([0, 43.4, 0], [0, 53.4, 0], 2.5, 0.35, "#a98a70", 8);
  m.bar([0, 53.4, 0], [0, 54.6, 0], 0.35, 0.08, WHITE, 8);
  m.ball(0, 54.8, 0, 0.25, "#c79a3c");
  cross(m, 55, 1.6);
  for (let i = 0; i < 4; i++) {
    const side = new Prop(layers, middle, heading + (i * Math.PI) / 2);
    const z = half + 0.03;
    side.box(0, 35, z, 2.3, 4, 0.06, DARK);
    side.bar([0, 39, z - 0.1], [0, 39, z + 0.03], 1.15, 1.15, DARK);
    side.arch(1.7, 1.15, 39, 40.8, z - 0.02, z + 0.12, "#d8bfa4");
    side.bar([0, 36.6, z + 0.06], [0, 38, z + 0.06], 0.7, 0.3, BRONZE, 8);
    side.box(0, 30.6, z, 0.6, 1.1, 0.05, DARK);
    for (const x of [-3.5, -1.75, 0, 1.75])
      side.box(x, 43.4, 3.5, 0.06, 1.1, 0.06, IRON);
    side.box(0, 44.45, 3.5, 7, 0.06, 0.06, IRON);
  }
}

/** Rows of windows with a cornice above, as on the sides of the town hall. */
function storeys(w: Wall, bays: number[], grand: boolean) {
  const m = facingWall(w, 0);
  w.slab([-0.2, w.length + 0.2, 5.6, 6], 0.3, WHITE);
  w.slab([-0.2, w.length + 0.2, 14.8, 15.4], 0.35, WHITE);
  w.slab([-0.3, w.length + 0.3, 15.6, 16.4], 0.75, WHITE);
  for (const t of bays) {
    w.slab([t - 0.95, t + 0.95, 6.9, 10.7], 0.12, WHITE);
    w.opening("closed", t, 7.1, 1.4, 3.4, 3, 0.15);
    if (grand)
      m.slab(
        [
          [-t - 1.2, 10.8],
          [-t + 1.2, 10.8],
          [-t, 11.5],
        ],
        0,
        0.35,
        WHITE,
      );
    else w.slab([t - 1.1, t + 1.1, 10.8, 11.05], 0.35, WHITE);
    w.slab([t - 0.85, t + 0.85, 12.2, 13.9], 0.12, WHITE);
    w.opening("bigWindow", t, 12.4, 1.3, 1.3, 0, 0.15);
  }
}

/** Palazzo Municipale of 1915: eleven arches, giant columns and a balustrade. */
function townHall(at: At, nav: Navigation, signs: Signs) {
  const [south, north]: Point[] = [
    [9376.5, 3838.8],
    [9380.8, 3794.4],
  ];
  const layers = at([9379, 3816]);
  const w = new Wall(south, north, layers);
  const L = w.length,
    side = 3.75,
    centre = (L - side * 6) / 5;
  const ends = [0, side * 3, L - side * 3, L];
  const cuts: number[] = [];
  const arcade = (a: Point, b: Point, outside: Point, bays: number) => {
    const bay = Math.hypot(b[0] - a[0], b[1] - a[1]) / bays;
    arches(at, nav, [a, b], outside, {
      bays,
      half: bay * 0.37,
      spring: 2.75,
      top: 5.6,
      color: STONE,
      stone: WHITE,
      columns: false,
    });
  };
  for (const [i, bays] of [3, 5, 3].entries()) {
    const [t0, t1] = [ends[i], ends[i + 1]];
    arcade(w.point(t0, 0), w.point(t1, 0), [9360, 3816], bays);
    for (let k = 0; k < bays; k++)
      cuts.push(t0 + ((k + 0.5) * (t1 - t0)) / bays);
  }
  arcade(north, [9398.7, 3796.4], [9390, 3780], 5);
  arcade(south, [9380.2, 3840.6], [9377, 3850], 1);
  storeys(w, cuts, true);
  const flank = new Wall(north, [9398.7, 3796.4], layers);
  storeys(
    flank,
    [0, 1, 2, 3, 4].map((k) => ((k + 0.5) * flank.length) / 5),
    false,
  );
  storeys(new Wall([9380.2, 3840.6], south, layers), [2], false);

  const m = facingWall(w, 0);
  // Pilasters at the sides, columns and a long balcony in the middle.
  for (let k = 0; k <= 3; k++)
    for (const t of [k * side, L - k * side])
      w.slab([t - 0.3, t + 0.3, 6, 14.8], 0.22, WHITE, "plain");
  for (let k = 0; k <= 5; k++) {
    const x = -(ends[1] + k * centre);
    m.box(x, 6, 0.55, 1, 0.9, 0.9, WHITE);
    m.bar([x, 6.9, 0.5], [x, 14.3, 0.5], 0.42, 0.36, WHITE, 10);
    m.box(x, 14.3, 0.5, 1, 0.5, 0.9, WHITE);
  }
  const balustrade = (t0: number, t1: number, y: number, z: number) => {
    const x = -(t0 + t1) / 2;
    m.box(x, y, z, t1 - t0, 0.2, 0.35, WHITE);
    m.box(x, y + 0.85, z, t1 - t0, 0.16, 0.35, WHITE);
    const n = Math.round((t1 - t0) / 0.55);
    for (let i = 0; i < n; i++)
      m.box(
        -(t0 + ((i + 0.5) * (t1 - t0)) / n),
        y + 0.2,
        z,
        0.2,
        0.65,
        0.2,
        WHITE,
      );
  };
  for (let k = 0; k < 5; k++)
    balustrade(
      ends[1] + k * centre + 0.5,
      ends[1] + (k + 1) * centre - 0.5,
      6,
      0.65,
    );
  const middle = L / 2;
  w.slab([0, ends[1], 16.4, 17.5], 0.2, STONE, "plain", -0.2);
  w.slab([ends[2], L, 16.4, 17.5], 0.2, STONE, "plain", -0.2);
  balustrade(ends[1], middle - 2.8, 16.4, 0);
  balustrade(middle + 2.8, ends[2], 16.4, 0);
  for (const t of [ends[1], ends[1] + centre, ends[2] - centre, ends[2]]) {
    m.box(-t, 16.4, 0, 0.7, 1.4, 0.6, WHITE);
    m.ball(-t, 18.3, 0, 0.4, "#8f8672");
    m.bar([-t, 18.6, 0], [-t, 19, 0], 0.16, 0.04, "#8f8672", 6);
  }
  // Attic with the inscription, under a segmental arch.
  m.box(-middle, 16.4, 0, 5.4, 3.7, 1, WHITE);
  const curve = Array.from({ length: 9 }, (_, i): [number, number] => {
    const a = Math.PI * (0.18 + (i / 8) * 0.64);
    return [
      -middle + (Math.cos(a) / Math.cos(Math.PI * 0.18)) * 3.1,
      20.1 + ((Math.sin(a) - Math.sin(Math.PI * 0.18)) / 0.46) * 1.5,
    ];
  });
  m.slab(curve, -0.7, 0.75, "#d9d1bc");
  const lines = ["MAIORIS", "AVSPICIVM ITALIAE", "AVCTAE AEDES", "ANNO MCMXV"];
  const lift = elevation([9379, 3816]);
  lines.forEach((text, i) =>
    signs.add(
      text,
      w,
      middle,
      19 - i * 0.62,
      4,
      lift,
      "#cfc7b2",
      0.56,
      0.6,
      "#4a443a",
    ),
  );
  for (const [k, colors] of [
    [1, ["#24408e", "#24408e", "#24408e"]],
    [2, ["#2f8f4a", "#f2f2ee", "#c23b35"]],
    [3, ["#b8322e", "#f0ece0", "#b8322e"]],
  ] as const) {
    const x = -(ends[1] + (k + 0.5) * centre);
    m.bar([x, 7, 0.7], [x + 0.5, 9.4, 2], 0.05, 0.04, "#b9b3a4", 5);
    colors.forEach((color, i) => {
      const o = 0.2 * i;
      m.box(
        x + 0.42 - o * 0.35,
        7.5 - o * 0.4,
        1.82 - o * 1.5,
        0.06,
        1.4,
        0.3,
        color,
      );
    });
  }
}

/** Hercules on his pedestal, in a four-lobed basin ringed by chains. */
function hercules(at: At, nav: Navigation) {
  const centre: Point = [9361, 3832];
  const m = new Prop(at(centre), centre, 0.1);
  const MARBLE = "#ece5d3",
    WATER = "#8fb4b5",
    R = 4.6;
  m.bar([0, -0.2, 0], [0, 0.1, 0], R - 0.1, R - 0.1, "#a8a08e", 8);
  const post = (i: number): [number, number] => [
    Math.cos((i * Math.PI) / 4) * R,
    Math.sin((i * Math.PI) / 4) * R,
  ];
  for (let i = 0; i < 8; i++) {
    const [x, z] = post(i),
      [u, v] = post(i + 1);
    m.bar([x, 0.05, z], [u, 0.05, v], 0.16, 0.16, MARBLE, 4);
    m.bar([x, 0, z], [x, 0.16, z], 0.36, 0.36, MARBLE, 10);
    m.bar([x, 0.16, z], [x, 0.95, z], 0.23, 0.2, MARBLE, 10);
    m.bar([x, 0.95, z], [x, 1.02, z], 0.26, 0.26, MARBLE, 10);
    m.ball(x, 1.06, z, 0.19, MARBLE);
    nav.addObstacle(m.spot(x, z), 0.25);
    nav.addWall(m.spot(x, z), m.spot(u, v));
    for (let k = 0; k < 6; k++) {
      const link = (s: number): V3 => [
        x + (u - x) * s,
        0.9 - Math.sin(s * Math.PI) * 0.4,
        z + (v - z) * s,
      ];
      m.bar(link(k / 6), link((k + 1) / 6), 0.035, 0.035, IRON, 4);
    }
  }
  const lobes: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  // Basin: rims first, then the water filling them just below the edge.
  for (const [x, z] of lobes)
    m.bar(
      [x * 1.5, 0.1, z * 1.5],
      [x * 1.5, 0.72, z * 1.5],
      1.15,
      1.3,
      MARBLE,
      18,
    );
  m.box(0, 0.1, 0, 3.5, 0.62, 3.5, MARBLE);
  for (const [x, z] of lobes)
    m.bar(
      [x * 1.5, 0.7, z * 1.5],
      [x * 1.5, 0.74, z * 1.5],
      1.02,
      1.02,
      WATER,
      18,
    );
  m.box(0, 0.7, 0, 2.9, 0.045, 2.9, WATER);
  for (const [x, z] of lobes) {
    m.bar(
      [x * 0.5, 0.7, z * 0.5],
      [x * 0.55, 1.3, z * 0.55],
      0.32,
      0.2,
      MARBLE,
      8,
    );
    m.bar(
      [x * 0.75, 1.25, z * 0.75],
      [x * 0.75, 1.5, z * 0.75],
      0.35,
      0.62,
      MARBLE,
      14,
    );
  }
  m.box(0, 0.7, 0, 0.8, 0.8, 0.8, MARBLE);
  m.box(0, 1.5, 0, 1, 0.65, 1, MARBLE, 0.06);
  m.box(0, 2.15, 0, 1.15, 0.12, 1.15, MARBLE);
  // Facing the church, his weight on one leg and the lion's skin beside him.
  const y = 2.27,
    f = -1;
  m.bar([-0.2, y, 0], [-0.17, y + 1.05, 0.03 * f], 0.13, 0.19, MARBLE, 8);
  m.bar([0.24, y, 0.18 * f], [0.16, y + 1.05, 0], 0.12, 0.19, MARBLE, 8);
  m.bar([0, y + 1, 0], [0, y + 1.4, 0], 0.32, 0.28, MARBLE, 10);
  m.bar([0, y + 1.4, 0], [0.02, y + 1.95, 0], 0.28, 0.42, MARBLE, 10);
  m.ball(0.03, y + 2.02, 0, 0.3, MARBLE);
  m.ball(0.05, y + 2.42, 0.04 * f, 0.23, MARBLE);
  m.bar([-0.42, y + 1.9, 0], [-0.55, y + 1.4, 0.1 * f], 0.13, 0.1, MARBLE, 7);
  m.bar(
    [-0.55, y + 1.4, 0.1 * f],
    [-0.3, y + 1.1, 0.25 * f],
    0.1,
    0.08,
    MARBLE,
    7,
  );
  m.bar([0.44, y + 1.9, 0], [0.62, y + 1.5, 0.12 * f], 0.13, 0.1, MARBLE, 7);
  m.bar(
    [0.62, y + 1.5, 0.12 * f],
    [0.55, y + 1.95, 0.2 * f],
    0.1,
    0.08,
    MARBLE,
    7,
  );
  m.bar([0.55, y, 0.05], [0.58, y + 1.45, 0.05], 0.2, 0.12, MARBLE, 7);
}

function squareFurniture(at: At, nav: Navigation) {
  for (const [x, z, turn] of [
    [9357, 3800, 0.1],
    [9365, 3799.2, 0.1],
    [9357.6, 3806.4, Math.PI + 0.1],
    [9365.6, 3805.6, Math.PI + 0.1],
  ]) {
    const m = new Prop(at([x, z]), [x, z], turn);
    for (const k of [-0.8, 0.8]) m.box(k, 0, 0, 0.08, 0.45, 0.5, IRON);
    m.box(0, 0.45, 0, 2, 0.07, 0.5, "#7b5134");
    m.box(0, 0.6, -0.27, 2, 0.4, 0.07, "#7b5134");
    nav.addWall(m.spot(-1, 0), m.spot(1, 0));
  }
  for (const [x, z] of [
    [9361, 3799.6],
    [9361.6, 3806],
    ...[3.1, 7.6, 11.5, 15.8, 20, 24.4, 28.8].map((d): Point => [
      9377.9 - d * 0.0964,
      3801 + d,
    ]),
  ] as Point[]) {
    const m = new Prop(at([x, z]), [x, z], 0);
    m.bar([0, 0, 0], [0, 0.65, 0], 0.32, 0.5, "#3f3d3a", 10);
    m.ball(0, 1.1, 0, 0.62, "#5f8544");
    nav.addObstacle([x, z], 0.45);
  }
}

/** Neoclassical front of the "Congregazione di Carità". */
function monteDeiPegni(at: At, signs: Signs) {
  const layers = at([9331, 3757]);
  const w = new Wall([9328.7, 3731.6], [9334.3, 3780], layers);
  const L = w.length;
  const [c0, c1] = [18, 32.6],
    c = (c0 + c1) / 2;
  w.slab([0, L, 0, 5], 0.2, WHITE, "plain", -0.1);
  w.slab([0, L, 5, 12.1], 0.14, SKY, "plaster", -0.1);
  w.slab([0, L, 4.9, 5.2], 0.35, WHITE);
  w.slab([0, L, 11.6, 12.1], 0.45, WHITE);
  for (const y of [1, 1.9, 2.8, 3.7])
    w.slab([0, L, y, y + 0.05], 0.22, "#cfcabc");
  const windows = (t: number) => {
    w.slab([t - 0.85, t + 0.85, 6.2, 9.4], 0.2, WHITE);
    w.slab([t - 1.1, t + 1.1, 9.5, 9.8], 0.4, WHITE);
    w.opening("closed", t, 6.4, 1.3, 2.8, 0, 0.23);
    w.slab([t - 0.55, t + 0.55, 10.5, 11.1], 0.2, WHITE);
    w.slab([t - 0.4, t + 0.4, 10.6, 11], 0.22, "#4a5258");
  };
  const arch = (t: number, half: number, out: number, color: string) => {
    const m = facingWall(w, t);
    m.box(0, 0, out - 0.05, half * 2 + 0.5, 2.6, 0.1, "#e4dfd0");
    m.bar([0, 2.6, 0], [0, 2.6, out], half + 0.25, half + 0.25, "#e4dfd0", 16);
    m.box(0, 0, out, half * 2, 2.6, 0.1, color);
    m.bar([0, 2.6, 0], [0, 2.6, out + 0.05], half, half, color, 16);
  };
  for (const t of [2.6, 6.6, 10.6, 14.8, 35.6, 39, 42.4, 46]) {
    windows(t);
    arch(t, 1.05, 0.22, t < c0 ? "#39474a" : DARK);
  }

  w.slab([c0, c1, 0, 5.2], 0.6, WHITE, "plain");
  for (const y of [1, 1.9, 2.8, 3.7])
    w.slab([c0, c1, y, y + 0.05], 0.62, "#cfcabc");
  arch(c, 1.3, 0.62, "#2e4a3c");
  for (const k of [-1, 1]) arch(c + k * 4.5, 0.8, 0.62, DARK);
  const m = facingWall(w, c);
  for (const x of [-6.6, -5.2, -2.2, 2.2, 5.2, 6.6]) {
    m.box(x, 5.2, 0.35, 1, 0.35, 0.7, WHITE);
    if (Math.abs(x) > 6) m.box(x, 5.5, 0.35, 0.8, 5.2, 0.55, WHITE);
    else m.bar([x, 5.5, 0.38], [x, 10.7, 0.38], 0.36, 0.3, WHITE, 10);
    m.box(x, 10.6, 0.35, 0.95, 0.25, 0.7, WHITE);
  }
  for (const x of [-3.7, 0, 3.7]) {
    w.slab([c - x - 0.9, c - x + 0.9, 5.6, 9.2], 0.2, WHITE);
    w.slab([c - x - 1.15, c - x + 1.15, 9.3, 9.6], 0.45, WHITE);
    w.opening("closed", c - x, 5.7, 1.4, 3.3, 0, 0.23);
    m.box(x, 5.2, 0.7, 2.2, 0.15, 0.5, WHITE);
    m.box(x, 6, 0.9, 2.2, 0.12, 0.2, WHITE);
    for (let i = 0; i < 6; i++)
      m.box(x - 0.9 + i * 0.36, 5.35, 0.9, 0.13, 0.65, 0.13, WHITE);
  }
  w.slab([c0 - 0.2, c1 + 0.2, 10.85, 12.1], 0.7, WHITE);
  gable(w, layers, [c0 - 0.4, c1 + 0.4, 12.1, 2.9], 0.6, WHITE);
  const lift = elevation([9331, 3757]);
  signs.add(
    "CONGREGAZIONE",
    w,
    c,
    13.1,
    4.2,
    lift,
    WHITE,
    0.65,
    0.5,
    "#4a4a46",
  );
  signs.add("DI CARITÀ", w, c, 12.55, 3, lift, WHITE, 0.65, 0.5, "#4a4a46");
}

/** Church of the White Disciplini, in the street behind the cathedral. */
function disciplini(at: At) {
  const w = new Wall([9369.3, 3741.8], [9362, 3743.1], at([9365.6, 3742.4]));
  const { length: L, layers } = w;
  front(w, {
    height: 9.4,
    wall: "#eee2c8",
    out: 0.15,
    pilasters: [0.6, 1.4, L - 1.4, L - 0.6],
    bands: [8.3, 9.3],
    bays: [
      ["woodDoor", L / 2, 0, 1.7, 3.2],
      ["bigWindow", L / 2, 5.2, 1.4, 2],
    ],
  });
  gable(w, layers, [-0.2, L + 0.2, 9.4, 2.1], 0.2, "#eee2c8");
  const m = facingWall(w, L / 2);
  for (const x of [-L / 2 + 0.6, 0]) {
    const y = x ? 9.6 : 11.4;
    m.box(x, y, 0, 0.6, 0.5, 0.5, WHITE);
    m.bar([x, y + 0.5, 0], [x, y + 1.5, 0], 0.26, 0.08, WHITE, 8);
  }
}

/** Santa Margherita at Castelnuovo, with its tall green spire. */
function santaMargherita(at: At) {
  const w = new Wall(
    [12820.94, 1010.93],
    [12822.23, 1001.53],
    at([12822, 1006]),
  );
  const { length: L, layers } = w;
  const YELLOW = "#f3d596";
  front(w, {
    height: 10.9,
    wall: YELLOW,
    out: 0.15,
    pilasters: [0.5, 2.7, L - 2.7, L - 0.5],
    bands: [9.7, 10.8],
    bays: [
      ["woodDoor", L / 2, 0, 1.8, 3.6],
      ["bigWindow", L / 2, 7, 1.7, 2.3],
    ],
  });
  gable(w, layers, [0.8, L - 0.8, 10.9, 4], 0.15, YELLOW, true, "#5e7468");
  const m = facingWall(w, L / 2);
  m.box(0, 11.6, 0.2, 1.7, 2, 0.1, WHITE);
  m.box(0, 11.8, 0.26, 1.3, 1.6, 0.08, "#4f7dae");
  m.bar([0, 11.9, 0.32], [0, 12.7, 0.32], 0.32, 0.2, "#b04a3c", 8);
  m.ball(0, 12.9, 0.32, 0.2, "#e8c49c");
  for (const x of [-L / 2 + 0.5, L / 2 - 0.5]) {
    m.box(x, 10.9, 0, 0.7, 0.7, 0.7, WHITE);
    m.bar([x, 11.6, 0], [x, 13.2, 0], 0.28, 0.06, WHITE, 8);
  }
  m.ball(0, 15.3, 0, 0.35, WHITE);

  const middle: Point = [12844.9, 1002],
    heading = 0.155,
    half = 2;
  const tower = at(middle);
  const t = new Prop(tower, middle, heading);
  t.box(0, -1, 0, half * 2, 24, half * 2, BRICK, 0, "brick");
  for (const y of [18, 22.6])
    t.box(0, y, 0, half * 2 + 0.6, 0.4, half * 2 + 0.6, STONE);
  t.bar([0, 23, 0], [0, 24, 0], 1.7, 1.7, STONE, 8);
  t.bar([0, 24, 0], [0, 33, 0], 1.6, 0.1, "#4d7a68", 8);
  t.ball(0, 33.1, 0, 0.22, "#a5713c");
  cross(t, 33.2);
  for (let i = 0; i < 4; i++) {
    const side = new Prop(tower, middle, heading + (i * Math.PI) / 2);
    const z = half + 0.03;
    side.box(0, 18.6, z, 1.5, 2.3, 0.06, DARK);
    side.bar([0, 20.9, z - 0.1], [0, 20.9, z + 0.03], 0.75, 0.75, DARK);
    side.bar([0, 19.3, z + 0.05], [0, 20.4, z + 0.05], 0.5, 0.22, BRONZE, 8);
    dial(
      new Prop(tower, side.spot(0, half - 0.2), heading + (i * Math.PI) / 2),
      16,
      1.15,
      ["#d8d2c2", "#f6f3ea", DARK],
      [0.63, 0.22],
    );
    side.bar([1.7, 23, 1.7], [1.7, 24.3, 1.7], 0.18, 0.05, STONE, 6);
  }
}

/** What needs the survey at hand, or paints on the ground. */
export function addAsolaWorks(works: Parameters<typeof addAsolaServices>[0]) {
  addAsolaSites(works);
  addAsolaServices(works);
  asolaItalmark(works);
  addAsolaCemetery(works.data, works.at, works.nav);
}

export function addAsola(at: At, nav: Navigation, signs: Signs) {
  cathedral(at);
  belfry(at);
  townHall(at, nav, signs);
  hercules(at, nav);
  squareFurniture(at, nav);
  monteDeiPegni(at, signs);
  disciplini(at);
  santaMargherita(at);
}
