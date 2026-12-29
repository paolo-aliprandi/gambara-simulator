import type { WorldData } from "./types";
import { clipLine, pointInPolygon, type Point } from "./geo";
import { retouchGottolengoCemetery } from "./gottolengo-cemetery";
import type { VehicleKind } from "./driving";

const NAMES: Record<string, string> = {
  "Cassa Padana": "Cassa Padana di Gottolengo",
  "Poste Italiane": "Poste Italiane di Gottolengo",
  "Scuola Secondaria di Primo Grado": "Scuola Media Don Luigi Sturzo",
  "Chiesa Parrocchiale": "Chiesa dei Santi Pietro e Paolo, Gottolengo",
};
export const SCHOOL_BLOCKS = ["go-v2019", "go-v1001", "go-v875", "go-v3399"];
export const PACETTI_BLOCKS = ["go-v1291", "go-v1413", "go-v751", "go-v2002"];
export const DEALER_CARS: [VehicleKind, string, Point, number][] = [
  ["utilitaria", "#f2f2ee", [-1846.5, -3174.7], 0.195],
  ["berlina", "#444c54", [-1842.8, -3174], 0.195],
  ["utilitaria", "#bfc5c6", [-1839.1, -3173.3], 0.195],
  ["berlina", "#345d83", [-1835.4, -3172.6], 0.195],
];
export const PLACES: [string, number, number, string][] = [
  ["Scuola Media Don Luigi Sturzo", -1987, -3708, "service"],
  ["Piazzale scuole di Gottolengo", -1984, -3750, "monument"],
  ["Fermata bus Gottolengo Centro", -2018.68, -3784.22, "monument"],
  ["IN's Mercato di Gottolengo", -1814, -3118, "supermarket"],
  ["Coop di Gottolengo", -2239, -4180, "supermarket"],
  ["Automobili Pacetti Opel", -1859, -3203, "mechanic"],
  ["Bar Brescia", -2070.15, -3898.26, "bar"],
  ["Piazzetta di Via Roma", -1989, -3782, "monument"],
  ["Tamoil di Gottolengo", -2199, -4168, "fuel"],
  ["Costantin di Gottolengo", -2160, -4095, "fuel"],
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
const PASSAGES: Point[][] = [
  [
    [-1852, -3181],
    [-1847, -3150],
    [-1826, -3154],
    [-1831, -3185],
    [-1852, -3181],
  ],
  [
    [-2243, -4183],
    [-2211, -4199],
    [-2207, -4191],
    [-2239, -4175],
    [-2243, -4183],
  ],
  [
    [-2207, -4174],
    [-2194, -4181],
    [-2180, -4178],
    [-2184, -4160],
    [-2198, -4161],
    [-2207, -4174],
  ],
  [
    [-2170, -4104],
    [-2146, -4115],
    [-2134, -4090],
    [-2157, -4080],
    [-2170, -4104],
  ],
];

/** Keep the surveyed places distinct and use the game's service types. */
export function retouchGottolengo(town: WorldData) {
  retouchGottolengoCemetery(town);
  for (const f of town.features) {
    if (PACETTI_BLOCKS.includes(f.id)) f.tags.gottolengo = "pacetti";
    if (f.kind !== "wall") continue;
    f.lines = (f.lines ?? []).flatMap((line) => {
      const points = [...line, ...PASSAGES.flat()];
      const xs = points.map((p) => p[0]),
        zs = points.map((p) => p[1]);
      const x0 = Math.min(...xs) - 1,
        x1 = Math.max(...xs) + 1,
        z0 = Math.min(...zs) - 1,
        z1 = Math.max(...zs) + 1;
      return clipLine(line, [
        [
          [
            [x0, z0],
            [x1, z0],
            [x1, z1],
            [x0, z1],
            [x0, z0],
          ],
          ...PASSAGES,
        ],
      ]);
    });
  }
  if (!town.features.some((f) => f.id === "go-commercial-access-0"))
    for (const [i, ring] of PASSAGES.entries())
      town.features.push({
        id: `go-commercial-access-${i}`,
        kind: "surface",
        tags: { surface: "yard" },
        polygons: [[ring]],
      });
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
