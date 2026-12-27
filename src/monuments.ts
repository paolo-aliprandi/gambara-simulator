import { FANTE } from "./remodel";
import { Wall, type Layer, type Layers } from "./buildings";
import type { Point } from "./geo";
import type { V2, V3 } from "./mesh";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { elevation } from "./terrain";

type At = (p: Point) => Layers;
type Outline = [x: number, y: number][];
const STONE = "#e9e4d6",
  BRICK = "#b9795a",
  BRONZE = "#4d4a40";
export { BRONZE };

/** Something standing at `origin`: x to its left, y up, z out of its front. */
export class Prop {
  private x: Point;
  private z: Point;
  constructor(
    private layers: Layers,
    private origin: Point,
    heading: number,
    private layer: Layer = "plain",
  ) {
    this.z = [Math.sin(heading), Math.cos(heading)];
    this.x = [this.z[1], -this.z[0]];
  }
  spot(x: number, z: number): Point {
    return [
      this.origin[0] + this.x[0] * x + this.z[0] * z,
      this.origin[1] + this.x[1] * x + this.z[1] * z,
    ];
  }
  at([x, y, z]: V3): V3 {
    const p = this.spot(x, z);
    return [p[0], y, p[1]];
  }
  private face(p: V3[], color: string, layer = this.layer) {
    const textured = layer === "brick" || layer === "plaster";
    // Bricks follow whichever plane the face lies in.
    const flat = Math.max(...p.map((v) => v[1])) - p[0][1] < 1e-6;
    const side = Math.max(...p.map((v) => Math.abs(v[0] - p[0][0]))) < 0.01;
    const uv = p.map((v): V2 => [
      (side ? v[2] : v[0]) / 1.7,
      (flat ? v[2] : v[1]) / 1.7,
    ]);
    for (let i = 2; i < p.length; i++)
      this.layers[layer].tri(
        this.at(p[0]),
        this.at(p[i - 1]),
        this.at(p[i]),
        color,
        textured ? [uv[0], uv[i - 1], uv[i]] : undefined,
      );
  }
  /** Centred on x and z, standing on y. */
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    taper = 0,
    layer = this.layer,
  ) {
    const lo = (sx: number, sz: number): V3 => [
      x + (sx * w) / 2,
      y,
      z + (sz * d) / 2,
    ];
    const hi = (sx: number, sz: number): V3 => [
      x + sx * (w / 2 - taper),
      y + h,
      z + sz * (d / 2 - taper),
    ];
    const corners: [number, number][] = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ];
    corners.forEach((c, i) => {
      const n = corners[(i + 1) % 4];
      this.face([lo(...c), lo(...n), hi(...n), hi(...c)], color, layer);
    });
    this.face(
      corners.map((c) => hi(...c)),
      color,
      layer,
    );
  }
  /** Straight-sided outline between two depths; counter-clockwise, convex. */
  slab(outline: Outline, z0: number, z1: number, color: string) {
    this.face(
      outline.map(([x, y]) => [x, y, z1]),
      color,
    );
    this.face(
      [...outline].reverse().map(([x, y]) => [x, y, z0]),
      color,
    );
    outline.forEach(([x, y], i) => {
      const [u, v] = outline[(i + 1) % outline.length];
      this.face(
        [
          [x, y, z1],
          [x, y, z0],
          [u, v, z0],
          [u, v, z1],
        ],
        color,
      );
    });
  }
  /** Round bar between two points: columns, wheels, barrels and poles. */
  bar(a: V3, b: V3, r0: number, r1: number, color: string, n = 10) {
    const d = b.map((v, i) => v - a[i]) as V3;
    const l = Math.hypot(...d);
    const [dx, dy, dz] = d.map((v) => v / l);
    const h = Math.hypot(dx, dz);
    const u: V3 = h < 0.01 ? [1, 0, 0] : [dz / h, 0, -dx / h];
    const v: V3 = [
      dy * u[2] - dz * u[1],
      dz * u[0] - dx * u[2],
      dx * u[1] - dy * u[0],
    ];
    const ring = (c: V3, r: number) =>
      Array.from({ length: n }, (_, i): V3 => {
        const s = Math.sin((i / n) * Math.PI * 2) * r,
          k = Math.cos((i / n) * Math.PI * 2) * r;
        return [0, 1, 2].map((j) => c[j] + u[j] * k + v[j] * s) as V3;
      });
    const p = ring(a, r0),
      q = ring(b, r1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.face([p[i], p[j], q[j], q[i]], color);
    }
    this.face([...p].reverse(), color);
    this.face(q, color);
  }
  ball(x: number, y: number, z: number, r: number, color: string) {
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      const [s, e] = [i, i + 1].map((k) => (k / steps) * Math.PI);
      this.bar(
        [x, y - Math.cos(s) * r, z],
        [x, y - Math.cos(e) * r, z],
        Math.sin(s) * r,
        Math.sin(e) * r,
        color,
        8,
      );
    }
  }
  flag(x: number, z: number, height: number) {
    this.bar([x, 0, z], [x, height, z], 0.06, 0.04, "#d8d5cc", 6);
    ["#2f8f4a", "#f2f2ee", "#c23b35"].forEach((c, i) => {
      const [a, b] = [x + 0.05 + i * 0.5, x + 0.55 + i * 0.5];
      const sway = (k: number) => z + Math.sin(k * 2) * 0.14;
      const q: V3[] = [
        [a, height - 1.15 - i * 0.05, sway(a - x)],
        [b, height - 1.2 - i * 0.05, sway(b - x)],
        [b, height - 0.2 - i * 0.05, sway(b - x)],
        [a, height - 0.15 - i * 0.05, sway(a - x)],
      ];
      this.face(q, c);
      this.face([...q].reverse(), c);
    });
  }
  /** Soldier with a rifle; a plume makes him a bersagliere. */
  soldier(y: number, s: number, color: string, stride: number, plume = false) {
    const box = (
      x: number,
      h: number,
      z: number,
      w: number,
      t: number,
      d: number,
    ) => this.box(x * s, y + h * s, z * s, w * s, t * s, d * s, color);
    for (const k of [-1, 1])
      this.bar(
        [k * 0.13 * s, y, k * stride * s],
        [k * 0.1 * s, y + 0.9 * s, 0],
        0.1 * s,
        0.13 * s,
        color,
        6,
      );
    box(0, 0.86, 0.03, 0.46, 0.64, 0.28);
    this.ball(0, y + 1.66 * s, 0.05 * s, 0.15 * s, color);
    this.bar(
      [0, y + 1.7 * s, 0.05 * s],
      [0, y + 1.86 * s, 0.05 * s],
      0.23 * s,
      0.12 * s,
      color,
      8,
    );
    for (const k of [-1, 1])
      this.bar(
        [k * 0.29 * s, y + 1.42 * s, 0],
        [k * 0.18 * s, y + 1.05 * s, 0.32 * s],
        0.08 * s,
        0.06 * s,
        color,
        6,
      );
    this.bar(
      [-0.35 * s, y + 0.8 * s, 0.34 * s],
      [0.42 * s, y + 1.7 * s, 0.34 * s],
      0.04 * s,
      0.025 * s,
      color,
      5,
    );
    if (plume) this.ball(0.24 * s, y + 1.82 * s, -0.02 * s, 0.17 * s, color);
  }
  /** Wall pierced by a round arch; steps approximate the curve. */
  arch(
    half: number,
    opening: number,
    spring: number,
    top: number,
    z0: number,
    z1: number,
    color: string,
  ) {
    for (const k of [-1, 1]) {
      const [a, b] = k < 0 ? [-half, -opening] : [opening, half];
      this.slab(
        [
          [a, 0],
          [b, 0],
          [b, top],
          [a, top],
        ],
        z0,
        z1,
        color,
      );
    }
    const n = 10;
    const edge = (i: number): [number, number] => {
      const w = Math.PI - (i / n) * Math.PI;
      return [Math.cos(w) * opening, spring + Math.sin(w) * opening];
    };
    for (let i = 0; i < n; i++) {
      const [p, q] = [edge(i), edge(i + 1)];
      this.slab([p, q, [q[0], top], [p[0], top]], z0, z1, color);
    }
  }
}

