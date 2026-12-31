import type { Wall } from "./buildings";
import type { Point } from "./geo";
import { onWall, pane, Site } from "./site";
import { station } from "./services";
import type { Works } from "./town-code";
import type { Feature, WorldData } from "./types";

const BLUE = "#2a6fbf",
  WHITE = "#f4f4f0",
  STONE = "#e6e0d2",
  BRICK = "#cf6a42",
  RAILING = "#c6cacb",
  CONCRETE = "#d9d6cb",
  GLASS = "#33454f";
type Canopy = Parameters<typeof station>[0];

const ESSO = Math.atan2(-0.72, 0.69),
  SIA = Math.atan2(-0.42, -0.91),
  RING_ROAD = Math.atan2(0.94, 0.35);
const sia = {
  name: "Sia Fuel",
  heading: SIA,
  height: 5,
  fascia: BLUE,
  stripe: WHITE,
  ink: WHITE,
  pump: WHITE,
};
const esso = {
  name: "Esso",
  heading: ESSO,
  height: 5,
  fascia: "#d5202b",
  stripe: WHITE,
  ink: WHITE,
  pump: "#d5202b",
  board: "#1c4aa0",
};
const ringRoad = {
  name: "IP",
  heading: RING_ROAD,
  height: 5,
  fascia: "#3f86cf",
  stripe: WHITE,
  ink: WHITE,
  pump: BLUE,
};
/** Canopies as in the aerial photo; three of the forecourts have an L of two. */
export const GHEDI_FUEL: Canopy[] = [
  {
    ...sia,
    centre: [-2211.5, -15134.8],
    width: 19.6,
    depth: 11.3,
    islands: [
      { z: 2.2, pumps: [-6, -3.4, 3.4, 6] },
      { z: -3, pumps: [-4.6, 4.6] },
    ],
    pillars: [
      [-4.7, 2.2],
      [4.7, 2.2],
      [0, -3],
    ],
    sign: [-2222, -15148],
  },
  {
    ...sia,
    centre: [-2202.8, -15128.4],
    width: 9.4,
    depth: 7,
    islands: [{ z: 0, pumps: [-1.8, 1.8] }],
    pillars: [[0, 0]],
    sign: null,
  },
  {
    ...esso,
    centre: [-2198.2, -17949.7],
    width: 9.5,
    depth: 21,
    islands: [
      { z: 5.6, pumps: [-1.7, 1.7] },
      { z: -3.6, pumps: [-1.7, 1.7] },
    ],
    pillars: [
      [0, 5.6],
      [0, -3.6],
    ],
    sign: [-2198, -17931],
  },
  {
    ...esso,
    centre: [-2204.4, -17960.2],
    width: 13,
    depth: 7.8,
    islands: [{ z: 0, pumps: [-3, 1] }],
    pillars: [[-1, 0]],
    sign: null,
  },
  {
    name: "IP",
    centre: [-1688, -16150.6],
    heading: Math.atan2(0.25, -0.97),
    width: 11.2,
    depth: 7,
    height: 4.8,
    fascia: "#3d6ea8",
    stripe: "#e8762c",
    ink: WHITE,
    pump: "#e4e8ea",
    islands: [{ z: 0, pumps: [-2.2, 2.2] }],
    pillars: [[0, 0]],
    sign: null,
  },
  {
    name: "Retitalia",
    centre: [-2547.6, -18277.8],
    heading: Math.atan2(0.7, -0.72),
    width: 8,
    depth: 8,
    height: 4.8,
    fascia: "#1d4fa8",
    stripe: "#a9cbe6",
    ink: WHITE,
    pump: WHITE,
    islands: [{ z: 0, pumps: [-1.7, 1.7] }],
    pillars: [[0, 0]],
    sign: [-2556, -18297],
    board: "#1d4fa8",
  },
  {
    ...ringRoad,
    centre: [-3144, -16564.6],
    width: 10,
    depth: 17,
    islands: [
      { z: 4.4, pumps: [-1.7, 1.7] },
      { z: -3.8, pumps: [-1.7, 1.7] },
    ],
    pillars: [
      [0, 4.4],
      [0, -3.8],
    ],
    sign: [-3129, -16570],
  },
  {
    ...ringRoad,
    centre: [-3144.7, -16575.4],
    width: 9.4,
    depth: 7.8,
    islands: [{ z: 0, pumps: [-1.7, 1.7] }],
    pillars: [[0, 0]],
    sign: null,
  },
];
const FORECOURT: Point[] = [
  [-3142, -16602],
  [-3121, -16596],
  [-3114.5, -16596],
  [-3118, -16590],
  [-3132.5, -16544],
  [-3132, -16538],
  [-3138, -16531],
  [-3150, -16547],
  [-3156, -16559],
  [-3148, -16584],
  [-3142, -16602],
];
export const POOL = "gh-v6813",
  BARRACKS = "gh-v1978",
  BARRACKS_WING = "gh-v1509";

