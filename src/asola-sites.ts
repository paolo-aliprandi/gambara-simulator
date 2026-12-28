import { Wall } from "./buildings";
import type { Point } from "./geo";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import {
  balusters,
  bench,
  dress,
  onWall,
  pane,
  planter,
  roundSteps,
  Site,
  type Dress,
} from "./site";
import { fence, type At } from "./street";
import { elevation } from "./terrain";
import { arched, balcony, flags } from "./town";
import type { Feature, WorldData } from "./types";

type Works = { data: WorldData; at: At; nav: Navigation; signs: Signs };

/** Paved corner in front of the old middle school. */
const FORECOURT: Point[] = [
  [9616.5, 3757],
  [9614.6, 3772.6],
  [9617.5, 3774.8],
  [9630, 3774],
  [9638.5, 3771.5],
];

export const FORECOURT_PAVING: Feature = {
  id: "as-forecourt",
  kind: "surface",
  tags: { surface: "pavement", tint: "#a8958c" },
  polygons: [[[...FORECOURT, [9641, 3763.5], [9636, 3756.8], FORECOURT[0]]]],
};

/** Old middle school of Via Brescia, two wings behind a cut corner. */
function middleSchool({ data, at, nav, signs }: Works) {
  const site = new Site(data, at, "as-v2428");
  const SAND = "#d9c4a0",
    DARK = "#b98f68",
    PALE = "#e9dcc0",
    BLIND = "#b8693c";
  const door: Point = [9640.1, 3760.7];
  const bands: Dress["bands"] & object = [
    [0, 1.15, 0.1, "#cfc6b2"],
    [6, 6.5, 0.16, PALE],
    [6.5, 6.9, 0.08, DARK],
    [11.2, 12.7, 0.07, DARK],
    [11.1, 11.3, 0.14, PALE],
    [12.7, 13.2, 0.4, "#5b4a3f"],
  ];
  dress(site, nav, {
    pitch: 3.5,
    rows: [
      { y: 0.35, w: 1, h: 0.5, pane: { frame: PALE, border: 0.06 } },
      {
        y: 2.2,
        w: 1.5,
        h: 3,
        pane: { frame: PALE, roller: [0.55, BLIND], border: 0.2 },
      },
      {
        y: 7.4,
        w: 1.5,
        h: 3,
        pane: { frame: PALE, roller: [0.75, BLIND], border: 0.2 },
      },
    ],
    bands,
    ends: { width: 0.7, color: "#cfb68e", top: 11.1 },
    except: [door],
  });
  // Tiles of the frieze.
  for (const w of [...site.walls(), ...new Site(data, at, "as-v1061").walls()])
    for (let t = 0.6; t < w.length - 0.4; t += 0.9)
      w.panel("detail", [t - 0.24, t + 0.24, 11.7, 12.3], 0.09, PALE);

  const gate = site.wall(door),
    g = gate.length / 2;
  gate.slab([g - 1.9, g + 1.9, 0.2, 4.6], 0.1, "#2f3133");
  for (let k = -1.8; k <= 1.8; k += 0.3)
    gate.slab([g + k - 0.03, g + k + 0.03, 0.2, 4.2], 0.18, "#6f7274");

  // Middle bay: a porch on square columns, with a loggia above.
  const porch = new Site(data, at, "as-v1061");
  for (const v of porch.walls()) {
    for (const [y0, y1, out, color] of bands.slice(1))
      v.slab([-out, v.length + out, y0, y1], out, color);
  }
  const w = porch.wall([9637.3, 3763.6]),
    c = w.length / 2;
  const m = onWall(w, c);
  for (const [k, wide] of [
    [-2.2, 1.3],
    [0, 2.4],
    [2.2, 1.3],
  ]) {
    const t = c + k;
    w.slab([t - wide / 2, t + wide / 2, 7, 10.4], 0.08, "#4d6672");
    w.slab([t - wide / 2, t + wide / 2, 9.7, 10.4], 0.1, "#e8dcae");
    const panes = wide > 2 ? 4 : 2;
    for (let i = 0; i <= panes; i++) {
      const x = t - wide / 2 + (wide * i) / panes;
      w.slab([x - 0.05, x + 0.05, 7, 10.4], 0.13, PALE);
    }
  }
  for (const k of [-3.1, -1.38, 1.38, 3.1])
    w.slab([c + k - 0.17, c + k + 0.17, 6.9, 10.6], 0.3, PALE);
  w.slab([c - 3.4, c + 3.4, 10.5, 10.9], 0.35, PALE);
  for (const k of [-1, 1])
    for (let i = 0; i < 4; i++)
      m.ball(k * (3.6 + (i % 2) * 0.3), 10.9 - i * 0.24, 0.1, 0.2, PALE);
  w.slab([c - 3.4, c + 3.4, 5.1, 5.75], 0.45, PALE, "plain");
  balusters(w, [c - 3.3, c + 3.3], 5.75, 0.36, PALE);
  for (const k of [-c + 0.35, -1.5, 1.5, c - 0.35]) {
    m.box(k, -0.4, -0.3, 0.6, 5.5, 0.6, SAND);
    m.box(k, 4.7, -0.3, 0.8, 0.4, 0.8, PALE);
    m.box(k, -0.4, -0.3, 0.8, 1.1, 0.8, PALE);
    nav.addObstacle(m.spot(k, -0.3), 0.4);
  }
  signs.add("SCUOLA MEDIA", w, c, 5.22, 3.6, porch.floor, PALE, 0.48, 0.4);
  m.flag(-3.9, 0.4, 7);

  // Forecourt: bollards, benches, bowls, and the two round bushes.
  const line = FORECOURT;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
    for (let k = 0; k < n; k++) {
      const p: Point = [
        a[0] + ((b[0] - a[0]) * k) / n,
        a[1] + ((b[1] - a[1]) * k) / n,
      ];
      if (nav.roadClearance(p) < 0.25 || !nav.isFree(p, 0.2)) continue;
      const post = new Prop(at(p), p, 0, "detail");
      post.bar([0, 0, 0], [0, 0.75, 0], 0.17, 0.14, "#e4e0d6", 8);
      post.ball(0, 0.77, 0, 0.14, "#e4e0d6");
      nav.addObstacle(p, 0.17);
    }
  }
  const facingRoad = Math.atan2(-0.83, 0.56);
  bench(at, nav, [9623.5, 3764.5], facingRoad);
  bench(at, nav, [9626.5, 3769], facingRoad);
  for (const p of [
    [9621, 3769.5],
    [9619.5, 3761],
    [9629.5, 3771],
    [9632, 3772],
  ] as Point[])
    planter(at, nav, p);
  for (const k of [-5.2, 5.2]) {
    const p = m.spot(k, 2);
    if (!nav.isFree(p, 1)) continue;
    const bush = new Prop(at(p), p, 0);
    bush.ball(0, 1.6, 0, 1.75, "#4d7036");
    nav.addObstacle(p, 1.2);
  }
  // Column with a carving on its capital, across the lane.
  const p: Point = [9634, 3787.5];
  if (nav.isFree(p, 0.8) && nav.roadClearance(p) > 0.8) {
    const column = new Prop(at(p), p, facingRoad);
    column.box(0, -0.2, 0, 1.5, 2, 1.5, "#cfcabd");
    column.box(0, 1.8, 0, 1.7, 0.2, 1.7, "#dcd8cc");
    column.bar([0, 2, 0], [0, 7.8, 0], 0.42, 0.35, "#c4c0b5", 12);
    column.box(0, 7.8, 0, 1.2, 0.35, 1.2, "#dcd8cc");
    column.box(0, 8.15, 0, 0.7, 0.5, 0.5, "#b9b5aa", 0.08);
    column.ball(0.15, 8.85, 0.1, 0.27, "#b9b5aa");
    nav.addObstacle(p, 0.9);
  }
}

