import { LAWNS } from "./cannon";
import { GARDEN_TREES, GARDEN_YARDS, gardenPaving } from "./gardens";
import { GEESE } from "./geese";
import { CANNON_ISLAND } from "./terrain";
import { pointInRing, type Point } from "./geo";
import type { Feature, WorldData } from "./types";

/** Traffic islands of Via Marconi and Via Montello: the largest is paved. */
export const FANTE_ISLAND: Point[] = [
  [78, 364.1],
  [78, 362.8],
  [79.3, 361],
  [82.2, 359.7],
  [83.6, 359.6],
  [85, 360],
  [88, 362.5],
  [92.1, 366.1],
  [103.8, 376.3],
  [107.2, 379.2],
  [109.9, 380.4],
  [112.9, 380.8],
  [115.8, 380.1],
  [118.6, 378.6],
  [119.4, 378.3],
  [119.7, 379.4],
  [116.5, 380.5],
  [111.2, 381.7],
  [108.1, 382],
  [103.7, 382],
  [98.1, 381.1],
  [94.3, 380.1],
  [91.5, 379],
  [88.9, 377.6],
  [85.6, 374.5],
  [79.4, 366.4],
  [78, 364.1],
];
export const FANTE: Point = [90, 371];

const GREEN = "#8a9f58",
  CONCRETE = "#cbc8bf";
/** Surfaces that look different from what the survey says they are. */
const PAVING: Record<string, Feature["tags"]> = {
  // Piazza XXV Aprile: asphalt, with green between the road and the car park.
  d528: { surface: "asphalt" },
  w34: { surface: "island", tint: GREEN },
  d527: { surface: "island", tint: GREEN },
  // Lawn right up to the kerb round the cannon
  w17: { surface: "verge" },
  green330: { color: GREEN },
  // Under the trees by Piazza Avis, where the aerial photo only has shadow
  wild470: { cover: "green", color: GREEN },
  green515: { color: GREEN },
  // Bridge of Via Mantova, and the one for bicycles beside it.
  w268: { surface: "pavement", tint: CONCRETE },
  w289: { surface: "pavement", tint: CONCRETE },
  w278: { surface: "pavement", tint: "#a9785c" },
};
/** Yard of the recycling centre, and what is under cover there. */
export const RECYCLING: Point[] = [
  [1174.5, 344.6],
  [1209.9, 387.1],
  [1240.1, 360.2],
  [1209, 322.9],
  [1194.8, 322.9],
  [1177.8, 333.2],
  [1174.5, 344.6],
];
export const RECYCLING_ROOFS: Point[][] = [
  [
    [1197.7, 341.3],
    [1211.4, 353.1],
    [1201, 363.8],
    [1189.7, 352.3],
  ],
  [
    [1209.2, 337.5],
    [1229.7, 361],
    [1225.6, 365.4],
    [1204.8, 341.9],
  ],
  [
    [1219.3, 365.4],
    [1222.3, 371.4],
    [1210.6, 382.4],
    [1207, 377.7],
  ],
];
/** Walls and fences drawn again by hand, or no longer there. */
const REDRAWN = new Set([
  // Asilo Margherita
  "f3217",
  "f7214",
  "f1393",
  "f3704",
  // Elite by Barby
  "f1092",
  "f7995",
  "f7367",
  "f575",
  // Carabinieri
  "f3622",
  "f7385",
  "f5156",
  "f4899",
  // Santella della Madonnina: not a house, and hedges rather than fences
  "v1211",
  "f3456",
  "f785",
  "f3359",
  "f7344",
  "f8052",
  // Madonnina del Parco Breda: a chapel in the open, see madonnina.ts
  "v3692",
  "f3840",
  "f8059",
  // Oratorio Femminile
  "f5746",
  "f6049",
  "f6186",
  // In front of Elettrauto Ghidelli, whose gates open onto the road
  "f7992",
  // Garden of the cannon, open towards Via Fiume
  "f1830",
  // Recycling centre
  "f1576",
  "f6479",
  "f3256",
  "f5631",
  "f1901",
  // Via Mazzini 17 and 19
  "f1821",
  "f2437",
  // Circolo ARCI: a low wall and a railing
  "f3328",
  // Terrace of Bar Vittoria, surveyed as a building
  "v2288",
  // Garden wall across the dining rooms of Maestrale
  "f6163",
  // Railing of Asilo Mettica
  "f4140",
  "f5259",
]);
/** Dining rooms of Maestrale and the glazed veranda, newer than the survey. */
export const MAESTRALE: Point[] = [
  [-189.4, 224.2],
  [-172, 224.2],
  [-172, 228.5],
  [-177.9, 228.6],
  [-177.9, 229.8],
  [-183.8, 229.9],
  [-183.8, 234.2],
  [-184.8, 234.2],
  [-184.75, 242],
  [-189.4, 242],
];
export const VERANDA: Point[] = [
  [-189, 219],
  [-172.4, 219],
  [-172.4, 224.2],
  [-189, 224.2],
];
/** Under cover at Ostello Corvione, where no tree can stand. */
const OSTELLO_PORCH: Point[] = [
  [2776, -1844],
  [2788, -1844],
  [2788, -1818],
  [2782, -1818],
  [2782, -1836],
  [2776, -1836],
  [2776, -1844],
];
const OSTELLO_GABLE: Point[] = [
  [2777, -1836],
  [2779, -1836],
  [2779, -1844],
  [2777, -1844],
  [2777, -1836],
];
/** Surveyed with another use, or measured to the wrong part of the roof. */
const BUILDINGS: Record<string, Record<string, string>> = {
  v2078: { height: "7" },
  // Oratorio Femminile, and the shed beside it
  v1498: { height: "8.1" },
  v1878: { height: "2.9", building: "annex" },
  // NBA Batterie
  v391: { height: "7", building: "industrial" },
  v2597: { building: "industrial" },
  v860: { building: "industrial" },
  v1557: { building: "industrial" },
  v2404: { building: "industrial" },
};
/** Two lanes wide in the survey, but only for people on foot. */
export const FOOTBRIDGES = ["way/933894143", "way/957456032"];

