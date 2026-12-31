import type { Point } from "./geo";
import { Prop } from "./monuments";
import { Site } from "./site";
import { facing } from "./street";
import { elevation } from "./terrain";
import type { Works } from "./town-code";

const CONCRETE = "#bdb8aa",
  PALE = "#e4e2da",
  STEEL = "#5d676b",
  OLIVE = "#56614a",
  YELLOW = "#e0b52e",
  RED = "#c4302b",
  WHITE = "#f1efe8",
  GLASS = "#3d4d56";
const span = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mean = (a: Point, b: Point, t = 0.5): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** A lane shut by a bar; `heading` looks out of the base. */
export type Lane = {
  at: Point;
  heading: number;
  /** Whether whoever comes in is checked here. */
  checked: boolean;
};
/** Middle of the new gate, on the axis of its canopy. */
const GATE: Point = [-890.3, -20323.7],
  OUT = Math.atan2(0.7, 0.714);
export const LANES: Lane[] = [
  { at: [-887.5, -20326.4], heading: OUT, checked: true },
  { at: [-893.1, -20321], heading: OUT, checked: false },
  { at: [-782.6, -20137], heading: Math.atan2(4, -13), checked: true },
  { at: [-763.2, -20133.5], heading: Math.atan2(6, -17), checked: false },
  { at: [-1507.2, -21244.5], heading: Math.atan2(2, -18), checked: true },
  { at: [-727.3, -18800], heading: Math.atan2(-17, 30), checked: true },
];
/** Metres from the middle of a lane to the post of its bar. */
export const POST = 3.3;
/** Aircraft on display on the roundabouts, as seen from above. */
export const SHOWN: { p: Point; heading: number; model: "tornado" | "f35" }[] =
  [
    { p: [-968, -20399], heading: 2.6, model: "tornado" },
    { p: [-1310, -20597], heading: 0.6, model: "tornado" },
    { p: [-780, -20106], heading: 0.9, model: "tornado" },
  ];

/** Netting on posts with barbed wire on top, left open across the roads. */
function wire({ at, nav }: Works, line: Point[], low = 0) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.max(1, Math.round(span(a, b) / 3));
    for (let k = 0; k < n; k++) {
      const [p, q] = [mean(a, b, k / n), mean(a, b, (k + 1) / n)];
      if (nav.roadClearance(mean(p, q)) < 1.4) continue;
      const m = new Prop(at(p), p, 0, "detail");
      m.box(0, -0.1, 0, 0.09, 2.7, 0.09, "#8f9691");
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
      const layers = at(p);
      const l = span(p, q);
      const rail = (y0: number, y1: number, color: string) =>
        layers.rail.quad(
          [p[0], y0, p[1]],
          [p[0] + dx, y0, p[1] + dz],
          [p[0] + dx, y1, p[1] + dz],
          [p[0], y1, p[1]],
          color,
          [
            [0, 0],
            [l, 0],
            [l, 1],
            [0, 1],
          ],
        );
      if (low) {
        const w = facing(p, q, [p[0] + dz, p[1] - dx], layers);
        w.slab([0, w.length, -0.2, low], 0.12, PALE, "plain", -0.12);
      }
      rail(low, 2.15, "#7f8a80");
      rail(2.2, 2.55, "#6d7470");
      nav.addWall(p, q);
    }
  }
}

function jersey({ at, nav }: Works, p: Point, heading: number, red: boolean) {
  const m = new Prop(at(p), p, heading, "detail");
  m.box(0, 0, 0, 1.9, 0.3, 0.55, red ? RED : WHITE);
  m.box(0, 0.3, 0, 1.9, 0.5, 0.36, red ? RED : WHITE, 0.07);
  nav.addObstacle(p, 0.7);
}

