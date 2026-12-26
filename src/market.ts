import * as THREE from "three";
import { direction } from "./driving";
import { noise, type Point } from "./geo";
import { MeshBuilder } from "./mesh";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";

/** The square itself, among the trees of Via Lamarmora. */
export const SQUARE = {
  name: "Piazza Avis, piazza del mercato",
  centre: [-90, 170] as Point,
  /** Pale round end on the west, where the helicopter waits. */
  pad: [-142.5, 173] as Point,
};
/** Outline of the round concrete end, read from the orthophoto. */
export const ROUND_END: Point[] = [
  ...Array.from({ length: 17 }, (_, i): Point => {
    const a = (i / 16) * Math.PI;
    return [
      -130.8 - 24.6 * Math.sin(a) ** 0.8,
      172.9 - 16.4 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.9,
    ];
  }),
  [-130.8, 156.5],
];

type Goods = "fruit" | "clothes" | "food" | "plants" | "house";
/**
 * Stalls where the orthophoto, taken on a market day, shows them:
 * middle, width of the front, depth, heading of the customers' side.
 */
const EAST = -1.055;
export const STALLS: [
  x: number,
  z: number,
  width: number,
  depth: number,
  heading: number,
  goods: Goods,
  awning: string,
][] = [
  [-82.6, 140.9, 10, 4.2, 0, "clothes", "#f2efe6"],
  [-106, 141.6, 6, 3.4, 0, "food", "#e8e6df"],
  [-80.4, 149.3, 9, 4.2, 0, "house", "#f2efe6"],
  [-71, 145, 10.5, 3.6, EAST, "fruit", "#ece8dc"],
  [-65.4, 155.8, 9, 3.4, EAST, "plants", "#e3cfa6"],
  [-76.3, 157.8, 9.5, 4, 0, "clothes", "#efe2c0"],
  [-98.4, 163.4, 8.4, 4.4, -Math.PI / 2, "house", "#f3f0e8"],
  [-111.6, 161.6, 5.6, 4, Math.PI / 2, "food", "#e6e6e2"],
  [-86.6, 166.3, 11.4, 4.4, 0, "clothes", "#f4f2ea"],
  [-94.6, 174.6, 8.2, 4, 0, "clothes", "#e9e4d4"],
  [-82.6, 174.6, 10.6, 4.6, 0, "fruit", "#f4f2ea"],
  [-69.8, 173.6, 10, 4.4, 0, "house", "#f0eee6"],
  [-111.6, 172.4, 8.4, 4.6, Math.PI / 2, "fruit", "#f2f0e8"],
  [-94.6, 183, 8.8, 4, Math.PI, "house", "#f3f0e6"],
  [-82.1, 183, 7.4, 4, Math.PI, "clothes", "#f2f2ee"],
  [-72.2, 182.4, 9, 4, Math.PI, "clothes", "#e2b877"],
  [-57.8, 170.8, 11.4, 4, EAST, "clothes", "#f1efe7"],
  [-57.2, 181, 4.6, 3.4, EAST, "food", "#c8403a"],
];
const HEIGHT = 1.95;
const FRUIT = [
    "#d9762b",
    "#c0392b",
    "#7fae3f",
    "#e8c33a",
    "#8a3b52",
    "#5c8f3a",
  ],
  CLOTH = ["#c65b45", "#3e5f8a", "#e9e3d3", "#2f3436", "#8b6a95", "#7c9a63"],
  WARES = ["#4f7ea3", "#d8d8d2", "#c9a227", "#b8433a", "#5f8f7a", "#8a6a48"];

/** Frame of a stall: x along its counter, z towards the customers. */
const frame =
  (x: number, z: number, heading: number) =>
  (side: number, out: number): Point => {
    const [dx, dz] = direction(heading);
    return [x + dz * side + dx * out, z - dx * side + dz * out];
  };