const between = (a: Point, b: Point, n: number): Point[] =>
  Array.from({ length: n }, (_, i) => [
    a[0] + ((b[0] - a[0]) * i) / (n - 1),
    a[1] + ((b[1] - a[1]) * i) / (n - 1),
  ]);
/** Young trees in the narrow green of Piazza XXV Aprile, by the road. */
export const SAPLINGS: Point[] = [
  [128, -93.95],
  [122, -98.4],
  [116, -102.7],
  [110, -107.2],
  [104, -111.7],
  [98, -116.2],
];
/** Garden of the cannon, whose trees are planted again in rows. */
const CANNON_GARDEN: Point[] = [
  [221.5, 351],
  [232.6, 351],
  [252, 382],
  [252, 386],
  [224, 386],
  [221.5, 351],
];
/** Tall limes, clipped narrow, on its three sides. */
export const TALL_LIMES: Point[] = [
  ...[355.8, 359.9, 364.9, 369, 373.8, 378.5, 383.2].map((z): Point => [
    225.9 + (z - 355) * 0.03,
    z,
  ]),
  [230, 354.6],
  ...between([233.6, 356.9], [247, 378.4], 6),
  ...between([233, 382.6], [245.5, 382.4], 4),
];
/** Small limes along the car park of Circolo ARCI. */
export const ARCI_LIMES = between([44, 160.7], [70.5, 154.8], 6);
const LIMES: Point[] = [
  // Garden of Asilo Margherita
  ...between([222.5, 147.2], [237, 147], 4),
  ...between([247.5, 147], [264, 147.2], 5),
  // Terrace of Bar Vittoria
  ...between([-46.5, -4], [-42, 10], 4),
  [224, 142],
  [261, 142],
  // West of the rest home
  ...between([188, 142], [188, 118], 4),
  ...between([195, 131], [195, 118], 3),
];

/** Leaves out the stretches where ditches run underground. */
function bury(data: WorldData) {
  const ditches = data.features.filter((f) => f.kind === "waterway");
  const key = (a: Point, b: Point) => [a, b].map(String).sort().join();
  const hidden = new Set<string>();
  for (const { tags, lines } of ditches)
    if (tags.tunnel)
      for (const line of lines ?? [])
        for (let i = 1; i < line.length; i++)
          hidden.add(key(line[i - 1], line[i]));
  // Whole watercourses are mapped over their single stretches.
  for (const f of ditches)
    f.lines = f.lines?.flatMap((line) => {
      const open: Point[][] = [];
      let last: Point[] | null = null;
      for (let i = 1; i < line.length; i++) {
        if (hidden.has(key(line[i - 1], line[i]))) last = null;
        else if (last) last.push(line[i]);
        else open.push((last = [line[i - 1], line[i]]));
      }
      return open;
    });
}