/** The nearest stretch of road, and the heading that faces it. */
function toRoad(p: Point, nav: Navigation) {
  let best = Infinity,
    heading = 0;
  for (let k = 0; k < 24; k++) {
    const a = (k * Math.PI) / 12;
    for (let d = 1; d < 40 && d < best; d += 0.5)
      if (
        nav.roadClearance([p[0] + Math.sin(a) * d, p[1] + Math.cos(a) * d]) < 0
      ) {
        best = d;
        heading = a;
      }
  }
  return { heading, distance: best };
}

/** Roadside aedicule with the Madonna in a blue niche. */
export function shrine(p: Point, at: At, nav: Navigation) {
  const { heading } = toRoad(p, nav);
  let spot = p;
  const room = (q: Point) => nav.roadClearance(q) > 1.6 && nav.isFree(q, 1);
  for (let d = 0; d < 12 && !room(spot); d += 0.5)
    spot = [p[0] - Math.sin(heading) * d, p[1] - Math.cos(heading) * d];
  if (!room(spot)) return;
  const m = new Prop(at(spot), spot, heading);
  m.box(0, 0, 0, 2.1, 0.25, 1.7, "#cbc3b2");
  m.box(0, 0.25, -0.55, 1.7, 2.35, 0.3, "#8fb4d6");
  m.arch(0.85, 0.5, 1.75, 2.6, -0.4, 0.5, "#efe3c4");
  m.box(0, 0.25, 0.05, 1, 0.8, 0.8, "#efe3c4");
  for (const k of [-1, 1])
    m.slab(
      k < 0
        ? [
            [-1.1, 2.5],
            [0, 3.15],
            [0, 3.3],
            [-1.1, 2.65],
          ]
        : [
            [1.1, 2.5],
            [1.1, 2.65],
            [0, 3.3],
            [0, 3.15],
          ],
      -0.8,
      0.7,
      "#b0603f",
    );
  m.slab(
    [
      [-0.85, 2.6],
      [0.85, 2.6],
      [0, 3.15],
    ],
    -0.68,
    0.5,
    "#efe3c4",
  );
  m.bar([0, 1.05, 0], [0, 1.65, 0], 0.17, 0.09, "#f4f1ea", 8);
  m.bar([0, 1.1, -0.03], [0, 1.72, -0.03], 0.2, 0.1, "#4f7fc0", 6);
  m.ball(0, 1.78, 0.03, 0.09, "#eec9a8");
  m.box(0, 3.25, -0.05, 0.06, 0.55, 0.06, "#4a4a48");
  m.box(0, 3.55, -0.05, 0.3, 0.06, 0.06, "#4a4a48");
  for (const k of [-0.3, 0.3]) m.ball(k, 1.13, 0.25, 0.1, "#d2495a");
  nav.addObstacle(spot, 1);
}