/** Glass booth of the sentries. */
function booth({ at, nav }: Works, p: Point, heading: number) {
  const m = new Prop(at(p), p, heading, "detail");
  m.box(0, 0, 0, 1.5, 1, 2.2, PALE);
  m.box(0, 1, 0, 1.42, 1.2, 2.12, GLASS);
  for (const x of [-0.7, 0.7])
    for (const z of [-1.05, 1.05]) m.box(x, 1, z, 0.12, 1.2, 0.12, PALE);
  m.box(0, 2.2, 0, 1.9, 0.18, 2.6, OLIVE);
  nav.addObstacle(p, 1);
}

/** Board on two legs, read from the side `heading` looks to. */
function board(
  { at, nav, signs }: Works,
  p: Point,
  heading: number,
  lines: [text: string, color: string][],
) {
  const m = new Prop(at(p), p, heading, "detail");
  const wide = 3.2,
    high = lines.length * 0.5 + 0.2;
  for (const x of [-1.3, 1.3]) m.box(x, 0, -0.06, 0.09, 1 + high, 0.09, STEEL);
  m.box(0, 1, 0, wide, high, 0.06, WHITE);
  const w = facing(
    m.spot(-wide / 2, 0.03),
    m.spot(wide / 2, 0.03),
    m.spot(0, 4),
    at(p),
  );
  lines.forEach(([text, color], i) =>
    signs.add(
      text,
      w,
      wide / 2,
      1.1 + (lines.length - 1 - i) * 0.5,
      wide - 0.2,
      elevation(p),
      color,
      0.03,
      0.42,
    ),
  );
  nav.addObstacle(p, 0.4);
}

const NAVY = "#24476f",
  TRAVERTINE = "#e6dfcf";
/** Front of the main gate, towards whoever arrives: portal, wings, emblems. */
function entrance({ at, nav, signs }: Works) {
  const m = new Prop(at(GATE), GATE, OUT);
  const lift = elevation(GATE);
  // Pylons at the ends of the canopy, and the tall panel between them.
  for (const x of [-20, 16]) {
    m.box(x, -0.3, 5, 2.4, 9.3, 1.5, TRAVERTINE);
    m.box(x, 9, 5, 2.8, 0.35, 1.9, "#bdb5a2");
    m.box(x, -0.1, 5, 2.7, 0.9, 1.8, "#a79f8d");
    nav.addObstacle(m.spot(x, 5), 1.3);
    // Shield with the red of the wing, under a gilded eagle.
    const s = (k: number): [number, number][] =>
      [
        [-0.75, 1.7],
        [-0.75, 0.6],
        [0, -0.3],
        [0.75, 0.6],
        [0.75, 1.7],
      ].map(([u, v]) => [x + u * k, 4.3 + (v - 0.8) * k + 0.8]);
    m.slab(s(1.15), 5.75, 5.82, "#c9a544");
    m.slab(s(1), 5.82, 5.88, NAVY);
    m.slab(s(0.6), 5.88, 5.93, RED);
    for (const k of [-1, 1])
      m.slab(
        k < 0
          ? [
              [x, 6.75],
              [x, 7.25],
              [x - 0.95, 7.75],
              [x - 0.6, 7.05],
            ]
          : [
              [x, 7.25],
              [x, 6.75],
              [x + 0.6, 7.05],
              [x + 0.95, 7.75],
            ],
        5.75,
        5.85,
        "#c9a544",
      );
    m.ball(x, 7.4, 5.8, 0.17, "#c9a544");
  }
  m.box(-2, 5, 5.05, 33.6, 2.7, 0.5, TRAVERTINE);
  m.box(-2, 7.7, 5.05, 34, 0.22, 0.8, "#bdb5a2");
  for (const [i, color] of ["#2f8f4e", "#f4f4f0", "#c9302c"].entries())
    m.box(-2, 4.98 + i * 0.13, 5.33, 33.6, 0.13, 0.08, color);
  const face = facing(
    m.spot(-18.8, 5.32),
    m.spot(14.8, 5.32),
    m.spot(0, 9),
    at(GATE),
  );
  const c = face.length / 2;
  signs.add(
    "AEROPORTO MILITARE DI GHEDI",
    face,
    c,
    5.98,
    28,
    lift,
    TRAVERTINE,
    0.03,
    1.65,
    NAVY,
  );
  signs.add(
    "AERONAUTICA MILITARE · 6° STORMO «ALFREDO FUSCO»",
    face,
    c,
    5.38,
    24,
    lift,
    NAVY,
    0.03,
    0.6,
    "#ffffff",
  );
  // Walls on both sides, with pilasters and a blue coping.
  for (const [x0, x1] of [
    [-34, -21.3],
    [28, 40],
  ]) {
    const n = Math.round((x1 - x0) / 3),
      step = (x1 - x0) / n;
    const clear = (x: number) => nav.roadClearance(m.spot(x, 5)) > 1.2;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * step;
      if (!clear(x - step / 2) || !clear(x) || !clear(x + step / 2)) continue;
      m.box(x, -0.4, 5, step, 3, 0.35, "#efe9da");
      m.box(x, 2.6, 5, step, 0.2, 0.55, NAVY);
      m.box(x - step / 2, -0.4, 5, 0.5, 3.3, 0.6, TRAVERTINE);
      nav.addWall(m.spot(x - step / 2, 5), m.spot(x + step / 2, 5));
    }
  }
}

