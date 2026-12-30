import * as THREE from "three";
import type { Layers } from "./buildings";
import type { Point } from "./geo";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Edge, RoadGraph } from "./roads";
import { elevation } from "./terrain";

export type Light = "green" | "yellow" | "red";
type Road = "cross" | "main";
const GREEN = 14,
  YELLOW = 3,
  CLEAR = 2;
const HALF = GREEN + YELLOW + CLEAR;

export function light(road: Road, seconds: number): Light {
  const t = (seconds + (road === "main" ? 0 : HALF)) % (HALF * 2);
  return t < GREEN ? "green" : t < GREEN + YELLOW ? "yellow" : "red";
}
/** Which of the two roads runs along this direction. */
export const roadAlong = ([x, z]: Point): Road =>
  Math.abs(x) > Math.abs(z) ? "main" : "cross";

type Arm = {
  out: Point;
  half: number;
  road: Road;
  /** Where drivers wait, measured from the middle of the junction. */
  stop: number;
};
type Junction = {
  p: Point;
  arms: Arm[];
  /** The road whose lights also hang over the lane. */
  masts: Road;
};
const junction = (
  p: Point,
  arms: [to: Point, width: number, stop: number][],
  masts: Road = "main",
): Junction => ({
  p,
  masts,
  arms: arms.map(([to, width, stop]) => {
    const [x, z] = [to[0] - p[0], to[1] - p[1]];
    const l = Math.hypot(x, z);
    const out: Point = [x / l, z / l];
    return { out, half: width / 2, road: roadAlong(out), stop };
  }),
});
export const JUNCTIONS = [
  // Via Monte Grappa and Via Montello across the SP64
  junction(
    [-148.3, -30],
    [
      [[-163.1, -58.1], 6.6, 9],
      [[-73.4, 102.1], 7, 9],
      [[-55.2, -60.5], 8.6, 9],
      [[-225, -4.9], 8, 9],
    ],
  ),
  // Cadimarco: the roads from Fiesse and from Gambara meet on the way to Asola
  junction(
    [4793.1, 2780.1],
    [
      [[4779.8, 2781.6], 8, 15],
      [[4813.7, 2777.9], 8, 14],
      [[4784, 2744.4], 10, 18],
      [[4813.4, 2849.2], 9, 17],
    ],
  ),
  // Isorella: Via Corvione meets Via Vittorio Emanuele II
  junction(
    [2395.1, -5529.5],
    [
      [[2379.8, -5528.2], 11, 14],
      [[2381.6, -5572.7], 9.6, 14],
      [[2402.2, -5507.8], 7.2, 14],
    ],
    "cross",
  ),
  // The two ends of Ponte Grande, green together along the bridge
  junction(
    [2254.5, -6008.9],
    [
      [[2277, -6021.8], 10.8, 10],
      [[2242.4, -6000.8], 7.6, 17],
      [[2251.2, -6018.8], 9.6, 13.5],
      [[2258.9, -5996.3], 10.4, 16.5],
    ],
    "cross",
  ),
  junction([2279.5, -6020.6], [[[2286.3, -6025.4], 7, 22]]),
];

export type Approach = {
  junction: Point;
  road: Road;
  /** From the end of the edge to the stop line; negative if beyond it. */
  left: number;
};
/** How far ahead of a light drivers take notice, enough to brake gently. */
const SIGHT = 60;
/** The stretches of road that lead to a light, however finely they are cut. */
export function approaches(graph: RoadGraph): Map<Edge, Approach> {
  const found = new Map<Edge, Approach>();
  const middles = JUNCTIONS.map(({ p }) =>
    graph.nodes.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1),
  );
  for (const [i, { p, arms }] of JUNCTIONS.entries()) {
    const middle = middles[i];
    if (middle < 0) continue;
    const queue: { edge: Edge; arm: Arm; left: number }[] = [];
    for (const out of graph.out[middle]) {
      const along = (a: Arm) => a.out[0] * out.dir[0] + a.out[1] * out.dir[1];
      const arm = arms.reduce((a, b) => (along(b) > along(a) ? b : a));
      // Nobody waits where no light looks.
      if (along(arm) < 0.7) continue;
      const last = graph.out[out.to].find((e) => e.to === middle);
      if (last) queue.push({ edge: last, arm, left: -arm.stop });
    }
    // Shortest way first: a street may reach the junction by two arms.
    while (queue.length) {
      queue.sort((a, b) => b.left - a.left);
      const { edge, arm, left } = queue.pop()!;
      if (!edge.allowed || found.has(edge)) continue;
      found.set(edge, { junction: p, road: arm.road, left });
      const total = left + edge.length;
      if (total > SIGHT || middles.includes(edge.from)) continue;
      for (const back of graph.out[edge.from]) {
        if (back.to === edge.to || back.to === middle) continue;
        const before = graph.out[back.to].find((e) => e.to === edge.from);
        if (before) queue.push({ edge: before, arm, left: total });
      }
    }
  }
  return found;
}
const LAMPS: Record<
  string,
  { color: string; on: (l: Light, o: Light) => boolean }
