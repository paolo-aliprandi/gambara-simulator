import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { facing, type At } from "./street";
import { elevation } from "./terrain";

type Stop = {
  name: string;
  p: Point;
  /** Towards the road. */
  heading: number;
  shelter?: boolean;
  /** Shelter centre behind the unchanged boarding point, in metres. */
  setback?: number;
  /** Of the shelter, in metres, when it is a long one. */
  length?: number;
};
/** Surveyed bus stops, moved out of the carriageway where necessary. */
export const STOPS: Stop[] = [
  { name: "FARMACIA", p: [575.4, 8], heading: -0.53, shelter: true },
  { name: "FARMACIA", p: [563.4, 24.3], heading: Math.PI },
  {
    name: "PIAZZA XXV APRILE",
    p: [143.6, -86.3],
    heading: -0.61,
    shelter: true,
  },
  { name: "PIAZZA XXV APRILE", p: [116.6, -91.8], heading: 2.5 },
  // In Fiesse and Asola they are moved to the nearest kerb.
  { name: "FIESSE CENTRO", p: [2183, 2582.7], heading: 2.46 },
  { name: "VIA SAN ROCCO", p: [2332.4, 2341.7], heading: -2.02 },
  { name: "VIA CADIMARCO", p: [2674.7, 2764.4], heading: 3.03 },
  { name: "VIA ZANARDELLI", p: [2669.8, 2753.8], heading: -0.11 },
  { name: "CADIMARCO", p: [4760.4, 2789.5], heading: -2.99 },
  { name: "CADIMARCO CHIESA", p: [4883.6, 3114.4], heading: -1.46 },
  { name: "SERIOLE", p: [6464, 3015.2], heading: 3.09 },
  { name: "SAN PIETRO", p: [6875.2, 3177.3], heading: -0.51 },
  { name: "VIA CARDUCCI PONTE", p: [9029, 3861.3], heading: -3.12 },
  { name: "VIA CARDUCCI PONTE", p: [9007.9, 3847.6], heading: 0.02 },
  { name: "VIALE DELLA VITTORIA", p: [9314.4, 3480.8], heading: 2.96 },
  { name: "VIALE DELLA VITTORIA", p: [9316.8, 3467.2], heading: -0.18 },
  {
    name: "GOTTOLENGO CENTRO",
    p: [-2018.68, -3784.22],
    heading: 1.47,
    shelter: true,
    setback: 0.9,
  },
  { name: "GOTTOLENGO CENTRO", p: [-1998.1, -3819.77], heading: -1.77 },
  // The long glass roof of the orthophoto, back from the kerb.
  {
    name: "GHEDI PIAZZA ROMA",
    p: [-1234.6, -16268.9],
    heading: 0.18,
    shelter: true,
    setback: 3.6,
    length: 10.5,
  },
];
/** Also on OpenStreetMap, at the nearest kerb; no bus of the game calls here. */
export const OTHER_STOPS: Stop[] = [
  { name: "CAVA", p: [-1052.5, -1569.8], heading: -0.69 },
  { name: "CIMITERO", p: [-531.8, -921], heading: -1.08 },
  { name: "FERMATA", p: [3358.7, -1869.3], heading: 1.96 },
  { name: "FERMATA", p: [3376.7, -1877.6], heading: -0.98 },
  { name: "FERMATA", p: [2772.9, -1801.3], heading: -3.04 },
  { name: "BIVIO PILONI", p: [2062.6, -12], heading: 1.96 },
  { name: "STRADA PER REMEDELLO", p: [2399.5, -5493.6], heading: -0.88 },
  { name: "API", p: [2599.9, -6080.4], heading: 3.04, shelter: true },
  { name: "FERMATA", p: [2748.9, -4297.1], heading: -1.47 },
  { name: "LOC. BOCCHE", p: [2755.2, -4112], heading: 1.67 },
  { name: "VIA VIVERE NEL VERDE", p: [2860.8, -6375.9], heading: 1.28 },
  { name: "AUTO MAGRI", p: [3026.4, -6070.2], heading: -0.29 },
  { name: "VIVAIO", p: [3250.8, -3804.5], heading: -0.69 },
  { name: "CASC. GRILLO", p: [4670, -2715.4], heading: -0.1 },
  { name: "P. ASOLANA", p: [5216.5, -2689.4], heading: -0.1 },
  { name: "CASC. MADONNINA", p: [5626.5, -2663.5], heading: 1.47 },
  { name: "VIA ROSSI", p: [5871.3, -2279.5], heading: 2.06 },
  { name: "LE ARCATE", p: [5994.7, -2619], heading: -1.77 },
  { name: "REMEDELLO SOTTO", p: [6022.6, -789.7], heading: -2.95 },
  { name: "IST. BONSIGNORI", p: [6042.3, -2911.7], heading: 1.57 },
  { name: "VIA TONINI", p: [6152.3, -3033.1], heading: 1.57 },
  { name: "VIA TONINI", p: [6167.9, -3165.7], heading: -1.57 },
  { name: "REMEDELLO", p: [6186.3, -2648.8], heading: 1.57 },
  { name: "BIVIO BAGNOLO", p: [-1451.5, -16849.7], heading: 1.37 },
  { name: "VILLAGGIO AZZURRO", p: [-1785.3, -16317.2], heading: -0.1 },
  {
    name: "VILLAGGIO AZZURRO",
    p: [-1790.3, -16319.2],
    heading: -1.77,
    shelter: true,
  },
  { name: "FERMATA", p: [-1864.3, -17560.3], heading: 2.36 },
  { name: "CAMPAGNOLA", p: [-1895.2, -17614.5], heading: -0.88 },
  { name: "VIA RISORGIMENTO", p: [-1959.9, -16209.5], heading: 2.95 },
  { name: "BIVIO BORGOSATOLLO", p: [-2711.7, -18484.2], heading: -0.79 },
  { name: "STRADA LENO 12", p: [-3045.1, -16189.7], heading: 2.95 },
  { name: "S.P. 25", p: [-3310.7, -19117.4], heading: 2.36 },
  { name: "ZONA INDUSTRIALE", p: [-660.3, -15471], heading: -0.98 },
  { name: "VIA MATTEOTTI 43", p: [-925.9, -15858.3], heading: 1.57 },
  { name: "VIA MATTEOTTI 12", p: [-982.3, -16252.1], heading: -0.98 },
  { name: "BELVEDERE", p: [1552.1, -16163.6], heading: 2.16 },
  { name: "CASCINA CANALE", p: [259.4, -12851.2], heading: 1.87 },
  { name: "PONTEROSSO", p: [411.6, -12367.1], heading: -1.28 },
  { name: "ISORELLA CENTRO", p: [2282.6, -5943.8], heading: -1.37 },
];
const FRAME = "#3b4246",
  GLASS = "#8fa5ad",
  BLUE = "#1f5fae",
  WHITE = "#ffffff";