function mainGate(works: Works) {
  const { at, nav, data } = works;
  const m = new Prop(at(GATE), GATE, OUT, "detail");
  // Metal canopy over the lanes, as long as in the aerial photo.
  m.box(-2, 5, 0, 33.4, 0.9, 10.4, "#d9dcda");
  m.box(-2, 5.05, 5.22, 33.4, 0.8, 0.06, "#3c5a78");
  m.box(-2, 4.9, 0, 32.8, 0.1, 9.8, "#b9bcb8");
  for (const x of [-17, -9.2, 0, 9.2, 13.6])
    for (const z of [-4, 4]) {
      m.box(x, 0, z, 0.45, 5, 0.45, WHITE);
      nav.addObstacle(m.spot(x, z), 0.35);
    }
  // Kerbs between the lanes, painted at their heads, with the booths.
  for (const x of [0, 9.2]) {
    m.box(x, 0, 0, 1.7, 0.16, 11.5, "#c9c5b8");
    for (const z of [-5.8, 5.8]) m.box(x, 0, z, 1.7, 0.9, 0.35, YELLOW);
    for (const z of [-5.8, 5.8]) nav.addObstacle(m.spot(x, z), 0.8);
  }
  booth(works, m.spot(0, 1.2), OUT);
  booth(works, m.spot(9.2, 1.2), OUT);
  entrance(works);
  // Guardhouse at the end of the canopy.
  const g = new Prop(at(GATE), m.spot(21.5, -0.5), OUT, "detail");
  g.box(0, -0.2, 0, 12, 3.9, 8, "#d8d4c6");
  g.box(0, 3.7, 0, 12.6, 0.3, 8.6, "#8d918f");
  for (const x of [-4.2, -1.4, 1.4, 4.2])
    for (const z of [-4.03, 4.03]) g.box(x, 1.1, z, 1.8, 1.4, 0.05, GLASS);
  g.box(-6.03, 0, 0, 0.05, 2.3, 1.2, "#3c5a78");
  g.box(0, 0, 4.06, 12.2, 0.8, 0.12, TRAVERTINE);
  g.box(0, 3.05, 4.06, 12.2, 0.65, 0.12, NAVY);
  nav.addWall(g.spot(-6, 4), g.spot(6, 4));
  nav.addWall(g.spot(6, 4), g.spot(6, -4));
  nav.addWall(g.spot(6, -4), g.spot(-6, -4));
  nav.addWall(g.spot(-6, -4), g.spot(-6, 4));
  // The way round the bars is shut on both sides.
  wire(works, [m.spot(-18.6, 0), m.spot(-30, 1), m.spot(-34, 8)]);
  wire(works, [m.spot(27.6, 0), m.spot(40, 0), m.spot(47, -4)]);
  wire(works, [m.spot(-9, 0), m.spot(-18, 0)]);
  for (const [i, x] of [11, 13.1, -8.2].entries())
    jersey(works, m.spot(x, 0), OUT, i % 2 === 0);
  // Slalom of barriers on the verge of the approach.
  for (const [i, z] of [11, 13.2, 15.4, 17.6].entries())
    for (const x of [-7.8, 8.2])
      if (nav.roadClearance(m.spot(x, z)) > 0.9)
        jersey(works, m.spot(x, z), OUT + Math.PI / 2, i % 2 === 0);
  for (const line of [
    [
      [-905, -20305],
      [-883, -20287],
      [-834, -20230],
      [-814, -20218],
    ],
    [
      [-843, -20370],
      [-781, -20314],
      [-789, -20265],
      [-769, -20242],
      [-744, -20242],
    ],
  ] as Point[][])
    wire(works, line, 0.7);
  for (const [x, z] of [
    [-10.5, 9],
    [11, 8.6],
  ])
    board(works, m.spot(x, z), OUT, [
      ["ZONA MILITARE", RED],
      ["LIMITE INVALICABILE", RED],
      ["SORVEGLIANZA ARMATA", "#f1efe8"],
    ]);
  for (const [i, x] of [13.5, 15.5, 17.5].entries()) {
    const p = m.spot(x, 8);
    const f = new Prop(at(p), p, OUT, "detail");
    if (i === 1) f.flag(0, 0, 9);
    else {
      f.bar([0, 0, 0], [0, 8, 0], 0.05, 0.04, "#d8d5cc", 6);
      f.box(0.72, 6.7, 0, 1.4, 0.95, 0.03, i ? "#1f5fae" : "#234f9b");
    }
  }
  // Offices behind the gate.
  const office = data.features.some(
    (f) =>
      f.kind === "building" && span(f.polygons![0][0][0], [-886, -20371]) < 20,
  );
  if (office) return;
  const o = new Prop(at([-886, -20371]), [-886, -20371], OUT, "detail");
  o.box(0, -0.3, 0, 14, 4.5, 12, "#d8d4c6");
  o.box(0, 4.2, 0, 14.5, 0.3, 12.5, "#8d918f");
  for (const x of [-5, -2.5, 2.5, 5])
    for (const z of [-6.03, 6.03]) o.box(x, 1.1, z, 1.5, 1.5, 0.05, GLASS);
  o.box(0, 0, 6.03, 1.6, 2.5, 0.06, "#3c5a78");
  const c = [
    [-7, 6],
    [7, 6],
    [7, -6],
    [-7, -6],
  ].map(([x, z]) => o.spot(x, z));
  c.forEach((p, i) => nav.addWall(p, c[(i + 1) % 4]));
}

