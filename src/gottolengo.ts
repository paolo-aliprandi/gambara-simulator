import type { WorldData } from "./types";
import { pointInPolygon, type Point } from "./geo";
import { retouchGottolengoCemetery } from "./gottolengo-cemetery";

const NAMES: Record<string, string> = {
  "Cassa Padana": "Cassa Padana di Gottolengo",
  "Poste Italiane": "Poste Italiane di Gottolengo",
  "Scuola Secondaria di Primo Grado": "Scuola Media Don Luigi Sturzo",
  "Chiesa Parrocchiale": "Chiesa dei Santi Pietro e Paolo, Gottolengo",
};
export const SCHOOL_BLOCKS = ["go-v2019", "go-v1001", "go-v875", "go-v3399"];
export const PLACES: [string, number, number, string][] = [
  ["Scuola Media Don Luigi Sturzo", -1987, -3708, "service"],
  ["Piazzale scuole di Gottolengo", -1984, -3750, "monument"],
  ["Fermata bus Gottolengo Centro", -2018.68, -3784.22, "monument"],
  ["IN's Mercato di Gottolengo", -1814, -3118, "supermarket"],
  ["Coop di Gottolengo", -2239, -4180, "supermarket"],
  ["Cimitero di Gottolengo", -1795, -3013.1, "monument"],
  ["Monumento ai Caduti di Gottolengo", -2006, -3906, "monument"],
  [
    "Chiesa dei Santi Pietro e Paolo, Gottolengo",
    -1835,
    -3856,
    "place_of_worship",
  ],
];
/** Newer than the building survey: traced from the regional orthophoto. */
const INS: Point[] = [
  [-1830.6, -3160.4],
  [-1789.4, -3151.8],
  [-1795.8, -3122.4],
  [-1836.2, -3129.8],
  [-1830.6, -3160.4],
];
const INS_APRON: Point[] = [
  [-1831.35, -3161.6],
  [-1788.2, -3152.6],
  [-1795, -3121.2],
  [-1837.4, -3129],
  [-1831.35, -3161.6],
];
const INS_PARKING: Point[] = [
  [-1843, -3163],
  [-1830.6, -3160.4],
  [-1836.2, -3129.8],
  [-1795.8, -3122.4],
  [-1787, -3120.8],
  [-1794, -3086],
  [-1827, -3088],
  [-1843, -3163],
];
export const PARISH_TOWER: Point = [-1796.2, -3839.5];
const TYPES: Record<string, string> = {
  post_office: "post",
  cafe: "bar",
  pub: "bar",
  ice_cream: "bar",
};

/** Keep the surveyed places distinct and use the game's service types. */
export function retouchGottolengo(town: WorldData) {
  retouchGottolengoCemetery(town);
  if (!town.features.some((f) => f.id === "go-ins-store")) {
    town.features.push(
      {
        id: "go-ins-store",
        kind: "building",
        tags: {
          building: "retail",
          height: "6.2",
          name: "IN's Mercato di Gottolengo",
        },
        polygons: [[INS]],
      },
      {
        id: "go-ins-foundation",
        kind: "surface",
        tags: { surface: "yard" },
        polygons: [[INS_APRON]],
      },
      {
        id: "go-ins-parking",
        kind: "surface",
        tags: { surface: "parking" },
        polygons: [[INS_PARKING]],
      },
    );
    const [x, z] = PARISH_TOWER;
    town.features.push({
      id: "go-parish-tower",
      kind: "building",
      tags: { building: "tower", height: "45.8" },
      polygons: [
        [
          [
            [x - 2.8, z - 2.8],
            [x + 2.8, z - 2.8],
            [x + 2.8, z + 2.8],
            [x - 2.8, z + 2.8],
            [x - 2.8, z - 2.8],
          ],
        ],
      ],
    });
    town.trees = town.trees.filter(
      (p) => !pointInPolygon(p, [INS]) && !pointInPolygon(p, [INS_PARKING]),
    );
  }
  for (const f of town.features)
    if (SCHOOL_BLOCKS.includes(f.id)) f.tags.school = "gottolengo";
  town.places = town.places.map((p) => ({
    ...p,
    name: NAMES[p.name] ?? p.name,
    type: TYPES[p.type] ?? p.type,
  }));
}