/** Liberty house at the corner, number 63. */
function libertyHouse({ data, at, nav }: Works) {
  const GREY = "#c9bfab",
    RED = "#a8573f",
    STONE = "#ddd6c6",
    SHUT = "#5d4030";
  const body = new Site(data, at, "as-v6254"),
    corner = new Site(data, at, "as-v4915"),
    strip = new Site(data, at, "as-v3534");
  const decorate = (w: Wall, height: number, pitch: number, plain = false) => {
    // Rusticated ground floor: courses with dark joints.
    w.slab([0, w.length, 0, 4.4], 0.06, GREY, "plain");
    for (let y = 0.5; y < 4.3; y += 0.48)
      w.panel("detail", [0, w.length, y, y + 0.05], 0.07, "#9f9685");
    w.slab([0, w.length, 0, 0.7], 0.12, "#b3aa98");
    w.slab([-0.1, w.length + 0.1, 4.4, 4.7], 0.2, STONE);
    w.panel("detail", [0, w.length, 4.76, 4.9], 0.05, RED);
    w.panel("detail", [0, w.length, height - 0.95, height - 0.8], 0.05, RED);
    w.slab([-0.2, w.length + 0.2, height - 0.5, height - 0.1], 0.45, STONE);
    for (let t = 0.3; t < w.length; t += 0.6)
      w.slab([t - 0.08, t + 0.08, height - 0.8, height - 0.5], 0.35, STONE);
    if (plain) return;
    const n = Math.max(1, Math.floor(w.length / pitch));
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * w.length) / n;
      if (nav.heightAt(w.point(t, 0.4)) < 3) {
        arched(w, [t, 1.1, 0.55, 2.6], STONE, "#3d4a50", 0.1);
        for (const k of [-0.36, -0.12, 0.12, 0.36])
          w.panel("detail", [t + k - 0.02, t + k + 0.02, 1.1, 3], 0.17, "#222");
        const scroll = onWall(w, t, 0.17);
        for (const y of [1.55, 2.3])
          scroll.bar([0, y, 0], [0, y, 0.02], 0.2, 0.2, "#222", 10);
      }
      if (nav.heightAt(w.point(t, 0.4)) > 6) continue;
      pane(w, [t, 5.5, 1, 2], { frame: STONE, leaves: SHUT, border: 0.16 });
      // Garland.
      const g = onWall(w, t, 0.08);
      for (let k = -3; k <= 3; k++)
        g.ball(k * 0.2, 7.86 + k * k * 0.018, 0, 0.11, "#d6c7a2");
    }
  };
  for (const w of body.walls()) if (w.length > 5) decorate(w, 9.2, 3.2);
  for (const w of corner.walls())
    if (nav.heightAt(w.point(w.length / 2, 0.5)) < 6) decorate(w, 9, 3.2, true);

  // Entrance under the balcony, at the corner.
  const south = corner.wall([9594.5, 3810]),
    c = south.length / 2;
  arched(south, [c, 0.6, 0.85, 3], STONE, "#4a2f22", 0.12);
  south.slab([c - 0.03, c + 0.03, 0.6, 3.5], 0.2, "#2f1d15");
  const face = onWall(south, c, 0.2);
  for (const k of [-0.7, -0.35, 0, 0.35, 0.7])
    face.ball(k, 4.05 - k * k * 0.5, 0, 0.14, "#d6c7a2");
  roundSteps(south, c, 4, 1.1, STONE);
  south.slab([0, south.length, 4.55, 4.8], 1.1, STONE, "plain");
  balusters(south, [0.1, south.length - 0.1], 4.8, 0.95, STONE);
  pane(south, [c, 4.9, 1.2, 2.7], { frame: STONE, leaves: SHUT });
  const east = corner.wall([9596.3, 3808.5]);
  pane(east, [east.length / 2, 5.5, 1, 2], { frame: STONE, leaves: SHUT });
  arched(east, [east.length / 2, 1.1, 0.55, 2.6], STONE, "#3d4a50", 0.1);
  // Little terrace on top of the corner.
  for (const w of corner.walls())
    balusters(w, [0.1, w.length - 0.1], 9, -0.15, STONE);
  // Long balcony over the southern strip.
  for (const w of strip.walls()) {
    if (nav.heightAt(w.point(w.length / 2, 0.5)) > 4) continue;
    w.slab([0, w.length, 4.7, 4.95], 0.25, STONE, "plain");
    if (w.length > 1) balusters(w, [0.1, w.length - 0.1], 4.95, -0.05, STONE);
    const n = Math.floor(w.length / 3);
    for (let i = 0; i < n; i++)
      arched(w, [((i + 0.5) * w.length) / n, 0.8, 0.6, 2.7], STONE, "#3d4a50");
  }
  // Weeping cedar beside the house.
  const p: Point = [9577.5, 3806];
  if (nav.isFree(p, 0.8)) {
    const tree = new Prop(at(p), p, 0.4);
    tree.bar([0, 0, 0], [0, 6.4, 0], 0.22, 0.08, "#6b4f3a", 6);
    for (let i = 0; i < 5; i++)
      tree.bar(
        [0, 1.4 + i * 1.05, 0],
        [0, 3 + i * 1.05, 0],
        2.3 - i * 0.4,
        0.1,
        i % 2 ? "#6f9196" : "#64868c",
        9,
      );
    nav.addObstacle(p, 0.5);
  }
  for (const q of [
    [9598.4, 3810.5],
    [9590, 3813],
  ] as Point[])
    if (nav.roadClearance(q) > 0.6) planter(at, nav, q);
  // White house next door, with ochre corners.
  const white = new Site(data, at, "as-v5184");
  const OCHRE = "#d3a14e";
  dress(white, nav, {
    pitch: 3.4,
    rows: [
      { y: 1.1, w: 1.05, h: 1.9, pane: { frame: OCHRE, bars: true } },
      { y: 5.2, w: 1.05, h: 2, pane: { frame: OCHRE, leaves: "#6a4a36" } },
      { y: 8.6, w: 0.9, h: 0.9, pane: { frame: OCHRE } },
    ],
    bands: [[4.2, 4.5, 0.12, OCHRE]],
    ends: { width: 0.55, color: OCHRE, top: 10.4 },
  });
}