function oldGate(works: Works) {
  for (const { at, heading } of LANES.slice(2, 4)) {
    const m = new Prop(works.at(at), at, heading, "detail");
    for (const x of [-5, 5])
      if (works.nav.isFree(m.spot(x, 0), 0.8))
        jersey(works, m.spot(x, 0), heading, x > 0);
  }
  board(works, [-757, -20141], Math.atan2(6, -17), [
    ["ZONA MILITARE", RED],
    ["DIVIETO DI ACCESSO", RED],
  ]);
}

/** Free-fall bomb lying along z, fins at the back. */
function bomb(m: Prop, x: number, y: number, z: number, silver: boolean) {
  const [r, l, body, nose] = silver
    ? [0.17, 1.75, "#c9ced0", "#7d2f2b"]
    : [0.24, 1.2, OLIVE, YELLOW];
  m.bar([x, y, z - l * 0.6], [x, y, z + l * 0.65], r, r, body, 8);
  m.bar([x, y, z + l * 0.65], [x, y, z + l], r, 0.05, body, 8);
  m.bar(
    [x, y, z + l * 0.55],
    [x, y, z + l * 0.62],
    r + 0.01,
    r + 0.01,
    nose,
    8,
  );
  m.bar([x, y, z - l], [x, y, z - l * 0.6], r * 0.55, r, body, 8);
  m.box(x, y - r * 1.6, z - l * 0.95, 0.03, r * 3.2, 0.42, body);
  m.box(x, y - 0.015, z - l * 0.95, r * 3.2, 0.03, 0.42, body);
}
/** Low trailer the ground crew tows, with its load. */
function trolley(works: Works, p: Point, heading: number, silver: boolean) {
  const m = new Prop(works.at(p), p, heading, "detail");
  m.box(0, 0.45, 0, 1.5, 0.12, 2.6, YELLOW);
  for (const x of [-0.8, 0.8])
    for (const z of [-0.9, 0.9])
      m.bar([x - 0.08, 0.3, z], [x + 0.08, 0.3, z], 0.3, 0.3, "#2a2c2d", 8);
  m.bar([0, 0.4, 1.3], [0, 0.35, 2.4], 0.04, 0.04, STEEL, 5);
  for (const x of silver ? [-0.3, 0.3] : [-0.45, 0.1, 0.62])
    bomb(m, x - (silver ? 0 : 0.08), silver ? 0.78 : 0.84, 0, silver);
  works.nav.addObstacle(p, 1.2);
}