export function retouchGhediServices(town: WorldData) {
  const paving: Feature = {
    id: "gh-ip-forecourt",
    kind: "surface",
    tags: { surface: "asphalt" },
    polygons: [[FORECOURT]],
  };
  town.features.push(paving);
  town.trees = town.trees.filter(([x, z]) =>
    GHEDI_FUEL.every(
      ({ centre: c, width, depth }) =>
        Math.hypot(x - c[0], z - c[1]) > Math.hypot(width, depth) / 2 + 1.5,
    ),
  );
}

/** Grey slab with a pale railing between two points of a wall. */
function balcony(w: Wall, from: number, to: number, y: number) {
  const [t0, t1] = [Math.min(from, to), Math.max(from, to)];
  w.slab([t0, t1, y, y + 0.2], 1.25, "#55585a");
  const m = onWall(w, (t0 + t1) / 2),
    half = (t1 - t0) / 2;
  const n = Math.round((t1 - t0) / 0.2);
  for (let i = 0; i <= n; i++)
    m.box(-half + (i * 2 * half) / n, y + 0.2, 1.2, 0.03, 0.95, 0.03, RAILING);
  m.box(0, y + 1.13, 1.2, half * 2, 0.06, 0.07, RAILING);
}

/** Brick on both sides of a pale stone centre with the two doors. */
function barracks({ data, at, signs }: Works) {
  const window = { frame: STONE, glass: "#3b3a38", border: 0.12 };
  for (const [id, p] of [
    [BARRACKS, [-1440.2, -16394.7]],
    [BARRACKS_WING, [-1429, -16393.9]],
  ] as [string, Point][]) {
    const site = new Site(data, at, id);
    // Wide white eaves all round.
    for (const eave of site.walls())
      eave.slab([-0.9, eave.length + 0.9, 12.15, 12.55], 0.95, "#f1f0ea");
    const w = site.wall(p),
      L = w.length,
      main = id === BARRACKS;
    // Towards the crossroads the wall starts at its western end.
    const west = w.point(0, 0)[0] < w.point(L, 0)[0];
    const from = (t: number) => (west ? t : L - t);
    const c = from(8.4);
    w.slab([0, L, 0, 1.5], 0.08, STONE);
    for (const y of [4.7, 7.7, 10.7]) w.slab([0, L, y, y + 0.22], 0.1, STONE);
    const stone = (t: number) => main && Math.abs(t - c) < 3.4;
    if (main) w.slab([c - 3.2, c + 3.2, 0, 12.3], 0.14, "#efece3");
    const n = Math.round(L / 3.1);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * L) / n;
      if (stone(t)) continue;
      w.panel("detail", [t - 0.7, t + 0.7, 0.45, 1.15], 0.12, "#2c2f30");
      pane(w, [t, 2.1, 1.5, 1.5], { ...window, bars: true });
      for (const y of [5.3, 8.3])
        pane(w, [t, y, 1.3, 1.7], { ...window, roller: [0.45, "#8a4b33"] });
    }
    if (!main) continue;
    for (const k of [-1.3, 1.3])
      for (const y of [5.2, 8.2, 11])
        pane(w, [c + k, y, 1.2, y > 10 ? 0.9 : 1.7], {
          ...window,
          out: 0.12,
          roller: [0.4, "#dfe3e2"],
        });
    const door = (t: number, width: number, color: string) => {
      w.slab([t - width / 2, t + width / 2, 0, 2.75], 0.2, color);
      w.panel("detail", [t - 0.03, t + 0.03, 0, 2.7], 0.22, "#2c1d14");
    };
    const m = onWall(w, c, 0.1);
    door(from(7), 1.7, "#7a3320");
    door(from(10), 2, "#5b4028");
    // Emblem of the Republic over the door, under the canopy.
    onWall(w, from(7), 0.2).slab(
      Array.from({ length: 12 }, (_, i): [number, number] => {
        const a = (i * Math.PI) / 6;
        return [Math.cos(a) * 0.32, 3.4 + Math.sin(a) * 0.42];
      }),
      0,
      0.05,
      "#f6f6f2",
    );
    m.box(0, 4.15, 0.65, 7, 0.22, 1.4, "#6a6660");
    // Balconies round the corner on both floors, more beyond the stone bay.
    for (const y of [4.55, 7.55]) {
      balcony(w, from(-1.25), from(4.6), y);
      balcony(w, from(12.2), from(L - 0.3), y);
    }
    const flag = onWall(w, from(5.6), 0.15);
    flag.bar([0, 4.6, 0], [0, 6.2, 1.1], 0.03, 0.03, "#d8d5cc", 5);
    for (const [i, color] of ["#2f8f4e", "#f4f4f0", "#c9302c"].entries())
      flag.box(0, 4.75, 0.5 + i * 0.3, 0.03, 0.85, 0.3, color);
    signs.add(
      "CARABINIERI",
      w,
      c,
      3.78,
      3.6,
      site.floor,
      "#16305c",
      0.2,
      0.36,
      "#ffffff",
    );
    // Side on Via Cesare Battisti: three windows a floor, balconies south.
    const side = site.wall([-1448.1, -16401.4]);
    const S = side.length;
    const south = side.point(0, 0)[1] > side.point(S, 0)[1];
    const at3 = (t: number) => (south ? t : S - t);
    side.slab([0, S, 0, 1.5], 0.08, STONE);
    for (const y of [4.7, 7.7, 10.7])
      side.slab([0, S, y, y + 0.22], 0.1, STONE);
    for (const t of [2, 6, 10].map(at3)) {
      side.panel("detail", [t - 0.7, t + 0.7, 0.45, 1.15], 0.12, "#2c2f30");
      pane(side, [t, 2.1, 1.5, 1.5], { ...window, bars: true });
      for (const y of [5.3, 8.3])
        pane(side, [t, y, 1.3, 1.7], { ...window, roller: [0.6, "#b99a78"] });
    }
    for (const y of [4.55, 7.55]) balcony(side, at3(-1.25), at3(8), y);
  }
}