/** Carabinieri of Piazzale dei Mille. */
function barracks({ data, at, nav, signs }: Works) {
  const site = new Site(data, at, "as-v4042");
  const WHITE = "#f1f0ee";
  dress(site, nav, {
    pitch: 3.3,
    rows: [
      { y: 1.3, w: 1.15, h: 1.6, pane: { frame: WHITE, bars: true } },
      { y: 5.1, w: 1.15, h: 1.7, pane: { frame: WHITE, leaves: "#c3c8c9" } },
    ],
    bands: [
      [0, 0.8, 0.08, "#b9b6b4"],
      [4, 4.25, 0.1, WHITE],
      [8.2, 8.5, 0.3, WHITE],
    ],
  });
  const west = site.wall([9475, 3592.8]);
  const L = west.length;
  balcony(west, L / 2, 4.25, L / 2 - 1.2, 1.3, "#5f9a73", WHITE);
  for (let t = 1.6; t < L - 1.6; t += 1.15)
    west.slab([t, t + 1.05, 4.4, 5.1], 1.3, "#6fa883", "detail", 1.26);
  signs.add(
    "CARABINIERI",
    west,
    L / 2,
    3.25,
    4.5,
    site.floor,
    "#1d2c55",
    0.12,
    0.62,
    "#ffffff",
  );
  // Porch on square pillars in front of the entrance.
  const east = site.wall([9487.5, 3593.9]),
    E = east.length;
  east.slab([0, E, 3.6, 4.3], 2.2, WHITE, "plain");
  const porch = onWall(east, E / 2);
  for (const k of [-1, 0, 1]) {
    const x = k * (E / 2 - 0.3);
    porch.box(x, -0.4, 1.95, 0.42, 4, 0.42, WHITE);
    nav.addObstacle(porch.spot(x, 1.95), 0.3);
  }
  east.slab([E / 2 - 1, E / 2 + 1, 0, 2.7], 0.12, "#33424d");
  east.slab([E / 2 - 0.04, E / 2 + 0.04, 0, 2.7], 0.16, WHITE);
  // The flame on its shield.
  const crest = onWall(east, E / 2, 2.22);
  crest.box(0, 3.45, 0, 0.9, 1, 0.06, "#1d2c55");
  crest.bar([0, 3.6, 0.05], [0, 4.3, 0.05], 0.22, 0.02, "#e6c14e", 6);
  flags(crest, 1.3, 4.6, 0.1);
  crest.bar([1.15, 3.8, 0.1], [1.15, 5.1, 0.1], 0.03, 0.03, "#d9dbdb", 5);
  signs.add(
    "Caserma dei Carabinieri",
    east,
    E / 2 + 3,
    2.9,
    3,
    site.floor,
    WHITE,
    0.1,
    0.32,
  );
  const garden: Point[] = [
    [9501.3, 3563],
    [9495.4, 3594],
  ];
  if (garden.every((p) => nav.isFree(p, 0.2)))
    fence(at, nav, garden, {
      height: 1.3,
      post: "#8c9290",
      bars: ["#4f8a58"],
      net: true,
      base: { height: 0.5, color: "#c9c5bb", cap: "#dad6cb" },
    });
}