/** Watch-tower with a cabin on legs. */
function lookout({ at, nav }: Works, p: Point) {
  const m = new Prop(at(p), p, 0.4, "detail");
  for (const x of [-1.2, 1.2])
    for (const z of [-1.2, 1.2])
      m.bar([x * 1.25, 0, z * 1.25], [x, 6, z], 0.12, 0.1, STEEL, 5);
  m.box(0, 6, 0, 3, 1.1, 3, OLIVE);
  m.box(0, 7.1, 0, 2.8, 1.1, 2.8, GLASS);
  for (const x of [-1.4, 1.4])
    for (const z of [-1.4, 1.4]) m.box(x, 7.1, z, 0.14, 1.1, 0.14, OLIVE);
  m.box(0, 8.2, 0, 3.8, 0.2, 3.8, "#6e7a63");
  for (let y = 0.4; y < 6; y += 0.45) m.box(0, y, 1.55, 0.6, 0.05, 0.05, WHITE);
  m.box(0, 8.4, 1.4, 0.7, 0.45, 0.3, "#fff6d8");
  nav.addObstacle(p, 1.7);
}
function floodlight({ at, nav }: Works, p: Point, heading: number) {
  if (!nav.isFree(p, 0.4)) return;
  const m = new Prop(at(p), p, heading, "detail");
  m.bar([0, 0, 0], [0, 9, 0], 0.13, 0.08, "#a9aeac", 6);
  m.box(0, 8.9, 0, 1.8, 0.1, 0.1, "#a9aeac");
  for (const x of [-0.65, 0.65]) m.box(x, 8.5, 0.12, 0.6, 0.4, 0.25, "#fff6d8");
  nav.addObstacle(p, 0.25);
}

