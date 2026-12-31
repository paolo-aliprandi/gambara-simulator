import * as THREE from "three";
import { isGhediMarketDay, isMarketDay } from "./calendar";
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
type Stall = [
  x: number,
  z: number,
  width: number,
  depth: number,
  heading: number,
  goods: Goods,
  awning: string,
];
/**
 * Stalls where the orthophoto, taken on a market day, shows them:
 * middle, width of the front, depth, heading of the customers' side.
 */
const EAST = -1.055;
const STALLS: Stall[] = [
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
/** Piazza Roma in Ghedi, whose rows of stalls stand among the trees. */
const PIAZZA_ROMA: Point = [-1211, -16342];
const [W, E] = [-Math.PI / 2, Math.PI / 2],
  /** The rows of the southern half lean with the avenue. */
  LEAN = 0.08;
type Row = [
  heading: number,
  depth: number,
  stalls: [x: number, z: number, width: number][],
];
/**
 * Read from the orthophoto of 2024, also taken on a market day. Those standing
 * on the street to the east are left out, since cars use it.
 */
const GHEDI_ROWS: Row[] = [
  [
    W,
    3.2,
    [
      [-1224.6, -16388.3, 3.3],
      [-1224.6, -16384, 3.5],
      [-1224.7, -16380, 3.3],
      [-1225, -16376, 3.4],
    ],
  ],
  [
    E,
    2.8,
    [
      [-1217.7, -16388.4, 3.3],
      [-1217.9, -16384.2, 3.3],
      [-1218.3, -16372.5, 3.6],
    ],
  ],
  [
    W,
    2.6,
    [
      [-1212.4, -16381.8, 3.3],
      [-1212.4, -16378, 3.3],
      [-1212.4, -16374.2, 3.5],
      [-1212.6, -16370, 3.6],
      [-1214.2, -16362.3, 3.4],
      [-1214.4, -16357.8, 3.3],
    ],
  ],
  [W, 4.6, [[-1203.5, -16361, 11.5]]],
  [
    W - LEAN,
    2.2,
    [
      [-1216, -16342, 3.2],
      [-1216.4, -16338, 3.2],
      [-1216.9, -16333.5, 3.4],
      [-1217.2, -16329.8, 3],
      [-1217.7, -16325.5, 3.2],
      [-1218.1, -16321.5, 3.2],
      [-1218.7, -16311.5, 3.4],
      [-1219.2, -16307.4, 3.2],
      [-1219.8, -16300, 3.6],
    ],
  ],
  [
    E - LEAN,
    2,
    [
      [-1210.5, -16329.5, 4.2],
      [-1211, -16323, 5],
      [-1211.6, -16316.5, 5],
      [-1212, -16310.5, 5],
      [-1212.6, -16304.5, 5],
    ],
  ],
  [
    W - LEAN,
    2,
    [
      [-1204.9, -16340, 4.6],
      [-1205.3, -16334.5, 4.2],
      [-1205.7, -16329, 4.4],
      [-1206, -16323, 4.8],
      [-1206.3, -16317.5, 4.4],
      [-1206.6, -16312, 4.6],
      [-1207, -16306.5, 4.8],
    ],
  ],
  [
    E - LEAN,
    2.6,
    [
      [-1196.5, -16338.3, 3.4],
      [-1196.9, -16330.5, 3.4],
      [-1197.1, -16326.5, 3.4],
      [-1197.6, -16322.5, 3.4],
      [-1198.3, -16318.7, 3.4],
      [-1198.7, -16312.5, 3.4],
      [-1199, -16307.7, 3.4],
      [-1199.4, -16302.5, 3.6],
    ],
  ],
  [E - LEAN, 3.8, [[-1201.5, -16294, 6.6]]],
  [Math.PI, 4, [[-1211, -16288.6, 8.4]]],
  [
    0,
    2.8,
    [
      [-1234, -16294.6, 3.2],
      [-1228.2, -16294.6, 3.2],
    ],
  ],
  [
    Math.PI,
    2.6,
    [
      [-1237.2, -16287.6, 3.8],
      [-1229.8, -16287.2, 3.2],
      [-1225, -16287.4, 3.2],
    ],
  ],
];
const GOODS: Goods[] = [
    "fruit",
    "clothes",
    "house",
    "clothes",
    "food",
    "clothes",
    "plants",
  ],
  AWNINGS = ["#f4f2ea", "#eef0f0", "#e9e4d4", "#3f7a63", "#f2efe6", "#e3b93c"];
export const GHEDI_STALLS = GHEDI_ROWS.flatMap(([heading, depth, stalls]) =>
  stalls.map(([x, z, width]) => ({ x, z, width, depth, heading })),
).map(({ x, z, width, depth, heading }, i): Stall => [
  x,
  z,
  width,
  depth,
  heading,
  GOODS[i % GOODS.length],
  AWNINGS[i % AWNINGS.length],
]);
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

function stall(b: MeshBuilder, [cx, cz, w, d, heading, goods, awning]: Stall) {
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
}

/** Weekly market: built the first time it is on, solid and busy only then. */
function createMarket(
  scene: THREE.Scene,
  nav: Navigation,
  stalls: Stall[],
  place: {
    centre: Point;
    name: string;
    isDay: (date: Date) => boolean;
    /** How many people are shopping. */
    size: number;
  },
  /** One stall out of how many has somebody behind it. */
  staffed = 1,
) {
  let mesh: THREE.Mesh | null = null,
    open = false;
  const vendors: { p: Point; heading: number }[] = [];
  const shoppers: Point[] = [];
  for (const [i, [cx, cz, w, d, heading]] of stalls.entries()) {
    const at = frame(cx, cz, heading);
    const counter = d / 2 - 0.95;
    const ring = [
      at(-w / 2, counter),
      at(w / 2, counter),
      at(w / 2, -d / 2),
      at(-w / 2, -d / 2),
    ];
    nav.addStand([...ring, ring[0]], () => open);
    if (i % staffed === 0)
      for (const x of w > 7 ? [-w / 5, w / 4] : [0])
        vendors.push({ p: at(x, counter - 1.15), heading });
    for (let x = -w / 2 + 0.8; x < w / 2; x += 1.7)
      shoppers.push(at(x, counter + 0.6), at(x + 0.6, counter + 1.9));
  }
  const build = () => {
    const b = new MeshBuilder();
    for (const s of stalls) stall(b, s);
    const built = new THREE.Mesh(
      b.build(),
      new THREE.MeshLambertMaterial({ vertexColors: true }),
    );
    built.castShadow = built.receiveShadow = true;
    scene.add(built);
    return built;
  };
  return {
    ...place,
    vendors,
    shoppers,
    get open() {
      return open;
    },
    set open(now: boolean) {
      open = now;
      if (now) mesh ??= build();
      if (mesh) mesh.visible = now;
    },
  };
}

export const createMarkets = (scene: THREE.Scene, nav: Navigation) => [
  createMarket(scene, nav, STALLS, {
    centre: SQUARE.centre,
    name: "Piazza Avis",
    isDay: isMarketDay,
    size: 34,
  }),
  createMarket(
    scene,
    nav,
    GHEDI_STALLS,
    {
      centre: PIAZZA_ROMA,
      name: "Piazza Roma a Ghedi",
      isDay: isGhediMarketDay,
      size: 20,
    },
    2,
  ),
];