/** Stone column with the bust of the General in its flower bed. */
export const GARIBALDI: Point = [9481.5, 3613.5];
function garibaldi({ at, nav, signs }: Works) {
  const p = GARIBALDI;
  const lift = elevation(p);
  const GREY = "#bab7af",
    PALE = "#d3d0c7";
  const m = new Prop(at(p), p, 0);
  m.bar([0, -0.4, 0], [0, 0.28, 0], 3, 3, "#cdc8bb", 24);
  m.bar([0, 0.28, 0], [0, 0.34, 0], 2.75, 2.75, "#6e8a48", 24);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    m.ball(
      Math.sin(a) * 2.2,
      0.5,
      Math.cos(a) * 2.2,
      0.34,
      ["#c9453c", "#e9c23e", "#5f8443", "#e08fb0"][i % 4],
    );
  }
  m.box(0, 0.3, 0, 2, 0.35, 2, PALE);
  m.box(0, 0.65, 0, 1.5, 1.9, 1.5, GREY, 0.08);
  m.box(0, 2.55, 0, 1.75, 0.22, 1.75, PALE);
  m.bar([0, 2.77, 0], [0, 3, 0], 0.62, 0.52, PALE, 12);
  m.bar([0, 3, 0], [0, 7, 0], 0.48, 0.4, GREY, 12);
  m.bar([0, 7, 0], [0, 7.35, 0], 0.42, 0.62, PALE, 12);
  m.box(0, 7.35, 0, 1.25, 0.2, 1.25, PALE);
  // Bust: poncho, beard and round cap.
  const S = "#a9a69c";
  m.bar([0, 7.55, 0], [0, 7.8, 0], 0.26, 0.3, PALE, 8);
  m.bar([0, 7.8, 0], [0, 8.45, 0], 0.56, 0.2, S, 8);
  m.bar([0, 8.4, 0], [0, 8.6, 0], 0.14, 0.14, S, 8);
  m.ball(0, 8.78, 0, 0.27, S);
  m.bar([0, 8.72, 0.12], [0, 8.42, 0.24], 0.2, 0.06, "#c4c1b7", 7);
  m.bar([0, 8.92, 0], [0, 9.1, 0], 0.29, 0.26, S, 10);
  const layers = at(p, lift);
  const front = new Wall(m.spot(-0.7, 0.76), m.spot(0.7, 0.76), layers);
  signs.add("GARIBALDI", front, 0.7, 1.6, 1.2, lift, GREY, 0.02, 0.3);
  nav.addObstacle(p, 3);
}

