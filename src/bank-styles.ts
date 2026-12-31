import type { Style } from "./buildings";
import type { Point } from "./geo";
import type { station } from "./services";
import type { WorldData } from "./types";

const bare = (wall: string, more: Partial<Style> = {}): Style => ({
  wall,
  brick: false,
  windows: "none",
  ...more,
});
const all = (ids: string, style: Style) =>
  Object.fromEntries(ids.split(" ").map((id) => [id, style]));
const TILES = "#a9705a",
  YELLOW = "#e6c069";
export const PHARMACY_TWO =
  "gh-v5028 gh-v1873 gh-v7321 gh-v8501 gh-v7738 gh-v7506".split(" ");
/** Banks, pharmacies and post offices dressed by hand in town-fronts.ts. */
export const FRONT_STYLES: Record<string, Record<string, Style>> = {
  gambara: {
    v2558: bare("#dcc096", { flat: true, roof: "#c2aca0" }),
    v2717: bare("#e8c878", { roof: "#96614a" }),
    v2305: bare("#eadfc2", { roof: "#96614a" }),
  },
  fiesse: { "fi-v1327": bare("#cbbd97", { flat: true, roof: "#6c6c73" }) },
  isorella: {
    "is-v968": bare("#e6c987", { roof: "#96614a" }),
    "is-v82": bare("#dccbaa", { flat: true, roof: "#b4aea3" }),
    "is-v2353": bare("#efe4c4", { roof: TILES }),
    "is-v2436": bare("#efe4c4", { flat: true, roof: TILES }),
  },
  remedello: {
    "re-v267": bare("#ddd3bd", { flat: true, roof: "#a98c7a" }),
    "re-v1282": bare("#ddd3bd", { flat: true, roof: "#b9b3a6" }),
  },
  ghedi: {
    "gh-v2625": bare("#ecdfbf", { roof: TILES }),
    "gh-v8953": bare("#dcb698", { brick: true, flat: true, roof: "#c0bdb5" }),
    "gh-v4385": bare("#c79f8b", { flat: true, roof: "#9c9593" }),
    ...all("gh-v7740 gh-v9389", bare("#d98352", { roof: TILES })),
    "gh-v6346": bare("#cccdc6", { roof: TILES }),
    "gh-v3124": bare("#cccdc6", { flat: true, roof: TILES }),
    "gh-v7689": bare("#c3b8a3", { roof: TILES }),
    ...all(PHARMACY_TWO.join(" "), bare(YELLOW, { roof: TILES })),
    ...all(
      "gh-v6366 gh-v2909",
      bare("#d9d0bd", { flat: true, roof: "#ced3d2" }),
    ),
    "gh-v7676": bare("#c96f48", { roof: "#8d5f4c" }),
    "gh-v8645": bare("#efeee8", { flat: true, roof: "#e7e9e5" }),
    "gh-v9546": bare("#d5c593", { flat: true, roof: "#bfbcb1" }),
  },
};

type Canopy = Parameters<typeof station>[0];
const WHITE = "#f4f4f0";
const eni = {
  name: "Eni",
  heading: Math.atan2(-0.7, 0.7),
  height: 4.8,
  fascia: WHITE,
  stripe: "#f6c915",
  ink: "#2a2a28",
  pump: "#f6c915",
  board: "#f6c915",
};
/** One island in the middle, with its pillar between two pumps. */
const single = {
  islands: [{ z: 0, pumps: [-1.8, 1.8] }],
  pillars: [[0, 0]] as [number, number][],
};
/** Canopies as in the aerial photo. */
export const VILLAGE_FUEL: Record<string, Canopy[]> = {
  fiesse: [
    {
      ...eni,
      ...single,
      centre: [5040, 3622],
      width: 10,
      depth: 10,
      sign: null,
    },
    { ...eni, ...single, centre: [5050, 3628], width: 6, depth: 6, sign: null },
    {
      ...eni,
      ...single,
      centre: [5037, 3638],
      width: 10,
      depth: 10,
      sign: [5045, 3658],
    },
    {
      ...eni,
      ...single,
      centre: [5058, 3650],
      width: 10,
      depth: 10,
      sign: null,
    },
  ],
  isorella: [
    {
      ...single,
      name: "COSTANTIN",
      centre: [2356, -5609.5],
      heading: Math.PI / 2,
      width: 9,
      depth: 8,
      height: 4.5,
      fascia: "#f3cf1c",
      stripe: "#1f4f9e",
      ink: "#1f4f9e",
      pump: "#f3cf1c",
      board: "#f3cf1c",
      sign: [2361, -5621],
    },
    {
      name: "IP",
      centre: [2930, -6717.5],
      heading: Math.PI / 2,
      width: 9,
      depth: 19,
      height: 4.8,
      fascia: "#2f6fb5",
      stripe: "#e8762c",
      ink: WHITE,
      pump: "#e4e8ea",
      islands: [
        { z: 5, pumps: [-1.8, 1.8] },
        { z: -5, pumps: [-1.8, 1.8] },
      ],
      pillars: [
        [0, 5],
        [0, -5],
      ],
      sign: [2949, -6714],
    },
    {
      ...single,
      name: "IP",
      centre: [2921, -6738],
      heading: Math.PI / 2,
      width: 11,
      depth: 8,
      height: 5.2,
      fascia: "#2f6fb5",
      stripe: "#e8762c",
      ink: WHITE,
      pump: "#e4e8ea",
      sign: null,
    },
  ],
};
const FORECOURTS: Record<string, Point[][]> = {
  fiesse: [
    [
      [5030, 3612],
      [5046, 3612],
      [5078, 3650],
      [5062, 3668],
      [5046, 3656],
      [5024, 3640],
    ],
  ],
  isorella: [
    [
      [2348, -5618],
      [2362.5, -5618],
      [2362.5, -5601],
      [2348, -5601],
    ],
    [
      [2911, -6748],
      [2944, -6748],
      [2947, -6700],
      [2918, -6700],
    ],
  ],
};
/** Asphalt under the canopies, without trees through them. */
export function paveForecourts(id: string, town: WorldData) {
  for (const [i, ring] of FORECOURTS[id].entries())
    town.features.push({
      id: `${id.slice(0, 2)}-fuel-${i}`,
      kind: "surface",
      tags: { surface: "asphalt" },
      polygons: [[[...ring, ring[0]]]],
    });
  town.trees = town.trees.filter(([x, z]) =>
    VILLAGE_FUEL[id].every(
      ({ centre: c, width, depth }) =>
        Math.hypot(x - c[0], z - c[1]) > Math.hypot(width, depth) / 2 + 1.5,
    ),
  );
}
