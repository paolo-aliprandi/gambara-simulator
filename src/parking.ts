import type { VehicleKind } from "./driving";
import type { Point } from "./geo";
import type { MeshBuilder } from "./mesh";
import type { Navigation } from "./navigation";
import { sign, type At } from "./street";

type Row = {
  /** Wall the cars point at, with the street on the side of `street`. */
  wall: [Point, Point];
  street: Point;
  /** Distance along the wall of the first bay. */
  start: number;
  bays: number;
  /** How far from the wall the bays begin. */
  gap: number;
  /** Colours of the parked cars: null for a free bay. */
  cars: ([VehicleKind, string] | null)[];
};
const ZEBRA: [Point, Point] = [
  [568.4, 9.2],
  [567, 17.8],
];
const BAY = 2.55,
  DEPTH = 4.7;

/** Front of the Farmacia Losio, its western side and the square beside it. */
const ROWS: Row[] = [
  {
    wall: [
      [568.9, 4.6],
      [556.9, -2.3],
    ],
    street: [558, 12],
    start: 1.2,
    bays: 4,
    gap: 0.9,
    cars: [
      ["utilitaria", "#c9ced0"],
      ["berlina", "#9a5a35"],
      ["utilitaria", "#4a5560"],
      null,
    ],
  },
  {
    wall: [
      [580.5, -6.02],
      [592.86, -0.14],
    ],
    street: [584, 10],
    start: 0.9,
    bays: 4,
    gap: 0.7,
    cars: [
      ["berlina", "#2b2f36"],
      ["utilitaria", "#f2f2ee"],
      null,
      ["berlina", "#eceeec"],
    ],
  },
];

function axes({ wall: [a, b], street }: Row) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const side =
    (street[0] - a[0]) * -d[1] + (street[1] - a[1]) * d[0] > 0 ? 1 : -1;
  const out: Point = [-d[1] * side, d[0] * side];
  const at = (t: number, o: number): Point => [
    a[0] + d[0] * t + out[0] * o,
    a[1] + d[1] * t + out[1] * o,
  ];
  return { at, out };
}

/** Cars standing nose to the wall. */
export const PHARMACY_CARS = ROWS.flatMap((row) => {
  const { at, out } = axes(row);
  return row.cars.flatMap(
    (car, i): [VehicleKind, string, Point, number, boolean][] =>
      car
        ? [
            [
              ...car,
              at(row.start + (i + 0.5) * BAY, row.gap + DEPTH / 2),
              Math.atan2(-out[0], -out[1]),
              true,
            ],
          ]
        : [],
  );
});

/** Four rows visible in the regional orthophoto, with two central back-to-back rows. */
export const MANGERI_BAYS = [3712.85, 3722.85, 3727.55, 3737.55].flatMap(
  (z, row) =>
    Array.from({ length: 20 }, (_, i) => ({
      point: [9151.5 + (i + 0.5) * BAY, z] as Point,
      heading: row % 2 ? Math.PI : 0,
      accessible: row === 0 && i < 2,
      occupied: i > 2 && (i + row * 3) % 7 === 0,
    })),
);
export const MANGERI_CARS = MANGERI_BAYS.filter((b) => b.occupied).map(
  ({ point, heading }, i): [VehicleKind, string, Point, number] => [
    i % 2 ? "berlina" : "utilitaria",
    ["#e6e5df", "#49647d", "#8c3d31"][i % 3],
    point,
    heading,
  ],
);

export function addMangeriParking(
  at: At,
  nav: Navigation,
  paving: { marks: MeshBuilder },
) {
  for (const {
    point: [x, z],
    heading,
    accessible,
  } of MANGERI_BAYS) {
    const color = accessible ? "#3d82c4" : "#efede5";
    const back = z - (Math.cos(heading) * DEPTH) / 2;
    for (const side of [-1, 1])
      paving.marks.ribbon(
        [
          [x + (side * BAY) / 2, z - DEPTH / 2],
          [x + (side * BAY) / 2, z + DEPTH / 2],
        ],
        0.1,
        color,
        false,
      );
    paving.marks.ribbon(
      [
        [x - BAY / 2, back],
        [x + BAY / 2, back],
      ],
      0.1,
      color,
      false,
    );
  }
  sign(at, nav, [9149.2, 3710.5], -Math.PI / 2, "parking");
  sign(at, nav, [9155, 3709.4], Math.PI, "disabled");
}

export function addPharmacyParking(paving: { marks: MeshBuilder }) {
  const paint = (a: Point, b: Point) =>
    paving.marks.ribbon([a, b], 0.12, "#efede5", false);
  for (const row of ROWS) {
    const { at } = axes(row);
    for (let i = 0; i <= row.bays; i++) {
      const t = row.start + i * BAY;
      paint(at(t, row.gap), at(t, row.gap + DEPTH));
    }
  }
  // Zebra crossing over Via Mantova, next to the parked cars.
  const [first, last] = ZEBRA;
  const l = Math.hypot(last[0] - first[0], last[1] - first[1]);
  const across: Point = [(last[0] - first[0]) / l, (last[1] - first[1]) / l];
  for (let s = 0.4; s < l; s += 1) {
    const p: Point = [first[0] + across[0] * s, first[1] + across[1] * s];
    const end = (k: number): Point => [
      p[0] + across[1] * k,
      p[1] - across[0] * k,
    ];
    paving.marks.ribbon([end(-1.6), end(1.6)], 0.5, "#f1efe8", false);
  }
}