/** Station of the closed line to Parma and Brescia, with its platforms. */
function railwayStation({ data, at, nav, signs }: Works) {
  const OCHRE = "#e2b45c",
    GREY = "#d9d5ca",
    BROWN = "#51382b";
  const site = new Site(data, at, "as-v7355");
  for (const p of [
    [8547, 3869],
    [8556.3, 3868.5],
  ] as Point[]) {
    const w = site.wall(p),
      L = w.length;
    w.slab([0, L, 0, 0.9], 0.1, "#b9b5aa");
    w.slab([-0.1, L + 0.1, 5.1, 5.45], 0.18, GREY);
    w.slab([-0.2, L + 0.2, 9.3, 9.7], 0.4, GREY);
    for (const t of [0, L - 0.6]) w.slab([t, t + 0.6, 0, 9.3], 0.12, GREY);
    for (let i = 0; i < 5; i++) {
      const t = ((i + 0.5) * L) / 5;
      const large = i > 0 && i < 4;
      arched(
        w,
        [t, large ? 0 : 1, large ? 1.05 : 0.6, large ? 3 : 2.7],
        GREY,
        "#4a5a60",
        0.1,
      );
      for (const k of large ? [-0.5, 0, 0.5] : [0])
        w.slab([t + k - 0.05, t + k + 0.05, large ? 0 : 1, 3.2], 0.17, BROWN);
      if (large) w.slab([t - 1.05, t + 1.05, 2.9, 3.05], 0.17, BROWN);
      pane(w, [t, 6.3, 1.1, 2], { frame: GREY, leaves: BROWN });
    }
    signs.add(
      "ASOLA",
      w,
      L / 2,
      4.3,
      3.4,
      site.floor,
      "#1b4b9b",
      0.24,
      0.72,
      "#ffffff",
    );
  }
  for (const [p, t] of [
    [[8551, 3857.9], 0.5],
    [[8552.2, 3879.4], 0.5],
  ] as [Point, number][]) {
    const w = site.wall(p);
    w.slab([-0.2, w.length + 0.2, 9.3, 9.7], 0.4, GREY);
    pane(w, [w.length * t, 6.3, 1.1, 2], { frame: GREY, leaves: BROWN });
  }
  for (const id of ["as-v3278", "as-v2488"])
    dress(new Site(data, at, id), nav, {
      pitch: 3.6,
      rows: [
        {
          y: 1.1,
          w: 1.2,
          h: 2.1,
          pane: { frame: GREY, leaves: BROWN },
        },
      ],
      bands: [
        [0, 0.8, 0.08, "#b9b5aa"],
        [4.8, 5.1, 0.3, GREY],
      ],
      ends: { width: 0.4, color: GREY, top: 4.8 },
    });
  // Clock over the platform, name boards and benches.
  const track = site.wall([8547, 3869]);
  const clock = onWall(track, 3.2, 0.9);
  clock.bar([0, 4, -0.9], [0, 4, 0], 0.04, 0.04, "#33302d", 5);
  clock.bar([-0.14, 3.7, 0], [0.14, 3.7, 0], 0.42, 0.42, "#33302d", 16);
  clock.bar([-0.16, 3.7, 0], [0.16, 3.7, 0], 0.36, 0.36, "#f7f4ea", 16);
  for (const p of [
    [8543.4, 3832],
    [8546.6, 3905],
  ] as Point[]) {
    const lift = elevation(p),
      layers = at(p, lift);
    const m = new Prop(layers, p, -Math.PI / 2 + 0.05);
    for (const k of [-1.2, 1.2])
      m.bar([k, 0, 0], [k, 2.7, 0], 0.05, 0.05, "#8c9290", 6);
    m.box(0, 1.9, 0, 2.6, 0.75, 0.06, "#1b4b9b");
    for (const k of [-1, 1]) {
      const [a, b] = [m.spot(k * 1.3, k * 0.04), m.spot(-k * 1.3, k * 0.04)];
      const w = new Wall(b, a, layers);
      signs.add("ASOLA", w, 1.3, 2.05, 2, lift, "#1b4b9b", 0.02, 0.46, "#fff");
    }
    nav.addObstacle(p, 0.3);
  }
  for (const z of [3866, 3872, 3890, 3840])
    bench(at, nav, [z < 3850 ? 8545 : 8546.9, z], -Math.PI / 2);
}

export function addAsolaSites(works: Works) {
  middleSchool(works);
  libertyHouse(works);
  barracks(works);
  garibaldi(works);
  railwayStation(works);
}