function fallen(at: At, nav: Navigation) {
  const p: Point = [531, 22];
  const m = new Prop(at(p), p, Math.PI);
  m.box(0, 0, 0, 4.4, 0.2, 4.4, "#d9d3c4");
  m.box(0, 0.2, 0, 3.4, 0.25, 3.4, STONE);
  m.box(0, 0.45, 0, 1.7, 1.9, 1.7, "#f1ede2");
  for (const x of [-0.95, 0.95])
    for (const z of [-0.95, 0.95])
      m.bar([x, 0.45, z], [x, 2.35, z], 0.15, 0.12, "#f1ede2", 8);
  m.box(0, 2.35, 0, 2.4, 0.25, 2.4, STONE);
  m.box(0, 2.6, 0, 1.1, 5.2, 1.1, "#f1ede2", 0.22);
  m.box(0, 7.8, 0, 0.66, 0.5, 0.66, "#f1ede2", 0.33);
  m.box(0, 1, 0.86, 1, 0.8, 0.06, BRONZE);
  nav.addObstacle(p, 1.8);
  const pole = m.spot(3.4, 0);
  if (nav.isFree(pole, 0.3)) {
    m.flag(3.4, 0, 9);
    nav.addObstacle(pole, 0.1);
  }
}

function fante(at: At, nav: Navigation) {
  const p = FANTE;
  // Looking down the island, towards those who come up Via Marconi.
  const heading = Math.atan2(-0.72, -0.69);
  const m = new Prop(at(p), p, heading);
  // Low ring of stone, open in front.
  const n = 20;
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    if (a < 0.5 || a > Math.PI * 2 - 0.5) continue;
    const [x, z] = [Math.sin(a) * 3.8, Math.cos(a) * 3.8];
    const q = m.spot(x, z);
    const block = new Prop(at(p), q, heading + a);
    block.box(0, -0.1, 0, 1.24, 0.6, 0.42, "#cfc8b8");
    block.box(0, 0.5, 0, 1.28, 0.1, 0.52, "#e6e0d3");
    nav.addObstacle(q, 0.45);
  }
  m.bar([0, 0, 0], [0, 0.12, 0], 2.9, 2.9, "#ddd7ca", 24);
  m.bar([0, 0.12, 0], [0, 0.26, 0], 2.2, 2.2, "#ece7db", 24);
  // Three facets make the curved marble base.
  m.bar([0, 0.26, -0.2], [0, 1.25, -0.2], 1.5, 1.35, "#f0ece1", 16);
  m.bar([0, 0.75, 1.1], [0, 0.75, 1.32], 0.33, 0.33, "#2c2c2b", 14);
  m.box(0, 1.25, -0.8, 1.5, 2.7, 0.14, "#3a3a38");
  m.soldier(1.25, 1.15, BRONZE, 0.18);
  for (const k of [-1, 1]) {
    m.box(k * 1.9, 0.12, 1.3, 0.6, 0.45, 0.6, STONE);
    m.ball(k * 1.9, 0.9, 1.3, 0.36, "#4f7d45");
  }
  m.flag(-1.9, -1.6, 7.5);
  nav.addObstacle(p, 2.1);
}