> = {
  red: { color: "#ff3b2e", on: (l) => l === "red" },
  yellow: { color: "#ffb524", on: (l) => l === "yellow" },
  green: { color: "#35f08a", on: (l) => l === "green" },
  walk: { color: "#35f08a", on: (_, other) => other === "green" },
  wait: { color: "#ff3b2e", on: (_, other) => other !== "green" },
};

export function addSignals(
  scene: THREE.Scene,
  at: (p: Point) => Layers,
  nav: Navigation,
  marks: MeshBuilder,
) {
  const lamps = (["main", "cross"] as Road[]).flatMap((road) =>
    Object.keys(LAMPS).map((name) => ({ road, name, mesh: new MeshBuilder() })),
  );
  const lens = (
    road: Road,
    name: string,
    p: Point,
    heading: number,
    [x, y, z]: [number, number, number],
    r: number,
    ground: number,
  ) => {
    const { mesh } = lamps.find((l) => l.road === road && l.name === name)!;
    mesh.lift = ground;
    const layers = { plain: mesh } as Layers;
    new Prop(layers, p, heading).bar(
      [x, y, z],
      [x, y, z + 0.04],
      r,
      r * 0.92,
      "#ffffff",
      12,
    );
  };
  for (const { p, out, half, road, stop, masts } of JUNCTIONS.flatMap((j) =>
    j.arms.map((a) => ({ ...a, p: j.p, masts: j.masts })),
  )) {
    const right: Point = [out[1], -out[0]];
    const spot = (s: number, d: number): Point => [
      p[0] + right[0] * s + out[0] * d,
      p[1] + right[1] * s + out[1] * d,
    ];
    marks.ribbon(
      [spot(0.15, stop), spot(half - 0.3, stop)],
      0.45,
      "#f1efe8",
      false,
    );
    const heading = Math.atan2(out[0], out[1]);
    // As close to the stop line as the houses allow.
    let base: Point | null = null;
    for (const d of [stop - 0.6, stop - 1.8, stop + 0.8, stop + 2, stop - 3])
      for (const s of [0.7, 0.45, 0.25])
        if (!base && nav.isFree(spot(half + s, d), 0.12))
          base = spot(half + s, d);
    if (!base) continue;
    const ground = elevation(p);
    const layers = at(base);
    for (const b of Object.values(layers)) b.lift = ground;
    const m = new Prop(layers, base, heading);
    const lantern = (x: number, y: number, z: number, big: number) => {
      m.box(x, y, z, 0.36 * big, 1.05 * big, 0.26, "#1f3a2d");
      if (big > 1)
        m.box(
          x,
          y - 0.12,
          z - 0.12,
          0.75 * big,
          1.05 * big + 0.24,
          0.03,
          "#23262a",
        );
      ["green", "yellow", "red"].forEach((name, i) => {
        const h = y + (0.18 + i * 0.345) * big;
        lens(road, name, base!, heading, [x, h, z + 0.13], 0.125 * big, ground);
        m.box(x, h + 0.12 * big, z + 0.21, 0.3 * big, 0.03, 0.18, "#1f3a2d");
      });
    };
    const mast = road === masts;
    m.box(0, -0.2, 0, 0.42, 0.35, 0.42, "#a9a59b");
    m.bar([0, 0, 0], [0, mast ? 5.9 : 3.3, 0], 0.1, 0.075, "#8f9594", 8);
    lantern(0, 2.15, 0.2, 1);
    if (mast) {
      // The arm reaches over the lane, on the left of someone facing out.
      const reach = half * 0.62 + 0.7;
      const side = -1;
      m.bar([0, 5.7, 0], [side * reach, 6, 0], 0.07, 0.05, "#8f9594", 8);
      lantern(side * reach, 4.75, 0.05, 1.15);
    }
    // For people on foot, across this road.
    m.box(0.02, 2.15, -0.25, 0.26, 0.62, 0.22, "#1f3a2d");
    lens(
      road,
      "walk",
      base,
      heading + Math.PI / 2,
      [0.25, 2.31, 0.14],
      0.09,
      ground,
    );
    lens(
      road,
      "wait",
      base,
      heading + Math.PI / 2,
      [0.25, 2.6, 0.14],
      0.09,
      ground,
    );
    nav.addObstacle(base, 0.12);
  }
  const lit = lamps.map(({ road, name, mesh }) => {
    const { color, on } = LAMPS[name];
    const bright = new THREE.Color(color),
      dark = bright.clone().multiplyScalar(0.13);
    const material = new THREE.MeshBasicMaterial({ color: dark });
    const object = new THREE.Mesh(mesh.build(), material);
    object.matrixAutoUpdate = false;
    scene.add(object);
    return { road, on, material, bright, dark };
  });
  return (seconds: number) => {
    const now = {
      main: light("main", seconds),
      cross: light("cross", seconds),
    };
    for (const { road, on, material, bright, dark } of lit)
      material.color.copy(
        on(now[road], now[road === "main" ? "cross" : "main"]) ? bright : dark,
      );
  };
}
