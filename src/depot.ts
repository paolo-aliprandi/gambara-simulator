import { Wall } from "./buildings";
import type { VehicleKind } from "./driving";
import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import type { At } from "./street";
import { elevation } from "./terrain";

/** Coach depot in Via Cadimarco: canopies and rows as in the orthophoto. */
const BLUE = "#35a6cf",
  WHITE = "#e9eef0",
  STEEL = "#7d8788";
/** The canopies stand along the workshop, open towards the yard. */
const EAST = 1.431;
const CANOPIES: { p: Point; wide: number }[] = [
  { p: [2943.9, 2745.3], wide: 16 },
  { p: [2940.9, 2768.6], wide: 14.5 },
];
const DEEP = 9,
  BAYS = 3;
/** The last one: a service road on the map crosses the yard. */
type Parked = [VehicleKind, string, Point, number, true];
const under = CANOPIES.flatMap(({ p, wide }, c) =>
  Array.from({ length: BAYS }, (_, i): Parked => {
    // Across the canopy, from north to south.
    const side = (wide / BAYS) * (1 - i);
    return [
      "autobus",
      (c + i) % 3 === 2 ? WHITE : BLUE,
      [p[0] + Math.cos(EAST) * side, p[1] - Math.sin(EAST) * side],
      EAST,
      true,
    ];
  }),
);
const SOUTH = -0.291;
const rows = [2962.9, 2966.2, 2969.4, 2972.6].flatMap((x, i): Parked[] => [
  ["autobus", i % 3 ? BLUE : WHITE, [x, 2722], SOUTH, true],
  ["autobus", i === 1 || i === 2 ? BLUE : WHITE, [x - 2.7, 2731], SOUTH, true],
]);
export const DEPOT_BUSES: Parked[] = [
  ...under,
  ...rows,
  ["autobus", BLUE, [2943.4, 2756.8], EAST, true],
  ["autobus", BLUE, [2941, 2781.3], EAST, true],
];

export function addDepot(at: At, nav: Navigation, signs: Signs) {
  const SLOPE = 0.06;
  for (const { p, wide } of CANOPIES) {
    const m = new Prop(at(p), p, EAST);
    for (const z of [-DEEP / 2 + 0.3, DEEP / 2 - 0.3]) {
      const top = 3.6 + z * SLOPE;
      for (let i = 0; i <= BAYS; i++) {
        const x = (i / BAYS - 0.5) * (wide - 0.4);
        m.box(x, 0, z, 0.16, top, 0.16, STEEL);
        nav.addObstacle(m.spot(x, z), 0.12);
      }
    }
    // Corrugated sheets, falling towards the workshop.
    const rise = (DEEP * SLOPE) / 2;
    const across = new Prop(at(p), p, EAST - Math.PI / 2);
    const strips = 10;
    for (let i = 0; i < strips; i++)
      across.slab(
        [
          [-DEEP / 2, 3.6 - rise],
          [DEEP / 2, 3.6 + rise],
          [DEEP / 2, 3.7 + rise],
          [-DEEP / 2, 3.7 - rise],
        ],
        (i / strips - 0.5) * wide,
        ((i + 1) / strips - 0.5) * wide,
        i % 2 ? "#4f8ea3" : "#5b9db2",
      );
    m.box(0, 3.5 + rise, DEEP / 2, wide, 0.5, 0.1, BLUE);
  }
  // Board by the gate, facing the road.
  const w = new Wall([2942.3, 2788], [2934.4, 2786.93], at([2938, 2787]));
  const t = w.length / 2;
  for (const k of [-2.2, 2.2])
    w.slab([t + k - 0.07, t + k + 0.07, 0, 2.9], 0.1, STEEL);
  w.slab([t - 2.6, t + 2.6, 2, 2.95], 0.16, BLUE, "detail", 0.02);
  signs.add(
    "ARRIVA · DEPOSITO DI FIESSE",
    w,
    t,
    2.2,
    4.9,
    elevation(w.point(t, 0)),
    BLUE,
    0.18,
    0.6,
    "#ffffff",
  );
}
