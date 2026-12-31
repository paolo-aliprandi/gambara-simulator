import * as THREE from "three";
import type { Point } from "./geo";
import type { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { shrub, trimmed, type At } from "./street";
import { elevation } from "./terrain";

type Paving = { asphalt: MeshBuilder };
const AVIS: Point = [-163.3, 184.2];
export const BREDA: Point = [640.2, 50.3];
export const inFountain = (p: Point) =>
  [AVIS, BREDA].some((f) => Math.hypot(p[0] - f[0], p[1] - f[1]) < 6);

const around = ([x, z]: Point, r: number, a: number): Point => [
  x + Math.sin(a) * r,
  z + Math.cos(a) * r,
];
const TURN = Math.PI * 2;
function rounds(paving: Paving, p: Point, rings: [number, string][]) {
  for (const [r, color] of rings)
    paving.asphalt.cap(
      [
        Array.from({ length: 33 }, (_, i) =>
          around(p, r, ((i % 32) / 32) * TURN),
        ),
      ],
      0,
      color,
    );
}

/** Where drop i of a fountain is, from its middle: [out, up, angle]. */
type Drop = (seconds: number, i: number) => [number, number, number];
export function spray(scene: THREE.Scene, p: Point, count: number, drop: Drop) {
  const drops = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.07, 0.14, 0.07),
    new THREE.MeshBasicMaterial({
      color: "#dff1f5",
      transparent: true,
      opacity: 0.8,
    }),
    count,
  );
  drops.userData.lively = true;
  drops.frustumCulled = false;
  scene.add(drops);
  const matrix = new THREE.Matrix4();
  const lift = elevation(p);
  return (seconds: number, viewer: Point) => {
    drops.visible = Math.hypot(viewer[0] - p[0], viewer[1] - p[1]) < 160;
    if (!drops.visible) return;
    for (let i = 0; i < count; i++) {
      const [r, y, a] = drop(seconds, i);
      const [x, z] = around(p, r, a);
      drops.setMatrixAt(i, matrix.setPosition(x, lift + y, z));
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}

/** Paved round with the stone fountain in the park next to Piazza Avis. */
function avis(at: At, nav: Navigation, paving: Paving, scene: THREE.Scene) {
  rounds(paving, AVIS, [
    [5.5, "#cfc3ad"],
    [5.2, "#e6d6bd"],
    [4, "#dcb9a0"],
    [3.6, "#e6d6bd"],
  ]);
  const lift = elevation(AVIS);
  const m = new Prop(at(AVIS, lift), AVIS, 0.3);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TURN;
    const p = around(AVIS, 2.35, a);
    new Prop(at(p, lift), p, a).box(
      0,
      -0.1,
      0,
      0.86,
      0.6,
      0.4,
      i % 2 ? "#b5b1a6" : "#aaa69b",
      0.03,
    );
  }
  m.bar([0, 0, 0], [0, 0.32, 0], 2.2, 2.2, "#6fa5b0", 20);
  // Rough grey blocks, leaning together.
  m.box(0, 0.2, 0, 1.3, 0.6, 1.1, "#8f8d86", 0.12);
  m.box(-0.25, 0.7, 0, 0.55, 1.9, 0.6, "#9c9a93", 0.1);
  m.box(0.33, 0.7, 0.1, 0.45, 1.35, 0.5, "#86847d", 0.08);
  m.box(-0.05, 2.45, 0, 0.95, 0.28, 0.6, "#a5a39b", 0.06);
  nav.addObstacle(AVIS, 2.6);
  return spray(scene, AVIS, 60, (seconds, i) => {
    const k = (seconds * 0.9 + i / 60 + (i % 10) * 0.13) % 1;
    return [
      0.25 + k * 1.55,
      2.7 + k * 1.5 - k * k * 3.85,
      ((i % 10) / 10) * TURN,
    ];
  });
}

/** Low hedges along the limes of the avenue, open where the paths come in. */
export const HEDGES: [Point, Point][] = [
  [
    [685.2, 65.2],
    [687.2, 73],
  ],
  [
    [688.5, 77.6],
    [694, 100],
  ],
  [
    [695.4, 105.6],
    [705.9, 148],
  ],
  [
    [687.6, 160.2],
    [693.2, 158.7],
  ],
];
const ORANGE = "#e39a3b",
  RED = "#c8402f",
  STEEL = "#7d8386";

function bench(at: At, nav: Navigation, p: Point, heading: number, c: string) {
  const m = new Prop(at(p), p, heading, "detail");
  m.box(0, 0.4, 0, 1.6, 0.06, 0.42, c);
  m.box(0, 0.6, -0.24, 1.6, 0.3, 0.05, c);
  for (const x of [-0.65, 0.65]) {
    m.box(x, 0, 0, 0.06, 0.4, 0.4, STEEL);
    m.box(x, 0.4, -0.27, 0.06, 0.5, 0.05, STEEL);
  }
  nav.addObstacle(p, 0.5);
}