function stall(
  b: MeshBuilder,
  [cx, cz, w, d, heading, goods, awning]: (typeof STALLS)[number],
) {
  const at = frame(cx, cz, heading);
  const pick = (list: string[], i: number, k = 0) =>
    list[Math.floor(noise(cx + i, cz + k) * list.length)];
  // MeshBuilder boxes follow the axes, so the stall is built around the
  // origin and turned into place afterwards.
  const m = new MeshBuilder();
  const front = d / 2,
    counter = front - 0.95;
  for (const x of [-w / 2 + 0.12, 0, w / 2 - 0.12])
    for (const z of [counter + 0.1, -front + 0.12])
      m.box(0.06, HEIGHT, 0.06, x, 0, z, "#a9acaa");
  // Canopy sloping down to the front, seen from below too.
  const [y0, y1] = [HEIGHT + 0.35, HEIGHT - 0.1];
  const a = w / 2 + 0.15;
  m.quad(
    [-a, y1, front],
    [a, y1, front],
    [a, y0, -front],
    [-a, y0, -front],
    awning,
  );
  m.quad(
    [a, y1, front],
    [-a, y1, front],
    [-a, y0, -front],
    [a, y0, -front],
    "#cfcabc",
  );
  for (let i = 0, n = Math.round(w / 0.6); i < n; i++) {
    const x = -a + ((i + 0.5) * 2 * a) / n;
    m.box(
      (2 * a) / n,
      0.2,
      0.03,
      x,
      y1 - 0.18,
      front,
      i % 2 ? awning : "#b9b3a4",
    );
  }
  const cloth = pick(["#4f6f52", "#8d3b32", "#34526e", "#d9d2c0"], 7);
  m.box(w - 0.5, 0.56, 0.85, 0, 0, counter - 0.42, cloth);
  if (goods === "clothes") {
    m.box(w - 0.4, 0.04, 0.04, 0, 1.5, counter + 0.12, "#8b8f8d");
    for (let x = -w / 2 + 0.4, i = 0; x < w / 2 - 0.3; x += 0.2, i++)
      if (noise(x, cz) > 0.18)
        m.box(0.11, 0.62, 0.34, x, 0.86, counter + 0.12, pick(CLOTH, i), 0.02);
  }
  const wares = goods === "fruit" ? FRUIT : goods === "clothes" ? CLOTH : WARES;
  if (goods === "food") {
    // Glass case with the food behind it.
    m.box(w - 0.6, 0.34, 0.6, 0, 0.56, counter - 0.4, "#b9cdd0");
    for (let x = -w / 2 + 0.55, i = 0; x < w / 2 - 0.4; x += 0.42, i++)
      m.box(
        0.34,
        0.12,
        0.42,
        x,
        0.9,
        counter - 0.4,
        pick(["#e3c667", "#c98b4a", "#f0e6cf", "#b5503c"], i),
        0.03,
      );
  } else
    for (let x = -w / 2 + 0.5, i = 0; x < w / 2 - 0.4; x += 0.46, i++)
      for (const [k, z] of [counter - 0.2, counter - 0.62].entries()) {
        const color = pick(wares, i, k);
        if (goods === "plants") {
          m.box(0.2, 0.16, 0.2, x, 0.56, z, "#a5623f");
          m.box(
            0.34,
            0.26,
            0.34,
            x,
            0.7,
            z,
            i % 3 ? "#4f8a4a" : "#c9577a",
            0.1,
          );
        } else if (goods === "house")
          m.box(0.26, 0.12 + noise(x, k) * 0.24, 0.26, x, 0.56, z, color, 0.03);
        else {
          m.box(
            0.4,
            0.09,
            0.36,
            x,
            0.56 + k * 0.08,
            z,
            goods === "fruit" ? "#a98352" : color,
          );
          if (goods === "fruit")
            m.box(0.34, 0.09, 0.3, x, 0.63 + k * 0.08, z, color, 0.05);
        }
      }
  // The van the goods came in closes the back.
  if (w > 5 && d >= 3.8) {
    const l = Math.min(3.6, w - 1.5),
      z = -front + 0.75,
      x = noise(cz, cx) * (w - l) - (w - l) / 2;
    m.box(l * 0.7, 1.25, 1.3, x - l * 0.15, 0.25, z, "#e9e9e4", 0.05);
    m.box(l * 0.3, 0.62, 1.28, x + l * 0.35, 0.25, z, "#e9e9e4", 0.04);
    m.box(l * 0.24, 0.5, 1.2, x + l * 0.31, 0.86, z, "#3d5560", 0.12);
    for (const s of [-0.3, 0.32])
      m.box(0.42, 0.42, 1.36, x + l * s, 0, z, "#262827", 0.08);
  }
  const ground = Math.min(...[-1, 1].map((s) => elevation(at((s * w) / 2, 0))));
  b.append(m, at, ground);
  return at;
}

export type Market = ReturnType<typeof createMarket>;
/** Weekly market: shown, solid and busy only while it is on. */
export function createMarket(scene: THREE.Scene, nav: Navigation) {
  const b = new MeshBuilder();
  const vendors: { p: Point; heading: number }[] = [];
  const shoppers: Point[] = [];
  for (const s of STALLS) {
    const [, , w, d, heading] = s;
    const at = stall(b, s);
    const counter = d / 2 - 0.95;
    const ring = [
      at(-w / 2, counter),
      at(w / 2, counter),
      at(w / 2, -d / 2),
      at(-w / 2, -d / 2),
    ];
    nav.addStand([...ring, ring[0]]);
    for (const x of w > 7 ? [-w / 5, w / 4] : [0])
      vendors.push({ p: at(x, counter - 1.15), heading });
    for (let x = -w / 2 + 0.8; x < w / 2; x += 1.7)
      shoppers.push(at(x, counter + 0.6), at(x + 0.6, counter + 1.9));
  }
  const mesh = new THREE.Mesh(
    b.build(),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(mesh);
  return {
    vendors,
    shoppers,
    get open() {
      return mesh.visible;
    },
    set open(open: boolean) {
      mesh.visible = nav.market = open;
    },
  };
}
