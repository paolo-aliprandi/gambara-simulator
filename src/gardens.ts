import type { Point } from "./geo";
import type { Navigation } from "./navigation";
import { shrub, trimmed, type At } from "./street";
import type { Feature } from "./types";

/** Paved in the survey, but gardens: two houses in Via Marconi. */
export const GARDEN_YARDS = ["yards1173", "yards1124"];
/** Drives from their gates, and the court behind the second house. */
const PAVED: Point[][] = [
  [
    [185.4, 367.8],
    [187.6, 367],
    [188.3, 375.9],
    [186.2, 375.2],
    [185.4, 367.8],
  ],
  [
    [194, 364.6],
    [196.6, 363.6],
    [196.3, 371],
    [198.9, 378.8],
    [210.6, 375],
    [213, 386],
    [201.4, 390.4],
    [195.9, 376],
    [193.8, 371],
    [194, 364.6],
  ],
];
export const GARDEN_TREES: Point[] = [
  [181, 372.6],
  [191.2, 377],
  [195.2, 393.5],
  [215.4, 371.4],
  [213.4, 361.2],
];
export const gardenPaving = (): Feature[] =>
  PAVED.map((ring, i) => ({
    id: `garden-${i}`,
    kind: "surface",
    tags: { surface: "parking", tint: "#b9b1a2" },
    polygons: [[ring]],
  }));

/** Low hedges behind the railings, and flower beds along the fronts. */
export function addGardens(at: At, nav: Navigation) {
  for (const [a, b] of [
    [
      [178.7, 371],
      [183.8, 369.2],
    ],
    [
      [197.6, 364.1],
      [206.5, 361.3],
    ],
    [
      [180.3, 376.4],
      [178.6, 371.6],
    ],
    [
      [216.2, 366],
      [216.8, 378],
    ],
  ] as [Point, Point][])
    trimmed(at, nav, a, b, 0.75);
  const flowers = [
    ["#d8584f", "#f1d36b", "#f4efe2"],
    ["#c77fb0", "#f4efe2", "#e88f4a"],
  ];
  const beds: Point[] = [
    [183.2, 375.4],
    [184.6, 374.2],
    [189.6, 374.4],
    [190.6, 380.6],
    [192.2, 385],
    [199.4, 368.6],
    [200.2, 366.2],
    [203.6, 362.9],
    [206, 362.1],
    [214.6, 367.2],
    [214.3, 374.6],
    [213.9, 378.4],
    [196.4, 390.6],
    [190.6, 397.6],
  ];
  beds.forEach((p, i) => {
    if (nav.isFree(p, 0.3)) shrub(at, p, 0.36 + (i % 3) * 0.06, flowers[i % 2]);
  });
}
