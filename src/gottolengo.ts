import type { WorldData } from "./types";
import { clipLine, pointInPolygon, type Point } from "./geo";
import { retouchGottolengoCemetery } from "./gottolengo-cemetery";
import type { VehicleKind } from "./driving";
import type { Style } from "./buildings";

const NAMES: Record<string, string> = {
  "Cassa Padana": "Cassa Padana di Gottolengo",
  "Poste Italiane": "Poste Italiane di Gottolengo",
  "Scuola Secondaria di Primo Grado": "Scuola Media Don Luigi Sturzo",
  "Milk, yogurt": "Latte e Yogurt di Gottolengo",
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
  ["Teatro Zanardelli", -1839, -4017, "monument"],
  ["Municipio di Gottolengo", -1860.5, -3963.5, "townhall"],
  ["Piazza XX Settembre, Gottolengo", -1846, -3996, "monument"],
  ["Latte e Yogurt di Gottolengo", -1988, -3754, "vending_machine"],
  ["Palazzetto dello Sport di Gottolengo", -1965, -4568, "sport"],
  [
    "Fondazione Centro Servizi Assistenziali Cami-Alberini Onlus",
    -1424.6,
    -4089.4,
    "service",
  ],
  ["Torre dell'Acquedotto di Gottolengo", -1920, -3662, "monument"],
];
/** Dressed by hand in gottolengo-square.ts and gottolengo-services.ts. */
const TILES = "#b4674a",
  CARE = "#ecd193",
  bare = (wall: string, roof?: string): Style => ({
    wall,
    roof,
    brick: false,
    windows: "none",
  });