/** Low concrete hall: deep fascia, dark glazing, a gabled porch. */
function pool({ data, at, nav, signs }: Works) {
  const site = new Site(data, at, POOL);
  const front = site.wall([-2111.6, -15997]);
  for (const w of site.walls()) {
    const L = w.length;
    w.slab([-0.2, L + 0.2, 7, 9.3], 0.55, CONCRETE);
    w.slab([-0.2, L + 0.2, 6.75, 7], 0.35, "#a9a699");
    if (L < 4) continue;
    const n = Math.max(1, Math.round(L / 3.4));
    for (let i = 0; i < n; i++) {
      const a = (i * L) / n,
        b = ((i + 1) * L) / n;
      if (nav.heightAt(w.point((a + b) / 2, 0.6)) > 3) continue;
      w.slab([a + 0.15, b - 0.15, 1.1, 5.2], 0.06, GLASS);
      w.panel("detail", [a + 0.15, b - 0.15, 3.1, 3.2], 0.09, "#6b7a80");
      w.slab([a + 0.15, b - 0.15, 5.2, 6.75], 0.1, "#cbbf9f");
      w.slab([a - 0.15, a + 0.15, 0, 6.75], 0.2, "#5a5f5e");
    }
  }
  const c = front.length / 2,
    m = onWall(front, c, 0.3);
  for (const x of [-3.3, 3.3]) m.box(x, 0, 0.5, 0.8, 9.3, 1, CONCRETE);
  m.slab(
    [
      [-3.9, 8.2],
      [3.9, 8.2],
      [3.9, 9.4],
      [0, 11],
      [-3.9, 9.4],
    ],
    0,
    1.1,
    "#e4e1d6",
  );
  m.box(0, 0, 0, 5.8, 8.2, 0.2, GLASS);
  for (const x of [-1.45, 0, 1.45])
    m.box(x, 0, 0.12, 0.08, 8.2, 0.08, "#8b9598");
  m.box(0, 0, 0.14, 2.6, 2.5, 0.1, "#2f6b52");
  signs.add(
    "PISCINA",
    front,
    c,
    8.5,
    5.6,
    site.floor,
    "#1f6fa8",
    1.44,
    0.75,
    "#ffffff",
  );
}

export function addGhediServices(works: Works) {
  for (const canopy of GHEDI_FUEL)
    station(canopy, works.at, works.nav, works.signs, works.fuel);
  barracks(works);
  pool(works);
}
export const SERVICE_STYLES: [id: string, wall: string, roof: string][] = [
  [BARRACKS, BRICK, "#97938b"],
  [BARRACKS_WING, BRICK, "#97938b"],
  [POOL, "#cfccc0", "#c2c9c9"],
];