/** Bunkers under earth: concrete fronts, steel doors, west-facing aprons. */
const VAULTS = [
  "v4953",
  "v4051",
  "v1752",
  "v1070",
  "v8122",
  "v7663",
  "v5635",
  "v8825",
];
function munitions(works: Works) {
  const { data, at, nav, signs, paving } = works;
  VAULTS.forEach((id, i) => {
    const ring = data.features.find((f) => f.id === `gh-${id}`)
      ?.polygons?.[0][0];
    if (!ring) return;
    const west = Math.min(...ring.map((p) => p[0]));
    const zs = ring.map((p) => p[1]);
    const p: Point = [west - 3.6, (Math.min(...zs) + Math.max(...zs)) / 2];
    const m = new Prop(at(p), p, -Math.PI / 2, "detail");
    m.box(0, -0.3, -1.9, 7.4, 4.6, 3.8, CONCRETE);
    m.box(0, 4.3, -1.8, 8, 0.35, 4.2, "#a39e90");
    for (const k of [-1, 1]) {
      m.slab(
        k > 0
          ? [
              [3.7, 0],
              [8.4, 0],
              [8.4, 0.7],
              [3.7, 3.9],
            ]
          : [
              [-8.4, 0],
              [-3.7, 0],
              [-3.7, 3.9],
              [-8.4, 0.7],
            ],
        -0.45,
        0,
        CONCRETE,
      );
      nav.addWall(m.spot(k * 3.7, -0.2), m.spot(k * 8.4, -0.2));
      m.box(k * 1.15, 0, 0.02, 2.2, 3.3, 0.14, STEEL);
      for (const y of [0.7, 1.7, 2.7])
        m.box(k * 1.15, y, 0.1, 2.1, 0.09, 0.08, "#465054");
      m.box(k * 0.25, 1.4, 0.14, 0.1, 0.5, 0.1, YELLOW);
      m.box(k * 2.9, 0, 0.1, 0.3, 1.1, 0.3, YELLOW);
    }
    nav.addWall(m.spot(-3.7, 0), m.spot(3.7, 0));
    m.box(0, 3.45, 0.02, 0.9, 0.2, 0.2, "#fff6d8");
    const w = facing(m.spot(-3.7, 0), m.spot(3.7, 0), m.spot(0, 4), at(p));
    signs.add(`${i + 1}`, w, 1, 3.4, 0.8, elevation(p), WHITE, 0.03, 0.6);
    signs.add(
      "PERICOLO ESPLOSIVI",
      w,
      5.4,
      3.5,
      2.6,
      elevation(p),
      "#e8792b",
      0.03,
      0.4,
    );
    paving.asphalt.cap(
      [
        [
          m.spot(4.4, 0.1),
          m.spot(-4.4, 0.1),
          m.spot(-1.6, 8),
          m.spot(1.6, 8),
          m.spot(4.4, 0.1),
        ],
      ],
      0,
      "#c8c3b5",
    );
    if (i % 2 === 0) trolley(works, m.spot(5.4, 2.4), 0, i % 4 === 0);
    floodlight(works, m.spot(-6.5, 1.6), -Math.PI / 2);
  });
  // Racks in the yard of the store.
  for (const [i, p] of (
    [
      [-1506.5, -21199],
      [-1506.5, -21195.5],
      [-1506.5, -21192],
    ] as Point[]
  ).entries()) {
    if (!nav.isFree(p, 1)) continue;
    const m = new Prop(at(p), p, Math.PI / 2, "detail");
    for (const z of [-0.8, 0.8]) m.box(0, 0, z, 2.6, 0.25, 0.16, "#8a6a45");
    for (let k = 0; k < 4; k++) bomb(m, k * 0.62 - 0.93, 0.5, 0, i === 1);
    for (let k = 0; k < 3; k++) bomb(m, k * 0.62 - 0.62, 0.98, 0, i === 1);
    nav.addObstacle(p, 1.3);
  }
  for (const p of [
    [-1385, -21000],
    [-1395, -21192],
    [-1540, -21000],
  ] as Point[])
    if (nav.isFree(p, 1.8)) lookout(works, p);
  board(works, [-1500.6, -21252.5], Math.PI, [
    ["DEPOSITO MUNIZIONI", "#e8792b"],
    ["VIETATO FUMARE", RED],
    ["LIMITE INVALICABILE", RED],
  ]);
  booth(works, [-1512.6, -21242], Math.PI);
}