export const HANDMADE: Record<string, Style> = {
  "go-v566": bare("#efe5c6", TILES),
  "go-theatre-wing": bare("#f0e9d3", TILES),
  "go-v232": bare("#f1ead6", "#96604a"),
  "go-v99": { ...bare("#ecc56b", TILES), flat: true },
  "go-v739": { ...bare("#f1eee4", TILES), arcade: 3.9 },
  "go-v2098": bare("#ecdcb8", TILES),
  "go-v2291": { wall: "#7fb2ea", skip: true },
  "go-v691": bare(CARE, "#9fa6a7"),
  "go-v240": bare("#eadfc4", TILES),
  "go-v2870": { wall: "#eadfc4", brick: false, roof: "#9fa6a7" },
  "go-care-loggia-0": { ...bare("#e3b565", "#cfc6b2"), flat: true },
  "go-care-loggia-1": { ...bare("#e3b565", "#cfc6b2"), flat: true },
};
/** Eaves, where the aerial survey or the photographs give another height. */
const HEIGHTS: Record<string, string> = {
  "go-v566": "9.4",
  "go-v99": "10.6",
  "go-v739": "8.2",
};
/** The gabled hall of the theatre and the low wing beside it. */
const HALL: Point[] = [
  [-1834.6, -4039.5],
  [-1834.5, -4032.5],
  [-1833.6, -4019.5],
  [-1844.9, -4019.35],
  [-1841.1, -4040.7],
  [-1834.6, -4039.5],
];
const HALL_WING: Point[] = [
  [-1844.9, -4019.35],
  [-1848.9, -4019.3],
  [-1843.6, -4041.2],
  [-1841.1, -4040.7],
  [-1844.9, -4019.35],
];
/** Arched rooms with a terrace on top, at the end of both wings. */
const LOGGIAS: Point[][] = [
  [
    [-1427.7, -4065.1],
    [-1422.5, -4077.5],
    [-1425.3, -4078.7],
    [-1430.5, -4066.3],
    [-1427.7, -4065.1],
  ],
  [
    [-1414.3, -4095.8],
    [-1409.1, -4108.2],
    [-1411.9, -4109.4],
    [-1417.1, -4097],
    [-1414.3, -4095.8],
  ],
];
export const TOWER: Point = [-1927.9, -3662];
/** Planted dividers along Via Roma, from the 2024 orthophoto. */
export const BEDS: Point[][] = [
  [
    [-2003.8, -3796.5],
    [-2002.5, -3796],
    [-2000.5, -3787],
    [-1999.8, -3780],
    [-1997.5, -3776.3],
    [-1994.5, -3772],
    [-1998, -3773],
    [-2001, -3776],
    [-2003.3, -3779.5],
    [-2004.4, -3785],
    [-2004.4, -3793],
    [-2003.8, -3796.5],
  ],
  [
    [-2012.4, -3854.5],
    [-2010.8, -3854],
    [-2010.4, -3849],
    [-2009.4, -3840],
    [-2007.1, -3827.5],
    [-2009.4, -3828.5],
    [-2011.7, -3838],
    [-2012.5, -3847],
    [-2012.4, -3854.5],
  ],
  [
    [-2012.4, -3857],
    [-2012.2, -3865.5],
    [-2009.5, -3870],
    [-2006, -3869.2],
    [-2002.4, -3864.6],
    [-2006, -3860.8],
    [-2010, -3858],
    [-2012.4, -3857],
  ],
];
const BED_TREES: Point[] = [
  [-2001.8, -3782],
  [-2000.4, -3777.4],
  [-2011.4, -3848.5],
  [-2008.8, -3830.5],
];
/** Asphalt missing from the survey around them. */
const GAPS: Point[][] = [
  [
    [-2006.2, -3780],
    [-2006.2, -3787],
    [-2005.3, -3792],
    [-2004, -3797],
    [-2002, -3797],
    [-1999, -3781],
    [-1997.4, -3775],
    [-1994.6, -3774.6],
    [-1992.8, -3769.2],
    [-1999.7, -3771.4],
    [-2003.4, -3775.3],
    [-2006.2, -3780],
  ],
  [
    [-2013.6, -3856.5],
    [-2013.4, -3846],
    [-2012.6, -3838],
    [-2010.2, -3827.5],
    [-2007, -3826],
    [-2006.2, -3827],
    [-2008.6, -3840],
    [-2009.4, -3856.5],
    [-2013.6, -3856.5],
  ],
  [
    [-2013.4, -3854.5],
    [-2013.6, -3866],
    [-2011, -3873],
    [-2004, -3872.5],
    [-2001, -3865],
    [-2004, -3859],
    [-2007.5, -3854.5],
    [-2013.4, -3854.5],
  ],
  [
    [-2023, -3872],
    [-2019, -3872],
    [-2019.3, -3861],
    [-2021.2, -3861],
    [-2023, -3872],
  ],
  [
    [-2004.5, -3880],
    [-2001, -3880],
    [-2000.3, -3874],
    [-2002.8, -3874],
    [-2004.5, -3880],
  ],
];
/** Paths through gates the survey draws closed. */
const PATHS: Point[][] = [
  [
    [-1960.4, -4578.1],
    [-1964.3, -4577.1],
    [-1967.5, -4564.7],
    [-1963.6, -4563.7],
    [-1960.4, -4578.1],
  ],
  [
    [-1410.6, -4085],
    [-1411.9, -4082],
    [-1427.2, -4088.6],
    [-1425.9, -4091.6],
    [-1410.6, -4085],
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
      const open = [...PASSAGES, ...PATHS];
      const points = [...line, ...open.flat()];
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
          ...open,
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
  if (!town.features.some((f) => f.id === "go-theatre-wing")) {
    town.features = town.features.filter(
      // Broken kerbs, redrawn round the beds.
      (f) => !["go-f3305", "go-f3364"].includes(f.id),
    );
    const add = (
      id: string,
      kind: "building" | "surface",
      tags: Record<string, string>,
      ring: Point[],
    ) => town.features.push({ id, kind, tags, polygons: [[ring]] });
    const hall = town.features.find((f) => f.id === "go-v566");
    if (hall) hall.polygons = [[HALL]];
    add(
      "go-theatre-wing",
      "building",
      { building: "house", height: "7.4" },
      HALL_WING,
    );
    for (const [i, ring] of LOGGIAS.entries())
      add(
        `go-care-loggia-${i}`,
        "building",
        { building: "annex", height: "4" },
        ring,
      );
    for (const [i, ring] of GAPS.entries())
      add(`go-roma-gap-${i}`, "surface", { surface: "asphalt" }, ring);
    for (const [i, ring] of PATHS.entries())
      add(
        `go-path-${i}`,
        "surface",
        { surface: "pavement", tint: i ? "#cdbfa6" : "#a98078" },
        ring,
      );
    town.trees.push(...BED_TREES);
    // Its crossing ran on over the paving of the square.
    const crossing = town.features.find((f) => f.id === "go-way/915788937");
    if (crossing?.lines?.[0]) crossing.lines[0][0] = [-1853, -3975.2];
  }
  for (const f of town.features) {
    if (SCHOOL_BLOCKS.includes(f.id)) f.tags.school = "gottolengo";
    f.tags.height = HEIGHTS[f.id] ?? f.tags.height;
  }
  town.places = town.places.map((p) => ({
    ...p,
    name: NAMES[p.name] ?? p.name,
    type: TYPES[p.type] ?? p.type,
  }));
}