/** Tower with a slide, swings and a springer. */
function playground(at: At, nav: Navigation) {
  const p: Point = [652, 87];
  const m = new Prop(at(p), p, 2.6, "detail");
  for (const x of [-0.7, 0.7])
    for (const z of [-0.7, 0.7]) m.box(x, 0, z, 0.12, 2.5, 0.12, "#3c6fb0");
  m.box(0, 1.1, 0, 1.5, 0.1, 1.5, ORANGE);
  for (const x of [-0.72, 0.72]) m.box(x, 1.2, 0, 0.06, 0.6, 1.3, RED);
  m.box(0, 2.45, 0, 1.7, 0.7, 1.7, "#e8bf35", 0.7);
  // The chute comes down in steps, as smooth as it needs to be.
  for (let k = 0; k < 8; k++)
    m.box(0, 1.04 - k * 0.13, 0.85 + k * 0.28, 0.6, 0.12, 0.32, RED);
  for (let k = 0; k < 4; k++)
    m.box(0, 0.2 + k * 0.26, -0.85, 1, 0.07, 0.16, "#3c6fb0");
  nav.addObstacle(p, 1.1);
  nav.addObstacle(m.spot(0, 1.9), 0.6);

  const q: Point = [645, 91];
  const s = new Prop(at(q), q, 0.3, "detail");
  for (const x of [-1.7, 1.7]) {
    for (const z of [-0.7, 0.7])
      s.bar([x, 0, z], [x, 2.2, 0], 0.05, 0.05, ORANGE, 6);
    nav.addObstacle(s.spot(x, 0), 0.5);
  }
  s.bar([-1.7, 2.2, 0], [1.7, 2.2, 0], 0.05, 0.05, ORANGE, 6);
  for (const x of [-0.75, 0.75]) {
    for (const u of [-0.2, 0.2]) s.box(x + u, 0.5, 0, 0.02, 1.7, 0.02, STEEL);
    s.box(x, 0.45, 0, 0.48, 0.05, 0.22, "#2f3436");
  }

  const r: Point = [648.5, 86];
  const h = new Prop(at(r), r, 1.2, "detail");
  h.bar([0, 0, 0], [0, 0.4, 0], 0.09, 0.09, STEEL, 6);
  h.box(0, 0.4, 0, 0.22, 0.32, 0.8, RED, 0.02);
  h.box(0, 0.68, 0.34, 0.2, 0.32, 0.28, "#e8bf35", 0.03);
  nav.addObstacle(r, 0.45);
}

/** White round basin, flush with the lawn, with a jet in the middle. */
function breda(at: At, nav: Navigation, paving: Paving, scene: THREE.Scene) {
  paving.asphalt.cap(
    [
      [
        [637.6, 46],
        [639.4, 42],
        [642, 42.6],
        [643, 46.2],
        [637.6, 46],
      ],
    ],
    0,
    "#b79383",
  );
  rounds(paving, BREDA, [
    [5.5, "#d9d5cb"],
    [5, "#c4d6d6"],
  ]);
  const lift = elevation(BREDA);
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TURN;
    const p = around(BREDA, 4.95, a);
    new Prop(at(p, lift), p, a).box(
      0,
      -0.3,
      0,
      1.14,
      0.58,
      0.34,
      i % 2 ? "#f2f0ea" : "#e9e6de",
      0.02,
    );
  }
  const m = new Prop(at(BREDA, lift), BREDA, 0);
  m.bar([0, -0.2, 0], [0, 0.16, 0], 4.85, 4.85, "#8fc3cc", 28);
  m.bar([0, 0, 0], [0, 0.34, 0], 0.5, 0.4, "#4d5254", 10);
  nav.addObstacle(BREDA, 5.15);

  for (const [a, b] of HEDGES) trimmed(at, nav, a, b, 0.75);
  shrub(at, [650.5, 37.5], 1.2);
  shrub(at, [694, 161.5], 0.9);
  bench(at, nav, [646.8, 46.2], Math.atan2(-6.6, 4.1), RED);
  for (const [p, heading] of [
    [[634.2, 56.6], 2.4],
    [[648, 57.4], -2.3],
    [[661, 58], -2.2],
    [[668, 68], -2.6],
    [[675, 84.5], 3.4],
  ] as [Point, number][])
    bench(at, nav, p, heading, ORANGE);
  playground(at, nav);

  // A tall jet, with eight lower ones leaning out around it.
  return spray(scene, BREDA, 110, (seconds, i) => {
    if (i < 30) {
      const k = (seconds * 0.8 + i / 30) % 1;
      return [0.05 + k * 0.4, 0.35 + 11 * k * (1 - k), i * 2.4];
    }
    const k = (seconds * 0.8 + i / 80) % 1;
    return [0.4 + k * 2.6, 0.3 + 5.2 * k * (1 - k), ((i % 8) / 8) * TURN];
  });
}

export function addParks(
  at: At,
  nav: Navigation,
  paving: Paving,
  scene: THREE.Scene,
) {
  const play = [avis, breda].map((park) => park(at, nav, paving, scene));
  return (seconds: number, viewer: Point) => {
    for (const p of play) p(seconds, viewer);
  };
}