/** Vault over a hangar from its front a-b to its back, and the big doors. */
function vault(
  works: Works,
  id: string,
  [a, b, c, d]: Point[],
  rise: number,
  roof: string,
  doors: boolean,
) {
  const site = new Site(works.data, works.at, id),
    layers = site.layers();
  const f = works.data.features.find((x) => x.id === id)!;
  const top = Number(f.tags.height) - 0.05;
  const n = 12;
  const y = (k: number) => top + Math.sin((k / n) * Math.PI) * rise;
  const up = (p: Point, h: number): [number, number, number] => [p[0], h, p[1]];
  // The sun may not matter to whoever looks up, but both ends must be shut.
  for (let k = 0; k < n; k++) {
    const [p, q] = [mean(a, b, k / n), mean(a, b, (k + 1) / n)];
    const [r, s] = [mean(d, c, k / n), mean(d, c, (k + 1) / n)];
    const quad = [
      up(p, y(k)),
      up(q, y(k + 1)),
      up(s, y(k + 1)),
      up(r, y(k)),
    ] as const;
    const color = k % 4 === 1 ? "#e9ebe2" : roof;
    const flip = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (flip < 0) layers.plain.quad(...quad, color);
    else layers.plain.quad(quad[3], quad[2], quad[1], quad[0], color);
    for (const [u, v, inside] of [
      [p, q, d],
      [r, s, a],
    ] as [Point, Point, Point][]) {
      const w = facing(
        u,
        v,
        [2 * u[0] - inside[0], 2 * u[1] - inside[1]],
        layers,
      );
      const h = w.a === u ? [y(k), y(k + 1)] : [y(k + 1), y(k)];
      layers.plain.quad(
        up(w.b, top),
        up(w.a, top),
        up(w.a, h[0]),
        up(w.b, h[1]),
        PALE,
      );
    }
  }
  if (!doors) return;
  const w = facing(a, b, [2 * a[0] - d[0], 2 * a[1] - d[1]], layers);
  const L = w.length,
    leaves = 8,
    high = top - 2.2;
  w.slab([1.5, L - 1.5, high, high + 0.7], 0.55, "#c9ccc4");
  for (let i = 0; i < leaves; i++) {
    const t0 = 3 + (i * (L - 6)) / leaves,
      t1 = 3 + ((i + 1) * (L - 6)) / leaves;
    const out = i % 2 ? 0.45 : 0.25;
    if (i === 3 || i === 4) {
      w.panel("detail", [t0, t1, 0, high], 0.12, "#23292c");
      continue;
    }
    w.slab([t0, t1, 0, high], out, "#7f9190");
    for (let k = 1; k < 4; k++)
      w.panel(
        "detail",
        [t0 + 0.3, t1 - 0.3, (k * high) / 4 - 0.06, (k * high) / 4 + 0.06],
        out + 0.02,
        "#5f706f",
      );
    w.panel(
      "detail",
      [t0 + 0.8, t1 - 0.8, high * 0.8, high * 0.92],
      out + 0.03,
      GLASS,
    );
  }
  for (const t of [1.4, L - 1.4])
    for (let k = 0; k < 6; k++)
      w.panel(
        "detail",
        [t - 0.5, t + 0.5, k * 0.6, k * 0.6 + 0.6],
        0.06,
        k % 2 ? "#26282a" : YELLOW,
      );
  // Hatching in front of the doors.
  for (let t = 2; t < L - 1; t += 3.6)
    works.paving.marks.ribbon(
      [w.point(t, 1.5), w.point(t + 2.4, 8.5)],
      0.7,
      YELLOW,
      false,
    );
}