function bersaglieri(at: At, nav: Navigation) {
  const p: Point = [-135, -226];
  if (!nav.isFree(p, 1)) return;
  const m = new Prop(at(p), p, toRoad(p, nav).heading);
  m.box(0, 0, 0, 2.6, 0.35, 1.7, STONE);
  const red = "#a3263a";
  m.slab(
    [
      [-1.05, 0.35],
      [1.05, 0.35],
      [0.75, 1.1],
      [-0.75, 1.1],
    ],
    -0.35,
    0.35,
    red,
  );
  m.soldier(1.1, 1.05, red, 0.38, true);
  nav.addObstacle(p, 1.2);
  for (const [x, z] of [
    [-2.4, 0.4],
    [2.4, 0.4],
    [-1.7, 1.9],
    [1.7, 1.9],
  ]) {
    if (nav.roadClearance(m.spot(x, z)) < 0.8) continue;
    m.ball(x, 0.35, z, 0.55, "#4f7d45");
  }
  const pole = m.spot(3.2, -1);
  if (nav.isFree(pole, 0.3)) m.flag(3.2, -1, 8);
}

function mills(at: At, nav: Navigation) {
  const p: Point = [1102, 34];
  const m = new Prop(at(p), p, -Math.PI / 2, "brick");
  m.arch(1.9, 1.05, 1.7, 3.4, -0.35, 0.35, BRICK);
  m.slab(
    [
      [-1.9, 3.4],
      [1.9, 3.4],
      [0.9, 4.1],
      [-0.9, 4.1],
    ],
    -0.35,
    0.35,
    BRICK,
  );
  const wheel = new Prop(at(p), p, -Math.PI / 2);
  wheel.box(0, 0, 0, 5.2, 0.2, 2.6, STONE);
  // Millwheel standing in the arch.
  wheel.bar([0, 1.4, -0.12], [0, 1.4, 0.12], 0.95, 0.95, "#b9b2a2", 18);
  wheel.bar([0, 1.4, -0.16], [0, 1.4, 0.16], 0.18, 0.18, "#5c574e", 8);
  nav.addObstacle(p, 2);
}

