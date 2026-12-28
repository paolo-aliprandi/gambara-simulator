import * as THREE from "three";
import { hippedRoof, Wall } from "./buildings";
import type { Point } from "./geo";
import type { V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { At } from "./street";
import { elevation } from "./terrain";
import { grana, painted, RIND } from "./textures";

/**
 * Caseificio Scala, on the road to Gambara: the house after the photo on the
 * dairy's website, the giant wheel and the silos where the orthophoto has them.
 */
export const WHEEL: Point = [2440.6, 1870.2];
/** Towards the road, square to the fence. */
const FACING = 1.388;
const RADIUS = 1.75,
  HALF = 1.1,
  PLINTH = 1.15;
/** Of steel, in the yard and behind the works. */
const SILOS: [p: Point, radius: number, height: number][] = [
  [[2422.5, 1829.9], 1.6, 7.5],
  [[2426.1, 1831], 1.6, 7.5],
  [[2429.2, 1833.2], 1.1, 5.6],
  [[2418.2, 1873], 1.3, 5],
];

const YELLOW = "#efd58a",
  GREY = "#75797f",
  WHITE = "#f1ede2";
/** The surveyed corners, from the north-east one towards the south. */
const NE: Point = [2435.2, 1844.7],
  SE: Point = [2431.5, 1855.8],
  SW: Point = [2422, 1852.7],
  NW: Point = [2425.7, 1841.4];
const EAVES = 8.5;

function house(scene: THREE.Scene, at: At) {
  const layers = at(NE);
  hippedRoof([NE, SE, SW, NW, NE], EAVES, -0.5, 2.1, layers, {
    wall: YELLOW,
    roof: "#9c5f47",
    brick: false,
  });
  // Towards the road, and towards the yard with the gate.
  const front = new Wall(NE, SE, layers),
    side = new Wall(SE, SW, layers);
  for (const w of [front, side]) {
    const L = w.length;
    w.slab([-0.05, L + 0.05, -0.5, 0.95], 0.05, GREY, "plain");
    w.slab([-0.05, L + 0.05, 3.65, 3.75], 0.05, "#d8bd76", "plain");
    w.slab([-0.3, L + 0.3, EAVES - 0.3, EAVES], 0.35, WHITE, "plain");
    for (const t of [L * 0.17, L / 2, L * 0.83]) {
      if (w === side || t !== L / 2)
        w.opening("closed", t, 1.1, 1.35, 2, 1, 0.07);
      w.opening("closed", t, 4.15, 1.25, 1.95, 1, 0.07);
      w.opening("attic", t, 7.2, 0.95, 0.85, 0, 0.07);
    }
  }
  const L = front.length;
  const [ax, , az] = front.at(L / 2, 0, 0);
  const door = new Prop(
    layers,
    [ax, az],
    Math.atan2(SE[1] - NE[1], NE[0] - SE[0]),
  );
  const arched = (half: number, spring: number, out: number, color: string) =>
    door.slab(
      [
        [-half, 0],
        [half, 0],
        ...Array.from({ length: 13 }, (_, i): [number, number] => [
          Math.cos((i / 12) * Math.PI) * half,
          spring + Math.sin((i / 12) * Math.PI) * half,
        ]),
      ],
      0,
      out,
      color,
    );
  arched(0.85, 2.15, 0.09, WHITE);
  arched(0.68, 2.15, 0.12, "#6b4029");
  door.box(0, 0, 0.12, 0.04, 2.8, 0.02, "#3f2519");

  // In world coordinates, so that it breaks along with the wall.
  const [x, , z] = front.at(L / 2, 0.06, 0);
  const word = new THREE.PlaneGeometry(8.2, 0.82)
    .toNonIndexed()
    .rotateY(Math.atan2(SE[1] - NE[1], NE[0] - SE[0]))
    .translate(x, elevation(NE) + 6.65, z);
  const lettering = new THREE.Mesh(
    word,
    new THREE.MeshLambertMaterial({
      map: painted("CASEIFICIO·SCALA", "#37373a"),
      transparent: true,
      depthWrite: false,
    }),
  );
  lettering.matrixAutoUpdate = false;
  lettering.userData.breakable = true;
  scene.add(lettering);
  // Little shrine and drainpipe by the corner.
  front.slab([L - 0.95, L - 0.45, 4.5, 5.6], 0.22, "#8a4a34");
  front.slab([L - 0.84, L - 0.56, 4.65, 5.4], 0.24, "#3a2a22");
  front.slab([L - 1.05, L - 0.35, 5.6, 5.72], 0.32, "#6d3a2a");
  side.slab([0.25, 0.38, 0, EAVES - 0.3], 0.14, "#5a4636");
}

function wheel(scene: THREE.Scene, at: At, nav: Navigation) {
  const ground = elevation(WHEEL);
  const m = new Prop(at(WHEEL), WHEEL, FACING);
  m.box(0, -0.3, 0, 3, 0.3 + PLINTH, 2.4, "#b9b4a8");
  for (const [a, b, high] of [
    [-1.4, -0.6, -1.4],
    [0.6, 1.4, 1.4],
  ])
    m.slab(
      [
        [a, PLINTH],
        [b, PLINTH],
        [high, PLINTH + 0.75],
      ],
      -HALF * 0.8,
      HALF * 0.8,
      "#7a5a3c",
    );
  const position: number[] = [],
    uv: number[] = [];
  const N = 40;
  // Across the rind, which bulges, from the back to the front.
  const rings = [-1, -0.9, -0.45, 0, 0.45, 0.9, 1].map((k) => ({
    z: k * HALF,
    r: Math.abs(k) === 1 ? RADIUS - 0.16 : RADIUS - 0.1 * k * k,
  }));
  const point = (angle: number, r: number, z: number): V3 => {
    const [x, , y] = m.at([Math.sin(angle) * r, 0, z]);
    return [x, ground + PLINTH + RADIUS + Math.cos(angle) * r, y];
  };
  const add = (p: V3, u: number, v: number) => {
    position.push(...p);
    uv.push(u, v);
  };
  for (let i = 0; i < N; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / N) * Math.PI * 2);
    for (let j = 1; j < rings.length; j++) {
      const [p, q] = [rings[j - 1], rings[j]];
      const v = (z: number) => 1 - RIND * (0.5 + z / HALF / 2);
      const quad = [
        [a, q],
        [b, q],
        [b, p],
        [a, p],
      ] as const;
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [angle, { r, z }] = quad[k];
        add(point(angle, r, z), angle / Math.PI / 2, v(z));
      }
    }
    // Both faces lie side by side under the rind.
    for (const k of [-1, 1]) {
      const { r, z } = rings[k < 0 ? 0 : rings.length - 1];
      const on = (angle: number, r: number) =>
        add(
          point(angle, r, z),
          0.125 + (k * Math.sin(angle) * r) / RADIUS / 8,
          0.25 + (Math.cos(angle) * r) / RADIUS / 4,
        );
      on(0, 0);
      on(k > 0 ? b : a, r);
      on(k > 0 ? a : b, r);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(position, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ map: grana() }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.userData.breakable = true;
  scene.add(mesh);
  nav.addObstacle(WHEEL, 1.6);
}

export function addDairy(scene: THREE.Scene, at: At, nav: Navigation) {
  house(scene, at);
  wheel(scene, at, nav);
  for (const [p, r, height] of SILOS) {
    const m = new Prop(at(p), p, 0);
    m.bar([0, -0.3, 0], [0, height, 0], r, r, "#c3cacd", 14);
    m.bar([0, height, 0], [0, height + 0.6, 0], r, 0.2, "#dde2e3", 14);
    for (const k of [0.33, 0.66])
      m.bar(
        [0, height * k, 0],
        [0, height * k + 0.08, 0],
        r + 0.04,
        r + 0.04,
        "#98a1a5",
        14,
      );
    nav.addObstacle(p, r);
  }
}