/** Blue sign with a bus on it, and the timetable below. */
function pole(m: Prop, x: number, z: number) {
  m.bar([x, 0, z], [x, 2.9, z], 0.04, 0.04, "#4f9ac0", 6);
  for (const side of [-1, 1]) {
    const box = (
      u: number,
      y: number,
      w: number,
      h: number,
      color: string,
      out: number,
    ) => m.box(x + u, y, z + side * out, w, h, 0.03, color);
    box(0, 2.15, 0.56, 0.75, BLUE, 0.05);
    box(0, 2.42, 0.42, 0.3, WHITE, 0.07);
    box(0, 2.54, 0.34, 0.12, BLUE, 0.09);
    for (const wheel of [-0.12, 0.12])
      box(wheel, 2.36, 0.09, 0.09, WHITE, 0.07);
    box(0, 1.25, 0.34, 0.48, "#f3f1ea", 0.05);
  }
}

function shelter(m: Prop, nav: Navigation, length: number) {
  const [half, back, front] = [length / 2, -0.65, 0.65],
    bays = Math.round(length / 1.2),
    bay = length / bays,
    benches = Math.round(length / 3.6);
  m.box(0, 2.35, 0, length + 0.3, 0.12, 1.6, FRAME);
  for (const x of [-half, half])
    for (const z of [back, front]) m.box(x, 0, z, 0.08, 2.4, 0.08, FRAME);
  // Panes, with the posts between them.
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * bay - half;
    m.box(x, 0.3, back, bay - 0.1, 1.8, 0.03, GLASS);
    if (i) m.box(x - bay / 2, 0, back, 0.06, 2.35, 0.06, FRAME);
  }
  m.box(-half, 0.3, 0, 0.03, 1.8, 1.15, GLASS);
  for (let i = 0; i < benches; i++) {
    const x = ((i + 0.5) * length) / benches - half;
    m.box(x, 0.42, back + 0.3, 2.8, 0.06, 0.38, "#9b7448");
    for (const leg of [-1.1, 1.1])
      m.box(x + leg, 0, back + 0.3, 0.07, 0.42, 0.32, FRAME);
  }
  nav.addWall(m.spot(-half, back), m.spot(half, back));
  nav.addWall(m.spot(-half, back), m.spot(-half, front));
}

export function addStops(at: At, nav: Navigation, signs: Signs) {
  for (const stop of [...STOPS, ...OTHER_STOPS]) {
    const { name, p, heading, setback = 0, length = 3.6 } = stop;
    const centre: Point = [
      p[0] - Math.sin(heading) * setback,
      p[1] - Math.cos(heading) * setback,
    ];
    const m = new Prop(at(centre), centre, heading, "detail");
    if (!stop.shelter) {
      pole(m, 0, 0);
      continue;
    }
    shelter(m, nav, length);
    // The sign stays by the kerb when the shelter is far from it.
    if (setback > 2) pole(m, 2.8, setback - 0.2);
    else pole(m, length / 2 + 0.55, 0.3);
    const board = facing(
      m.spot(-1.8, 0.81),
      m.spot(1.8, 0.81),
      m.spot(0, 5),
      at(centre),
    );
    signs.add(
      name,
      board,
      board.length / 2,
      2.3,
      3.4,
      elevation(centre),
      BLUE,
      0.03,
      0.32,
    );
  }
}
