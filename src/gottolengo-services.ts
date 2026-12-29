import { mushroom } from "./asola-services";
import { Wall } from "./buildings";
import type { Point } from "./geo";
import { TOWER } from "./gottolengo";
import { arched } from "./gottolengo-square";
import type { V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { glazing } from "./services";
import type { Signs } from "./shops";
import { dress, onWall, pane, Site, type Pane } from "./site";
import { fence, outward, shrub, trimmed, type At } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

const WHITE = "#f1f1ec",
  BLUE = "#7fb2ea",
  NAVY = "#2456a8",
  TIMBER = "#4a3b33",
  ROOF = "#d3d6d6";

/** Sports hall, from the elevations and photographs of its renovation. */
function sportsHall(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const site = new Site(data, at, "go-v2291");
  const south = site.wall([-1962.35, -4577.8]);
  const CENTRE: Point = [-1959.8, -4592.95];
  const layers = at(CENTRE, site.floor);
  const m = new Prop(layers, CENTRE, outward(south));
  const D = 15.25;
  m.box(0, -0.4, 0, 51.2, 3.7, D * 2, BLUE);
  // Side slopes end near the ground; the profile above follows them.
  const reach = (y: number) =>
    y < 10.1 ? 26.3 - ((y - 2.9) * 6.15) / 7.2 : ((11.3 - y) / 1.2) * 20.15;
  m.slab(
    [
      [-reach(3.3), 3.3],
      [reach(3.3), 3.3],
      [reach(4.8), 4.8],
      [-reach(4.8), 4.8],
    ],
    -D,
    D,
    WHITE,
  );
  m.slab(
    [
      [-reach(4.8), 4.8],
      [reach(4.8), 4.8],
      [20.15, 10.1],
      [0, 11.3],
      [-20.15, 10.1],
    ],
    -D,
    D,
    "#93a8a2",
  );
  const quad = (...p: V3[]) => {
    const v = p.map((q) => m.at(q));
    if (v.length === 3) layers.plain.tri(v[0], v[1], v[2], ROOF);
    else layers.plain.quad(v[0], v[1], v[2], v[3], ROOF);
  };
  const E = D + 0.45,
    R = D - 4.4;
  for (const k of [-1, 1]) {
    const pick = (...p: V3[]) => quad(...(k > 0 ? p : p.reverse()));
    const edge = (z: number): V3 => [k * 26.6, 2.75, z];
    const shoulder = (z: number): V3 => [k * 20.25, 10.25, z];
    pick(edge(E), edge(-E), shoulder(-E), shoulder(E));
    pick(shoulder(E), shoulder(-E), [0, 15.4, -R], [0, 15.4, R]);
    pick([0, 11.5, E], shoulder(E), [0, 15.4, R]);
    pick(shoulder(-E), [0, 11.5, -E], [0, 15.4, -R]);
    for (const z of [-E, E]) {
      m.bar(edge(z), shoulder(z), 0.16, 0.16, TIMBER, 4);
      m.bar(shoulder(z), [0, 11.5, z], 0.16, 0.16, TIMBER, 4);
    }
    // Concrete fins along the low sides, small windows between them.
    for (let z = -12.5; z <= 12.5; z += 5)
      m.box(k * 25.9, -0.4, z, 1.3, 3.2, 0.35, "#b9b7af");
    for (let z = -10; z <= 10; z += 5)
      m.box(k * 25.62, 1.95, z, 0.08, 0.5, 1.5, "#26343c");
    m.box(k * 24.3, -0.3, 0, 2.6, 3.65, D * 2 + 0.1, WHITE);
  }
  for (const side of [-1, 1]) {
    const face = side * D;
    for (let x = -22.4; x <= 22.5; x += 1.6) {
      const top =
        Math.abs(x) > 20.15
          ? 2.9 + ((26.3 - Math.abs(x)) * 7.2) / 6.15
          : 11.3 - (Math.abs(x) / 20.15) * 1.2;
      m.box(x, 4.8, face, 0.13, top - 4.8, 0.24, TIMBER);
    }
    for (let i = 0; i < 6; i++)
      for (const k of [-1, 1])
        m.box(k * (7 + i * 2.3), 2, face, 1.7, 0.65, 0.12, "#26343c");
    for (const k of [-1, 1]) m.box(k * 21.6, 0, face, 1.3, 2.3, 0.14, NAVY);
  }
  m.box(0, 4.8, -D, 14.4, 5.2, 0.4, WHITE);

  // Glazed porch under its thin canopy.
  const z = D + 1.1;
  m.box(0, -0.2, D + 0.5, 6.2, 3.2, 1.2, "#3d5058");
  for (let i = 0; i <= 5; i++)
    m.box(-3.1 + i * 1.24, 0, z, 0.12, 3, 0.14, "#2b2523");
  for (const y of [0, 2.2, 2.9]) m.box(0, y, z, 6.3, 0.12, 0.14, "#2b2523");
  m.box(0, 3.15, D + 1.3, 15, 0.18, 2.7, "#6b6460");
  nav.addWall(m.spot(-3.2, z), m.spot(3.2, z));
  for (const k of [-1, 1]) nav.addWall(m.spot(k * 3.2, D), m.spot(k * 3.2, z));
  signs.add(
    "PALAZZETTO DELLO SPORT",
    south,
    south.length / 2,
    3.65,
    10.5,
    site.floor,
    WHITE,
    0.35,
    0.8,
    "#2456a8",
  );
}

const OCHRE = "#e3b565",
  CARE = "#ecd193",
  TRIM = "#f3ead2",
  STEEL = "#7d868a";
/** Care home: ochre wings round the entrance court of Via Alberini. */
function careHome(data: WorldData, at: At, nav: Navigation, signs: Signs) {
  const site = new Site(data, at, "go-v691");
  const BLIND: Pane = {
    frame: TRIM,
    glass: "#50636c",
    roller: [0.35, "#d5d6d2"],
    border: 0.1,
  };
  const entrance: Point = [-1411.15, -4083.55];
  const rows = [1, 4.6, 8.1].map((y) => ({ y, w: 1.25, h: 1.55, pane: BLIND }));
  for (const w of site.walls())
    w.slab([0, w.length, 0, 3.75], 0.04, OCHRE, "plaster");
  dress(site, nav, {
    pitch: 3.3,
    rows,
    bands: [
      [3.75, 3.95, 0.09, TRIM],
      [7.25, 7.4, 0.08, TRIM],
    ],
    except: [entrance],
  });
  const w = site.wall(entrance),
    c = w.length / 2;
  for (let i = 0; i < 5; i++) {
    const t = ((i + 0.5) * w.length) / 5;
    for (const { y, w: width, h } of rows.slice(i > 0 && i < 4 ? 1 : 0))
      pane(w, [t, y, width, h], BLIND);
  }
  w.slab([c - 4, c + 4, 0, 3.7], 0.5, "#d9d3c4");
  glazing(
    new Wall(w.point(0, 0.52), w.point(w.length, 0.52), w.layers),
    [c - 3.3, c + 3.3, 0, 2.75],
    { frame: "#3a3f41", bay: 1.32, door: 2, bare: true },
  );
  signs.add(
    "CENTRO SERVIZI ASSISTENZIALI",
    w,
    c,
    3.0,
    7.4,
    site.floor,
    "#d9d3c4",
    0.56,
    0.48,
    "#5b5850",
  );

  for (const id of ["go-care-loggia-0", "go-care-loggia-1"]) {
    const room = new Site(data, at, id);
    for (const face of room.walls()) {
      const L = face.length,
        n = L > 8 ? 4 : 1;
      if (nav.heightAt(face.point(L / 2, 0.5)) > 4) continue;
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) * L) / n;
        arched(face, [t, 0.75, 2.4, 2.65], 0.05, TRIM);
        arched(face, [t, 0.9, 2.05, 2.3], 0.08, "#33454d");
      }
      face.slab([-0.1, L + 0.1, 3.75, 4.05], 0.25, "#cfc6b2");
      face.slab([0, L, 4, 5], 0.02, CARE, "plaster", -0.2);
      face.slab([-0.05, L + 0.05, 4.95, 5.08], 0.08, TRIM, "detail", -0.28);
    }
  }

  // Path from the gate, between steel handrails.
  const court = new Prop(at(entrance), entrance, outward(w));
  const line = (x: number, z0: number, z1: number) => [
    court.spot(x, z0),
    court.spot(x, z1),
  ];
  for (const x of [-1.9, 1.9])
    fence(at, nav, line(x, 5, 11.5), {
      height: 0.9,
      post: STEEL,
      bars: [STEEL],
      level: 2,
      pitch: 1.6,
    });
  for (const x of [-1.9, 1.9]) {
    const p = court.spot(x, 16.1);
    const pillar = new Prop(at(p), p, outward(w));
    pillar.box(0, -0.2, 0, 0.5, 2.3, 0.5, "#dcae62");
    pillar.box(0, 2.1, 0, 0.62, 0.14, 0.62, TRIM);
    nav.addObstacle(p, 0.3);
  }
  for (const [x0, x1] of [
    [2.6, 8.5],
    [-8.5, -2.6],
  ]) {
    trimmed(at, nav, court.spot(x0, 14.6), court.spot(x1, 14.6), 1.25);
    fence(at, nav, [court.spot(x0, 15.4), court.spot(x1, 15.4)], {
      height: 0.8,
      post: "#f4f3ee",
      bars: ["#f4f3ee"],
      base: { height: 0.5, color: "#aaa79f", cap: "#c4c0b5" },
    });
  }
  for (const [x, z, r] of [
    [3.4, 3, 0.9],
    [4.6, 5.4, 1.1],
    [-3.4, 3.2, 0.9],
    [3.3, 9, 0.7],
    [-3.3, 9.4, 0.7],
  ]) {
    const p = court.spot(x, z);
    if (!nav.isFree(p, r * 0.6)) continue;
    shrub(at, p, r, x * z > 20 ? undefined : ["#d64b63", "#e58fb0"]);
    nav.addObstacle(p, r * 0.6);
  }
  const fir = court.spot(-5.4, 7.5);
  if (nav.isFree(fir, 0.8)) {
    const m = new Prop(at(fir), fir, 0);
    m.bar([0, -0.2, 0], [0, 1.4, 0], 0.25, 0.2, "#6b4e38", 7);
    for (let i = 0; i < 5; i++)
      m.bar(
        [0, 1 + i * 1.75, 0],
        [0, 3.6 + i * 1.8, 0],
        2.5 - i * 0.45,
        0.15,
        i % 2 ? "#3d5f45" : "#34543d",
        9,
      );
    nav.addObstacle(fir, 0.6);
  }
  for (const x of [-2.6, 2.6]) {
    const p = court.spot(x, 7);
    if (!nav.isFree(p, 0.2)) continue;
    const lamp = new Prop(at(p), p, 0, "detail");
    lamp.bar([0, 0, 0], [0, 3, 0], 0.06, 0.05, "#2f3435", 6);
    lamp.ball(0, 3.2, 0, 0.24, "#f6ecc9");
    nav.addObstacle(p, 0.12);
  }

  // Inner court: arches of the cloister, lawn and terracotta well.
  const WELL: Point = [-1388.95, -4074.8];
  const cloister = data.features.find((f) => f.id === "go-v240")
    ?.polygons?.[0][1];
  if (cloister) {
    const layers = at(WELL);
    layers.plain.cap([cloister], 0.04, "#86a458");
    const inner = new Site(
      {
        ...data,
        features: [
          { id: "court", kind: "building", tags: {}, polygons: [[cloister]] },
        ],
      },
      at,
      "court",
    );
    for (const back of inner.walls()) {
      if (back.length < 4) continue;
      // The ring runs round the court: turn its walls to look inwards.
      const face = new Wall(back.b, back.a, back.layers);
      const n = Math.round(face.length / 2.8);
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) * face.length) / n;
        arched(face, [t, 0.1, 2.2, 2.8], 0.05, TRIM);
        arched(face, [t, 0.1, 1.9, 2.6], 0.08, "#3f545c");
        onWall(face, t - face.length / n / 2, 0.16).bar(
          [0, 0, 0],
          [0, 1.9, 0],
          0.13,
          0.11,
          "#f3f1ea",
          7,
        );
      }
    }
  }
  const m = new Prop(at(WELL), WELL, 0.4);
  m.bar([0, -0.1, 0], [0, 0.14, 0], 1.35, 1.35, "#cfc8ba", 14);
  m.bar([0, 0.14, 0], [0, 0.95, 0], 0.85, 0.85, "#c98a66", 12);
  m.bar([0, 0.95, 0], [0, 1.1, 0], 0.98, 0.98, "#d99f7b", 12);
  for (let i = 0; i < 8; i++) {
    const arc = (k: number): V3 => {
      const a = (k / 8) * Math.PI;
      return [-Math.cos(a) * 0.85, 1.7 + Math.sin(a) * 1.1, 0];
    };
    m.bar(arc(i), arc(i + 1), 0.05, 0.05, "#6b3f2c", 5);
  }
  for (const k of [-1, 1])
    m.bar([k * 0.85, 1.05, 0], [k * 0.85, 1.7, 0], 0.05, 0.05, "#6b3f2c", 5);
  nav.addObstacle(WELL, 1);
}

// The bowl faces the ground, whose warm light would turn a plain grey brown.
const GREYS = ["#8f9290", "#a4a7a5", "#a5b1c4", "#b8bbb9"];
export function addGottolengoServices(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  sportsHall(data, at, nav, signs);
  careHome(data, at, nav, signs);
  mushroom(at, nav, TOWER, ["#a9acaa"], GREYS);
}