/** Rows of skylights that face away from the sun. */
function sawtooth({ data, at }: Works) {
  const site = new Site(data, at, "gh-v4137"),
    layers = site.layers();
  const top = 7.9;
  const [a, b, c, d]: Point[] = [
    [-1348.5, -19987.1],
    [-1397.8, -20072.8],
    [-1348.9, -20101],
    [-1299.6, -20015.2],
  ];
  const n = 11;
  const up = (p: Point, y: number): [number, number, number] => [p[0], y, p[1]];
  for (let k = 0; k < n; k++) {
    const [p, q] = [mean(a, b, (k + 0.06) / n), mean(a, b, (k + 0.94) / n)];
    const [r, s] = [mean(d, c, (k + 0.06) / n), mean(d, c, (k + 0.94) / n)];
    const h = top + 2.4;
    const both = (e: [number, number, number][], color: string) => {
      layers.plain.quad(e[0], e[1], e[2], e[3], color);
      layers.plain.quad(e[3], e[2], e[1], e[0], color);
    };
    both([up(p, top), up(r, top), up(s, h), up(q, h)], "#dfe1dc");
    both([up(q, top), up(s, top), up(s, h), up(q, h)], "#7ea0ad");
    for (const [u, v] of [
      [p, q],
      [r, s],
    ]) {
      layers.plain.tri(up(u, top), up(v, top), up(v, h), PALE);
      layers.plain.tri(up(v, h), up(v, top), up(u, top), PALE);
    }
  }
  for (const w of site.walls()) {
    if (w.length < 20) continue;
    w.slab([0, w.length, 0, 1], 0.08, "#a9aca6");
    for (let t = 6; t < w.length - 4; t += 9) {
      w.slab([t - 0.2, t + 0.2, 0, top], 0.2, "#c3c6bf");
      w.panel("detail", [t + 1, t + 8, 4.6, 6.2], 0.05, GLASS);
    }
    const t = w.length / 2;
    w.slab([t - 4, t + 4, 0, 5], 0.24, "#7f9190");
    w.panel("detail", [t - 0.06, t + 0.06, 0, 5], 0.26, "#465054");
  }
}

/** What the ground crews leave on the apron of the hangars. */
function apron(works: Works) {
  for (const [x, z, silver] of [
    [-1447, -20322, 0],
    [-1449, -20328, 1],
    [-1498, -20415, 0],
  ])
    if (works.nav.isFree([x, z], 1.4)) trolley(works, [x, z], 2, !!silver);
  const cart: Point = [-1455, -20340];
  if (works.nav.isFree(cart, 1.5)) {
    const m = new Prop(works.at(cart), cart, 1.1, "detail");
    m.box(0, 0.35, 0, 1.5, 0.9, 2.6, OLIVE);
    m.box(0, 1.25, -0.6, 1.3, 0.5, 1.1, "#6e7a63");
    for (const x of [-0.75, 0.75])
      for (const z of [-0.8, 0.8])
        m.bar(
          [x - 0.08, 0.32, z],
          [x + 0.08, 0.32, z],
          0.32,
          0.32,
          "#2a2c2d",
          8,
        );
    works.nav.addObstacle(cart, 1.3);
  }
}

export function addAirbaseGround(works: Works) {
  mainGate(works);
  oldGate(works);
  munitions(works);
  vault(
    works,
    "gh-v1622",
    [
      [-1457.5, -20292],
      [-1482, -20335],
      [-1524, -20310.7],
      [-1499.3, -20268.6],
    ],
    4.6,
    "#c3c7ad",
    true,
  );
  vault(
    works,
    "gh-v2447",
    [
      [-1511.8, -20387.9],
      [-1536.6, -20431.7],
      [-1577, -20405],
      [-1553, -20363],
    ],
    4.6,
    "#c9cfc2",
    true,
  );
  vault(
    works,
    "gh-v711",
    [
      [-1180.4, -19798.5],
      [-1206, -19782.4],
      [-1234.6, -19832],
      [-1207.7, -19845.5],
    ],
    2.6,
    "#8fa08a",
    true,
  );
  sawtooth(works);
  apron(works);
  for (const { p, heading } of SHOWN) {
    const m = new Prop(works.at(p), p, heading, "detail");
    for (const z of [-5, -2, 1, 4, 6]) works.nav.addObstacle(m.spot(0, z), 1.6);
    for (const [x, z] of [
      [0, 4.6],
      [-1.6, -1],
      [1.6, -1],
    ])
      m.box(x, 0, z, 1.6, 0.35, 2, WHITE);
  }
}
