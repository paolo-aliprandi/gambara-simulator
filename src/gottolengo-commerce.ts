import { Wall } from "./buildings";
import type { FuelPumps } from "./fuel";
import { pointInPolygon, type Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { glazing, station } from "./services";
import type { Front, Signs } from "./shops";
import { bench, dress, onWall, planter, Site } from "./site";
import { facing, outward, type At, type Paving } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

const WHITE = "#eeeae0",
  RED = "#bd292b",
  STEEL = "#a9adae",
  DARK = "#343b3e";

export const GOTTOLENGO_STATIONS: Parameters<typeof station>[0][] = [
  {
    name: "TAMOIL",
    centre: [-2189.82, -4172.12],
    heading: -1.154,
    width: 7,
    depth: 7.2,
    height: 4.2,
    fascia: "#f0eee7",
    stripe: "#d22a30",
    ink: "#234f97",
    pump: "#e5e9ec",
    islands: [{ z: 0, pumps: [-1.8, 1.8] }],
    pillars: [[0, 0]],
    sign: [-2199, -4175],
    board: "#234f97",
  },
  {
    name: "COSTANTIN",
    centre: [-2148.4, -4099.7],
    heading: -1.159,
    width: 10.7,
    depth: 16,
    height: 4.6,
    fascia: "#1d4e82",
    stripe: "#ed812b",
    ink: "#fff5e7",
    pump: "#e4e6e3",
    islands: [
      { z: -4, pumps: [-2.5, 2.5] },
      { z: 4, pumps: [-2.5, 2.5] },
    ],
    pillars: [
      [0, -4],
      [0, 4],
    ],
    sign: [-2161, -4104],
    board: "#1d4e82",
  },
];

function trolleys(at: At, nav: Navigation, p: Point, heading: number) {
  if (!nav.isFree(p, 1.8) || nav.roadClearance(p) < 1.5) return;
  const m = new Prop(at(p, elevation(p)), p, heading, "detail");
  for (const x of [-1.8, 1.8])
    for (const z of [-0.9, 0.9]) m.box(x, 0, z, 0.08, 2.25, 0.08, STEEL);
  m.box(0, 2.25, 0, 4, 0.1, 2.2, "#b3cbd1");
  for (let k = 0; k < 6; k++) {
    const x = -1.2 + k * 0.45;
    m.box(x, 0.45, 0, 0.35, 0.5, 0.7, STEEL, -0.035);
    m.box(x, 0.95, -0.4, 0.38, 0.07, 0.08, RED);
    for (const z of [-0.3, 0.3])
      m.bar([x - 0.12, 0.16, z], [x + 0.12, 0.16, z], 0.1, 0.1, DARK, 6);
  }
  nav.addObstacle(p, 1.65);
}

function supermarket(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
  paving: Paving,
  f: Front,
) {
  const coop = f.place.name === "Coop di Gottolengo";
  const site = new Site(data, at, coop ? "go-v3096" : "go-ins-store");
  const color = coop ? "#e4dfd4" : "#ebe8df";
  const shells = coop ? ["go-v3096", "go-v3217"] : ["go-ins-store"];
  for (const id of shells) {
    const shell = new Site(data, at, id),
      height = Number(data.features.find((b) => b.id === id)!.tags.height);
    shell.layers().plain.cap([shell.ring], height + 0.03, "#b8bdb8");
    for (const w of shell.walls()) {
      w.panel("plaster", [0, w.length, 0, height], 0.025, color);
      w.slab([0, w.length, 0, 0.4], 0.09, "#a5a59d");
      w.slab(
        [0, w.length, height - 0.65, height + 0.15],
        0.16,
        coop ? WHITE : RED,
      );
      for (let t = 5; t < w.length - 1; t += 5) {
        w.slab([t - 0.035, t + 0.035, 0.4, height - 0.65], 0.045, "#bdbbb2");
        if (coop && nav.heightAt(w.point(t, 0.7)) < 0.5)
          w.slab([t - 0.15, t + 0.15, 0.4, height - 0.65], 0.12, "#d4cfc3");
      }
      if (id === "go-v3217" && w.length > 12 && w.dir[1] < -0.7)
        w.opening("sectional", w.length / 2, 0, 3.8, 3.5, 0, 0.08);
    }
  }
  const w = new Wall(f.a, f.b, site.layers()),
    L = w.length,
    band = coop ? WHITE : RED;
  glazing(w, [0.5, L - 0.5, 0.25, 3.2], {
    frame: coop ? RED : DARK,
    bay: 2,
    door: Math.floor((f.t - 0.5) / ((L - 1) / Math.round((L - 1) / 2))),
  });
  w.slab([0, L, 3.5, 4.8], 0.22, band);
  signs.add(
    coop ? "coop" : "IN'S MERCATO",
    w,
    L / 2,
    3.62,
    L - 2,
    site.floor,
    band,
    0.25,
    1.05,
    coop ? RED : WHITE,
  );
  const a = Math.max(0.3, f.t - 3.4),
    b = Math.min(L - 0.3, f.t + 3.4);
  w.slab([a, b, 3.15, 3.32], 2.2, coop ? RED : "#6b6d69");
  for (const t of [a + 0.2, b - 0.2]) {
    const p = w.point(t, 2);
    onWall(w, t, 2).box(0, 0, 0, 0.12, 3.15, 0.12, STEEL);
    nav.addObstacle(p, 0.12);
  }
  paving.asphalt.ribbon(
    [w.point(0.2, 1.2), w.point(L - 0.2, 1.2)],
    1.7,
    "#c8c0b1",
  );
  const trolley = [-1, 1]
    .map((s) => w.point(Math.max(2.5, Math.min(L - 2.5, f.t + s * 9)), 4.2))
    .find((p) => nav.isFree(p, 1.8) && nav.roadClearance(p) > 1.5);
  if (trolley) trolleys(at, nav, trolley, outward(w));
  for (let k = -3; k <= 3; k++) {
    const t = f.t + k * 2.7;
    if (t < 1 || t > L - 1) continue;
    const corners = [-1.2, 1.2].flatMap((x) =>
      [7, 12.2].map((z) => w.point(t + x, z)),
    );
    if (
      corners.some(
        (p) =>
          !nav.isFree(p, 0.4) ||
          nav.roadClearance(p) < 1.2 ||
          !["parking", "yard"].includes(nav.groundAt(p)),
      )
    )
      continue;
    for (const s of [-1.2, 1.2])
      paving.marks.ribbon(
        [w.point(t + s, 7), w.point(t + s, 12.2)],
        0.1,
        WHITE,
        false,
      );
    paving.marks.ribbon(
      [w.point(t - 1.2, 12.2), w.point(t + 1.2, 12.2)],
      0.1,
      WHITE,
      false,
    );
  }
}

function pacetti(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const office = new Site(data, at, "go-v1291");
  dress(office, nav, {
    pitch: 3.5,
    rows: [1.1, 5.2].map((y) => ({
      y,
      w: 2.3,
      h: 2,
      pane: { frame: "#b9b8af", glass: "#4b6471" },
    })),
    bands: [
      [0, 0.45, 0.09, "#b4b1a7"],
      [4.1, 4.6, 0.15, "#bab9b0"],
      [8.6, 9.1, 0.3, "#a09f95"],
    ],
    ends: { width: 0.5, color: "#b5b4aa", top: 8.6 },
  });
  const showroom = new Site(data, at, "go-v2002");
  const w = showroom.walls().find((w) => w.length > 50 && -w.dir[0] > 0.8)!;
  const b = w.length - 0.8,
    a = Math.max(0.8, b - 34);
  glazing(w, [a, b, 0.2, 4.05], {
    frame: "#deded4",
    bay: 3.8,
    bare: true,
    door: 5,
  });
  w.slab([a, b, 4.1, 4.9], 0.35, "#e5b92b");
  w.slab([a, b, 4.9, 6.1], 0.36, WHITE);
  signs.add(
    "Automobili PACETTI",
    w,
    (a + b) / 2,
    5.05,
    b - a - 2,
    showroom.floor,
    WHITE,
    0.4,
    0.85,
    "#292d2f",
  );
  signs.add(
    "OPEL",
    w,
    (a + b) / 2,
    4.18,
    8,
    showroom.floor,
    "#e5b92b",
    0.4,
    0.6,
    "#292d2f",
  );
  const p: Point = [-1858, -3178];
  if (nav.isFree(p, 0.4)) {
    const m = new Prop(at(p, elevation(p)), p, 0.195);
    m.box(0, 0, 0, 0.2, 6.4, 0.2, STEEL);
    m.box(0, 4.4, 0, 1.8, 2.5, 0.25, "#e5b92b");
    const face = facing(
      m.spot(-0.9, 0.14),
      m.spot(0.9, 0.14),
      m.spot(0, 3),
      at(p, elevation(p)),
    );
    signs.add(
      "OPEL",
      face,
      0.9,
      5.25,
      1.6,
      elevation(p),
      "#e5b92b",
      0.03,
      0.4,
      DARK,
    );
    nav.addObstacle(p, 0.2);
  }
}

function barBrescia(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  dress(new Site(data, at, "go-v1102"), nav, {
    pitch: 3.2,
    rows: [1.2, 5.1, 9].map((y) => ({
      y,
      w: 1.3,
      h: 2,
      pane: { frame: WHITE, leaves: "#365e77", border: 0.1 },
    })),
    bands: [
      [0, 0.4, 0.08, "#b8ab96"],
      [4.2, 4.4, 0.12, WHITE],
      [8.2, 8.4, 0.12, WHITE],
      [12.3, 12.6, 0.18, WHITE],
    ],
  });
  const site = new Site(data, at, "go-v1327"),
    w = site.wall([-2071, -3896]),
    L = w.length;
  glazing(w, [0.2, L - 0.2, 0.15, 2.7], {
    frame: "#486778",
    bay: 1.8,
    door: 1,
  });
  w.slab([0, L, 2.7, 3.5], 0.18, "#225a79");
  signs.add(
    "BAR BRESCIA",
    w,
    L / 2,
    2.83,
    L - 0.5,
    site.floor,
    "#225a79",
    0.2,
    0.55,
    WHITE,
  );
  for (let t = 0; t < L; t += 0.6)
    w.slab(
      [t, Math.min(L, t + 0.6), 2.6, 2.7],
      1.8,
      Math.round(t / 0.6) % 2 ? WHITE : "#77b7d4",
    );
  for (const t of [1.5, L - 1.5]) {
    const p = w.point(t, 3.2);
    if (!nav.isFree(p, 0.8) || nav.roadClearance(p) < 1.2) continue;
    const m = new Prop(at(p, elevation(p)), p, outward(w), "detail");
    m.bar([0, 0.7, 0], [0, 0.76, 0], 0.45, 0.45, "#d4c3a5", 12);
    m.box(0, 0, 0, 0.1, 0.7, 0.1, DARK);
    for (const s of [-1, 1]) {
      m.box(s * 0.7, 0.4, 0, 0.4, 0.06, 0.4, "#6d4435");
      m.box(s * 0.88, 0.45, 0, 0.06, 0.45, 0.4, "#6d4435");
    }
    nav.addObstacle(p, 0.7);
  }
}

function piazzetta(data: WorldData, at: At, nav: Navigation, paving: Paving) {
  const squares = ["go-w70", "go-w174", "go-w510"].map(
    (id) => data.features.find((f) => f.id === id)!.polygons![0],
  );
  const inside = (p: Point) =>
    squares.some((square) => pointInPolygon(p, square));
  for (const square of squares) paving.asphalt.cap(square, 0.035, "#c7bfae");
  for (let z = -3824; z < -3766; z += 3)
    for (let x = -2018; x < -1960; x += 3)
      if (inside([x, z]) && inside([x + 1.2, z]))
        paving.marks.ribbon(
          [
            [x, z],
            [x + 1.2, z],
          ],
          0.055,
          "#e7dfd0",
          false,
        );
  for (const p of [
    [-2016.6, -3776.3],
    [-2015.6, -3762],
    [-1986.2, -3776],
  ] as Point[])
    if (inside(p) && nav.roadClearance(p) > 1.5)
      bench(at, nav, p, -Math.PI / 2);
  for (const p of [
    [-2015.3, -3774.7],
    [-2015.2, -3758],
    [-1985.4, -3773],
  ] as Point[])
    if (inside(p) && nav.roadClearance(p) > 1.5) planter(at, nav, p, 0.55);
  bench(at, nav, [-1983, -3747], -Math.PI / 2);
  bench(at, nav, [-1983, -3783], -Math.PI / 2);
  for (const p of [
    [-1983, -3753],
    [-1983, -3743],
  ] as Point[])
    planter(at, nav, p, 0.55);
}

export function addGottolengoCommerce(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
  paving: Paving,
  fronts: Front[],
  fuel: FuelPumps,
) {
  for (const f of fronts)
    if (
      ["IN's Mercato di Gottolengo", "Coop di Gottolengo"].includes(
        f.place.name,
      )
    )
      supermarket(data, at, nav, signs, paving, f);
  pacetti(data, at, nav, signs);
  barBrescia(data, at, nav, signs);
  piazzetta(data, at, nav, paving);
  for (const o of GOTTOLENGO_STATIONS) {
    const m = new Prop(at(o.centre, elevation), o.centre, o.heading);
    const outline = [
      m.spot(-o.width / 2 - 2, -o.depth / 2 - 2),
      m.spot(o.width / 2 + 2, -o.depth / 2 - 2),
      m.spot(o.width / 2 + 2, o.depth / 2 + 3),
      m.spot(-o.width / 2 - 2, o.depth / 2 + 3),
    ];
    paving.asphalt.cap([[...outline, outline[0]]], 0.025, "#999b95");
    station(o, at, nav, signs, fuel);
    const p = m.spot(-o.width / 2 - 2.5, -o.depth / 2 - 2);
    if (!nav.isFree(p, 1.8) || nav.roadClearance(p) < 1) continue;
    const kiosk = new Prop(at(p, elevation(p)), p, o.heading);
    kiosk.box(0, 0, 0, 3.2, 2.6, 2.8, WHITE);
    kiosk.box(0, 2.6, 0, 3.5, 0.2, 3.1, o.fascia);
    kiosk.box(0, 0.65, 1.41, 2.7, 1.6, 0.05, "#537385");
    nav.addObstacle(p, 1.7);
  }
}