/** Brick bell tower of Santi Pietro e Paolo, with its clocks and spire. */
function bellTower(at: At) {
  const middle: Point = [492.57, 22.62],
    heading = 0.183,
    half = 2.63,
    top = 23.3;
  const layers = at(middle);
  const m = new Prop(layers, middle, heading);
  m.box(0, -1, 0, half * 2, top + 1, half * 2, BRICK, 0, "brick");
  m.box(0, 13.2, 0, half * 2 + 0.24, 0.3, half * 2 + 0.24, BRICK);
  m.box(0, top - 0.7, 0, half * 2 + 0.3, 0.35, half * 2 + 0.3, BRICK);
  m.box(0, top - 0.35, 0, half * 2 + 0.7, 0.4, half * 2 + 0.7, STONE);
  m.box(0, top, 0, 3.7, 0.9, 3.7, BRICK, 0, "brick");
  m.box(0, top + 0.9, 0, 3.7, 9, 3.7, "#a9694c", 1.8, "brick");
  m.ball(0, top + 10, 0, 0.22, STONE);
  m.bar([0, top + 10, 0], [0, top + 11.3, 0], 0.04, 0.03, "#3c4042", 5);
  /** Round-headed opening `w` wide and `h` tall. */
  const round = (x: number, y: number, w: number, h: number): Outline => [
    [x - w / 2, y],
    [x + w / 2, y],
    ...Array.from({ length: 9 }, (_, i): [number, number] => [
      x + (Math.cos((i * Math.PI) / 8) * w) / 2,
      y + h - w / 2 + (Math.sin((i * Math.PI) / 8) * w) / 2,
    ]),
  ];
  for (let i = 0; i < 4; i++) {
    const side = new Prop(layers, middle, heading + (i * Math.PI) / 2);
    const front = half + 0.02;
    side.slab(round(0, 18.1, 3.3, 3.9), front, front + 0.1, "#95583f");
    for (const x of [-0.72, 0.72])
      side.slab(round(x, 18.1, 1.15, 2.7), front, front + 0.14, "#2a2420");
    side.slab(round(0, 21, 0.5, 0.5), front, front + 0.14, "#2a2420");
    side.box(0, 17.8, front, 3.6, 0.3, 0.4, STONE);
    side.box(0, 14.3, front, 2.6, 2.6, 0.16, "#f4f1e8");
    for (let k = 0; k < 12; k++) {
      const [s, c] = [Math.sin((k * Math.PI) / 6), Math.cos((k * Math.PI) / 6)];
      side.box(s, 15.5 + c, front + 0.09, 0.13, 0.2, 0.04, "#2b2b2b");
    }
    // Ten past ten.
    const z = front + 0.12;
    side.bar([0, 15.6, z], [-0.5, 15.92, z], 0.05, 0.03, "#2b2b2b", 5);
    side.bar([0, 15.6, z], [0.76, 16.05, z], 0.04, 0.02, "#2b2b2b", 5);
    for (const y of [4.5, 9]) side.box(0, y, front, 0.35, 1.1, 0.05, "#2a2420");
    for (const x of [-1, 0, 1])
      side.bar(
        [x * half, top, half + 0.1],
        [x * half, top + 0.9, half + 0.1],
        0.03,
        0.03,
        "#3c4042",
        5,
      );
    side.bar(
      [-half, top + 0.9, half + 0.1],
      [half, top + 0.9, half + 0.1],
      0.03,
      0.03,
      "#3c4042",
      5,
    );
  }
}
/** Brick gateway into Corvione, between two round turrets. */
function corvione(at: At) {
  const p: Point = [2787.9, -1806.45];
  const layers = at(p);
  const m = new Prop(layers, p, -Math.PI / 2, "brick");
  const wall = "#a8694c";
  // Facing west: x grows towards the south.
  m.arch(3.1, 2.25, 3.4, 7, -1, 1, wall);
  for (const [a, b] of [
    [-4.75, -3.1],
    [3.1, 4.2],
  ])
    m.slab(
      [
        [a, 0],
        [b, 0],
        [b, 4.6],
        [a, 4.6],
      ],
      -0.85,
      0.85,
      wall,
    );
  const rows: [number, number, number][] = [
    [-2.65, 7, 0.9],
    [-1.6, 7, 0.7],
    [1.6, 7, 0.7],
    [2.65, 7, 0.9],
    [-4.3, 4.6, 0.8],
    [3.7, 4.6, 0.8],
  ];
  for (const [x, y, w] of rows) m.box(x, y, 0, w, 0.7, 1.7, wall);
  m.box(0, 7, 0, 2.2, 0.8, 1.8, wall);
  m.box(0, 7.8, 0, 1.2, 0.7, 1.7, wall);
  const trim = new Prop(layers, p, -Math.PI / 2);
  for (const y of [6.7, 5.75]) trim.box(0, y, 0, 6.4, 0.14, 2.2, "#cfa184");
  for (const z of [-1.04, 1.04]) {
    // Star above the arch, and the small doors beside it.
    trim.box(0, 7.2, z * 0.93, 0.62, 0.62, 0.12, "#e6d8bd");
    trim.slab(
      [
        [0, 6.98],
        [0.44, 7.51],
        [0, 8.04],
        [-0.44, 7.51],
      ],
      z - 0.09,
      z + 0.09,
      "#e6d8bd",
    );
    trim.box(-3.9, 0, z * 0.84, 0.9, 2.2, 0.1, "#5a4334");
    trim.box(3.65, 0, z * 0.84, 0.8, 2.2, 0.1, "#5a4334");
  }
  for (const q of [
    [2787, -1801],
    [2786.5, -1811.8],
  ] as Point[]) {
    const t = new Prop(at(q), q, 0, "brick");
    t.bar([0, 0, 0], [0, 3.6, 0], 1.6, 1.6, wall, 14);
    const cap = new Prop(at(q), q, 0);
    cap.bar([0, 3.6, 0], [0, 3.8, 0], 1.8, 1.8, "#cfa184", 14);
    cap.bar([0, 3.8, 0], [0, 5.3, 0], 1.8, 0.05, "#b0603f", 14);
  }
  // Clock faces of the white tower.
  const tower = new Prop(at([2789.5, -1815.2]), [2789.5, -1815.2], 0);
  for (const [a, b] of [
    [-2.62, -2.5],
    [2.5, 2.62],
  ]) {
    tower.bar([a, 10.4, 0], [b, 10.4, 0], 0.95, 0.95, "#b0603f", 18);
    const out = a < 0 ? a - 0.03 : b + 0.03;
    tower.bar(
      a < 0 ? [out, 10.4, 0] : [b - 0.02, 10.4, 0],
      a < 0 ? [a + 0.02, 10.4, 0] : [out, 10.4, 0],
      0.7,
      0.7,
      "#f3efe2",
      18,
    );
    const hand = a < 0 ? out - 0.02 : out + 0.02;
    tower.box(hand, 10.4, 0, 0.03, 0.55, 0.07, "#2c2c2b");
    tower.box(hand, 10.37, 0.2, 0.03, 0.07, 0.42, "#2c2c2b");
  }
}