/** Brings the survey up to date with streets seen today. */
export function remodel(data: WorldData) {
  data.features = data.features.filter((f) => !REDRAWN.has(f.id));
  const find = (id: string) => data.features.find((f) => f.id === id);
  for (const [id, tags] of Object.entries(PAVING))
    Object.assign(find(id)?.tags ?? {}, tags);
  for (const id of FOOTBRIDGES) {
    const f = find(id);
    if (!f) continue;
    f.tags.highway = "footway";
    f.widths = f.lines?.map((line) => line.slice(1).map(() => 2));
  }
  for (const id of GARDEN_YARDS)
    Object.assign(find(id)?.tags ?? {}, { cover: "green", color: GREEN });
  bury(data);
  // The deck reaches both banks, where the survey stops it over the water.
  const bank: Point = [665.4, -1.7];
  find("way/957456031")?.lines?.[0].splice(-1, 1, bank);
  find("way/957456032")?.lines?.[0].splice(0, 1, bank);
  // The gable of Ostello Corvione stands open, over the way in.
  const ostello = find("v2918")?.polygons?.[0];
  if (ostello)
    ostello[0] = ostello[0].filter((p) => !pointInRing(p, OSTELLO_GABLE));
  for (const [id, tags] of Object.entries(BUILDINGS))
    Object.assign(find(id)?.tags ?? {}, tags);

  data.features.push(
    ...gardenPaving(),
    {
      id: "ochette",
      kind: "land",
      tags: { cover: "green", color: GREEN },
      polygons: [[GEESE]],
    },
    {
      id: "cannon-pavement",
      kind: "surface",
      tags: { surface: "pavement" },
      polygons: [[CANNON_ISLAND, ...LAWNS]],
    },
    {
      id: "fante",
      kind: "surface",
      tags: { surface: "pavement", tint: "#b8604a" },
      polygons: [[FANTE_ISLAND]],
    },
    {
      id: "lorenzetti",
      kind: "surface",
      tags: { surface: "parking" },
      polygons: [
        [
          [
            [359.4, 28.2],
            [364.1, 28.2],
            [364.2, 24],
            [379.6, 24.4],
            [379.4, 28.9],
            [376, 53.2],
            [373.6, 54.6],
            [359.2, 53.5],
            [359.4, 28.2],
          ],
        ],
      ],
    },
    {
      id: "portico-vittoria",
      kind: "surface",
      tags: { surface: "pavement", tint: "#cfcac0" },
      polygons: [
        [
          [
            [-44.55, 7.08],
            [-45.76, 3.26],
            [-38.89, 1.06],
            [-38.16, 3.35],
            [-27.16, -0.17],
            [-27.71, -1.86],
            [-20.93, -4.04],
            [-20.23, -0.31],
            [-44.55, 7.08],
          ],
        ],
      ],
    },
    {
      id: "ostello",
      kind: "surface",
      tags: { surface: "pavement", tint: "#c3a994" },
      polygons: [
        [
          [
            [2771, -1836.6],
            [2786.4, -1836.9],
            [2785.1, -1843.7],
            [2771, -1843.2],
            [2771, -1836.6],
          ],
        ],
      ],
    },
    {
      id: "madonnina-breda",
      kind: "surface",
      tags: { surface: "pavement", tint: "#cdc2ad" },
      polygons: [
        [
          [
            [706.6, 157.3],
            [709.7, 156.7],
            [710.4, 160.1],
            [707.4, 161],
            [706.6, 157.3],
          ],
        ],
      ],
    },
    {
      id: "madonnina",
      kind: "surface",
      tags: { surface: "pavement", tint: "#cdc2ad" },
      polygons: [
        [
          [
            [-41, 189],
            [-35.6, 198.4],
            [-38.6, 201.6],
            [-47.6, 199.8],
            [-46.6, 194.6],
            [-44, 190.4],
            [-41, 189],
          ],
        ],
      ],
    },
  );

  const roof = (id: string, height: string, ring: Point[]): Feature => ({
    id,
    kind: "building",
    tags: { building: "industrial", height, open: "yes", roof: "#c9c8c0" },
    polygons: [[[...ring, ring[0]]]],
  });
  const hall = (id: string, height: string, ring: Point[]): Feature => ({
    id,
    kind: "building",
    tags: { building: "annex", height },
    polygons: [[[...ring, ring[0]]]],
  });
  data.features.push(
    hall("maestrale", "3.5", MAESTRALE),
    hall("maestrale-veranda", "3", VERANDA),
    {
      id: "kiosks",
      kind: "surface",
      tags: { surface: "pavement", tint: "#c9bfae" },
      polygons: [
        [
          [
            [-188.2, 187.7],
            [-171.6, 188.1],
            [-171.6, 191.4],
            [-188.2, 191.2],
            [-188.2, 187.7],
          ],
        ],
      ],
    },
    {
      ...roof("lorenzetti-portico", "5", [
        [362.5, 54.3],
        [373.8, 54.7],
        [373.6, 58],
        [362.4, 57.6],
      ]),
      tags: { building: "annex", height: "5", open: "yes" },
    },
    {
      id: "isola-ecologica",
      kind: "surface",
      tags: { surface: "parking" },
      polygons: [[RECYCLING]],
    },
    ...RECYCLING_ROOFS.map((ring, i) =>
      roof(`isola-ecologica-${i}`, i ? "3.4" : "4", ring),
    ),
  );

  const islands = [
    RECYCLING,
    FANTE_ISLAND,
    CANNON_GARDEN,
    OSTELLO_PORCH,
    MAESTRALE,
    VERANDA,
    ...(find("d45")?.polygons?.[0].slice(1) ?? []),
  ];
  data.trees = data.trees.filter(
    (p) => !islands.some((ring) => pointInRing(p, ring)),
  );
  data.trees.push(
    ...LIMES,
    ...ARCI_LIMES,
    ...SAPLINGS,
    ...TALL_LIMES,
    ...GARDEN_TREES,
  );
}
