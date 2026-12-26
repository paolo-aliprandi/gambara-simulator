import * as THREE from "three";
import type { Layers } from "./buildings";
import type { Point } from "./geo";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";

/** Via Monte Grappa and Via Montello across the SP64. */
export const JUNCTION: Point = [-148.3, -30];
/** Where drivers wait, measured from the middle of the junction. */
export const STOP = 9;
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

type Arm = { out: Point; half: number; road: Road };
const arm = (to: Point, width: number): Arm => {
  const [x, z] = [to[0] - JUNCTION[0], to[1] - JUNCTION[1]];
  const l = Math.hypot(x, z);
  const out: Point = [x / l, z / l];
  return { out, half: width / 2, road: roadAlong(out) };
};
const ARMS = [
  arm([-163.1, -58.1], 6.6),
  arm([-73.4, 102.1], 7),
  arm([-55.2, -60.5], 8.6),
  arm([-225, -4.9], 8),
];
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
  ) => {
    const { mesh } = lamps.find((l) => l.road === road && l.name === name)!;
    mesh.lift = elevation(JUNCTION);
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
  for (const { out, half, road } of ARMS) {
    const right: Point = [out[1], -out[0]];
    const spot = (s: number, d: number): Point => [
      JUNCTION[0] + right[0] * s + out[0] * d,
      JUNCTION[1] + right[1] * s + out[1] * d,
    ];
    marks.ribbon(
      [spot(0.15, STOP), spot(half - 0.3, STOP)],
      0.45,
      "#f1efe8",
      false,
    );
    const heading = Math.atan2(out[0], out[1]);
    // As close to the stop line as the houses allow.
    let base: Point | null = null;
    for (const d of [STOP - 0.6, STOP - 1.8, STOP + 0.8, STOP + 2, STOP - 3])
      for (const s of [0.7, 0.45, 0.25])
        if (!base && nav.isFree(spot(half + s, d), 0.12))
          base = spot(half + s, d);
    if (!base) continue;
    const ground = elevation(JUNCTION);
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
        lens(road, name, base!, heading, [x, h, z + 0.13], 0.125 * big);
        m.box(x, h + 0.12 * big, z + 0.21, 0.3 * big, 0.03, 0.18, "#1f3a2d");
      });
    };
    const mast = road === "main";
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
    lens(road, "walk", base, heading + Math.PI / 2, [0.25, 2.31, 0.14], 0.09);
    lens(road, "wait", base, heading + Math.PI / 2, [0.25, 2.6, 0.14], 0.09);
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