/** Closing wing of the castle, with its great arched gate. */
function castle(at: At) {
  const w = new Wall([624.1, -101.2], [621.7, -107.8], at([621, -104.5]));
  const p = w.point(w.length / 2, 0.02);
  const heading = Math.atan2(w.dir[1], -w.dir[0]);
  const m = new Prop(at(w.point(w.length / 2, 1)), p, heading, "brick");
  m.arch(2.35, 1.75, 2.5, 4.9, -0.1, 0.22, "#a5664a");
  const door = new Prop(at(w.point(w.length / 2, 1)), p, heading);
  door.box(0, 0, 0.02, 3.5, 4.3, 0.12, "#5b3f2c");
  for (let x = -1.5; x < 1.7; x += 0.5)
    door.box(x, 0, 0.05, 0.05, 4.2, 0.12, "#3e2b1f");
  door.box(0, 4.85, 0.1, 5, 0.18, 0.4, STONE);
}

/** Cartoleria Raffaele: grey arcaded shop front with the newspaper awning. */
export const RAFFAELE = {
  a: [162.7, 380.6] as Point,
  b: [170.7, 377.5] as Point,
};
function raffaele(at: At, nav: Navigation, signs: Signs) {
  const { a, b } = RAFFAELE;
  const door: Point = [166.2, 378.4];
  const layers = at(door);
  const lift = elevation(door);
  const w = new Wall(a, b, layers),
    L = w.length;
  w.panel("detail", [0, L, 0, 3.15], 0.05, "#77767a");
  w.slab([-0.05, L + 0.05, 3.15, 3.42], 0.16, "#f1eee6");
  const bay = (L - 0.8) / 3;
  for (let i = 0; i < 3; i++) {
    const t = 0.4 + bay * (i + 0.5);
    w.opening("shop", t, 0, bay - 0.55, 2.2, 1, 0.08);
    // Arched head above each shop window.
    const r = (bay - 0.55) / 2;
    for (let k = 0; k < 8; k++) {
      const [p, q] = [k, k + 1].map((n) => (n / 8) * Math.PI);
      layers.detail.tri(
        w.at(t + Math.cos(p) * r, 0.08, 2.2 + Math.sin(p) * 0.62),
        w.at(t, 0.08, 2.2),
        w.at(t + Math.cos(q) * r, 0.08, 2.2 + Math.sin(q) * 0.62),
        "#4a6472",
      );
    }
  }
  signs.add(
    "CARTOLERIA RAFFAELE",
    w,
    L / 2,
    3.5,
    5,
    lift,
    "#5b3f2c",
    0.12,
    0.5,
  );
  const [t0, t1] = [0.5, L - 0.5];
  const q = [
    w.at(t1, 1.25, 2.55),
    w.at(t0, 1.25, 2.55),
    w.at(t0, 0.1, 3.1),
    w.at(t1, 0.1, 3.1),
  ] as const;
  layers.detail.quad(q[0], q[1], q[2], q[3], "#f6e58d");
  layers.detail.quad(q[3], q[2], q[1], q[0], "#d9c86f");
  w.panel("detail", [t0, t1, 2.2, 2.55], 1.25, "#f6e58d");
  signs.add(
    "GIORNALE DI BRESCIA",
    w,
    L / 2,
    2.21,
    4.4,
    lift,
    "#f6e58d",
    1.27,
    0.33,
    "#1c1c1a",
  );
  const front = new Prop(
    at(door),
    w.point(0, 0),
    Math.atan2(w.dir[1], -w.dir[0]),
  );
  // The prop's x runs against the wall, so offsets along it are negative.
  const beside: [number, () => void][] = [
    [
      0.55,
      () => {
        front.box(-0.55, 0, 0.5, 0.85, 1.85, 0.7, "#c9302c");
        front.box(-0.55, 0.75, 0.87, 0.6, 0.9, 0.04, "#26343c");
      },
    ],
    [
      L - 0.7,
      () => {
        front.box(-(L - 0.7), 0, 0.55, 1.1, 0.5, 0.6, STONE);
        for (const [i, c] of ["#c8435a", "#4f7d45", "#e2a0ad"].entries())
          front.ball(-(L - 1.05 + i * 0.35), 0.68, 0.55, 0.24, c);
      },
    ],
  ];
  for (const [t, draw] of beside) {
    draw();
    nav.addObstacle(w.point(t, 0.5), 0.45);
  }
}

export const SHRINES: Point[] = [
  [-403, 33],
  [529, 973],
];
/** Monuments and shrines, shaped by eye after street-level views. */
export function addMonuments(at: At, nav: Navigation, signs: Signs) {
  castle(at);
  raffaele(at, nav, signs);
  fallen(at, nav);
  fante(at, nav);
  bersaglieri(at, nav);
  mills(at, nav);
  corvione(at);
  bellTower(at);
  for (const p of SHRINES) shrine(p, at, nav);
}
