import { guardrail, railing } from "./bridges";
import {
  ABUTMENT,
  CROSSINGS,
  DECKS,
  paced,
  railHeight,
  RAILS,
  SIDINGS,
  TRACK,
  TRACKS,
  GHEDI_SIDINGS,
  GHEDI_TRACK,
  UNDERPASSES,
  underRails,
} from "./earthworks";
import { nearestOnLine, type Point } from "./geo";
import type { MeshBuilder, V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { At } from "./street";
import { elevation, soil } from "./terrain";
import type { WorldData } from "./types";

type Paving = { asphalt: MeshBuilder; marks: MeshBuilder };
type Box = [
  s0: number,
  s1: number,
  u0: number,
  u1: number,
  low: number,
  high: number,
];

const CONCRETE = "#b9b5aa",
  SHADE = "#97938a",
  PALE = "#bfc2bf",
  BALLAST = "#8f877b",
  SLEEPER = "#6f675c",
  STEEL = "#6a5a50",
  BRICK = "#a9745a";
/** Piers, as distances along each bridge: clear of the rails and the lane. */
const PIERS = [[28, 56, 88], [30, 64], [], [], [28, 42, 56.5, 71, 85], [], []];
const THICK = 0.9,
  /** Depth of the girders under the flyovers. */
  BEAM = 0.6;
/** Where cars wait, from the middle of a crossing. */
export const STOP = 6.6;

/** Deck, sides, piers and guardrails of the bridges of the provincial roads. */
function viaducts(at: At, nav: Navigation) {
  for (const [i, { a, b, width, solid = 0, walks = 0 }] of DECKS.entries()) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const spot = (s: number, u: number): Point => [
      a[0] + d[0] * s - d[1] * u,
      a[1] + d[1] * s + d[0] * u,
    ];
    const top = (s: number) => a[2] + ((b[2] - a[2]) * s) / l;
    const half = width / 2 + 0.6;
    /** Block along the bridge, with heights measured from its deck. */
    const block = ([s0, s1, u0, u1, low, high]: Box, color: string) => {
      const mesh = at(spot((s0 + s1) / 2, 0), 0).plain;
      const v = (s: number, u: number, y: number): V3 => {
        const p = spot(s, u);
        return [p[0], top(s) + y, p[1]];
      };
      const side = (s: number, u: number, t: number, w: number) =>
        mesh.quad(
          v(t, w, low),
          v(s, u, low),
          v(s, u, high),
          v(t, w, high),
          color,
        );
      side(s0, u0, s1, u0);
      side(s1, u0, s1, u1);
      side(s1, u1, s0, u1);
      side(s0, u1, s0, u0);
      mesh.quad(
        v(s0, u0, high),
        v(s0, u1, high),
        v(s1, u1, high),
        v(s1, u0, high),
        color,
      );
      mesh.quad(
        v(s0, u1, low),
        v(s0, u0, low),
        v(s1, u0, low),
        v(s1, u1, low),
        color,
      );
    };
    const paint = (s0: number, s1: number, u: number) =>
      block([s0, s1, u - 0.08, u + 0.08, 0, 0.015], "#efede5");
    const n = Math.round(l / 12);
    for (let k = 0; k < n; k++) {
      const [s0, s1] = [(k * l) / n, ((k + 1) * l) / n];
      block([s0, s1, -half, half, -THICK, 0], "#a3a19c");
      for (const e of [-1, 1]) {
        const [u, v] = [e * (width / 2 - 0.15), e * (half + 0.05)];
        block(
          [s0, s1, Math.min(u, v), Math.max(u, v), -THICK - 0.05, 0.15],
          CONCRETE,
        );
        paint(s0, s1, e * Math.min(3.7, width / 2 - walks - 0.35));
        if (walks) {
          const [m, o] = [width / 2 - walks, width / 2 - 0.15].map(
            (at) => e * at,
          );
          block([s0, s1, Math.min(m, o), Math.max(m, o), 0, 0.04], "#a9a59b");
        }
      }
      if (solid)
        for (const u of [-0.36, -0.12, 0.12, 0.36].map((k) => k * width))
          block([s0, s1, u - 0.35, u + 0.35, -THICK - BEAM, -THICK], SHADE);
      for (let s = s0; s < s1 - 3; s += 6) paint(s, s + 3, 0);
    }
    for (const [s0, s1] of solid
      ? [
          [0, solid],
          [l - solid, l],
        ]
      : []) {
      const [m, w] = [(s0 + s1) / 2, half - 0.1];
      const foot = Math.min(
        ...[s0, m, s1].flatMap((s) => [-w, w].map((u) => soil(spot(s, u)))),
      );
      block([s0, s1, -w, w, foot - 0.6 - top(m), -THICK], PALE);
      const face = s0 ? s0 : s1;
      const back = s0 ? s1 : s0;
      const ring = [
        spot(back, -w),
        spot(face, -w),
        spot(face, w),
        spot(back, w),
      ];
      for (let k = 1; k < 4; k++)
        nav.addWall(ring[k - 1], ring[k], { to: top(m) });
    }
    for (const s of PIERS[i]) {
      const under = top(s) - THICK;
      const foot = Math.min(...[-4, 0, 4].map((u) => soil(spot(s, u)))) - 0.6;
      const p = spot(s, 0);
      const m = new Prop(at(p, 0), p, Math.atan2(d[0], d[1]));
      if (solid) {
        // One broad pier, wider towards the ground, under a tapered cap.
        const [cap, y] = [width / 2 - 0.4, under - BEAM];
        m.slab(
          [
            [-1.9, foot],
            [1.9, foot],
            [1.5, y - 1.5],
            [-1.5, y - 1.5],
          ],
          -0.55,
          0.55,
          PALE,
        );
        m.slab(
          [
            [-1.5, y - 1.5],
            [1.5, y - 1.5],
            [cap, y - 0.5],
            [cap, y],
            [-cap, y],
            [-cap, y - 0.5],
          ],
          -0.7,
          0.7,
          PALE,
        );
        for (const u of [-1.3, 0, 1.3])
          nav.addObstacle(spot(s, u), 0.65, { to: top(s) });
        continue;
      }
      m.box(0, under - 1, 0, width - 0.6, 1, 1.5, SHADE);
      for (const x of [-3.2, 3.2])
        m.bar([x, foot, 0], [x, under - 0.9, 0], 0.65, 0.65, CONCRETE, 12);
    }
    for (const u of [-1, 1])
      for (let k = 0; k < n; k++) {
        const [s0, s1] = [(k * l) / n, ((k + 1) * l) / n];
        (walks ? railing : guardrail)(
          at,
          nav,
          spot(s0, u * (width / 2 + 0.25)),
          spot(s1, u * (width / 2 + 0.25)),
          { from: Math.min(top(s0), top(s1)) },
        );
      }
  }
}

/** Sleepers, rails and ballast; across a road only the rails are left. */
function lay(line: Point[], at: At, paving: Paving) {
  const gates = CROSSINGS.map((c) => ({ ...c, dir: heading(c.at) }));
  const crossing = (p: Point, margin: number) =>
    gates.some((c) => {
      const [x, z] = [p[0] - c.at[0], p[1] - c.at[1]];
      const [dx, dz] = c.dir;
      return (
        Math.abs(x * dx + z * dz) < c.road / 2 + margin &&
        Math.abs(x * dz - z * dx) < 7
      );
    });
  const course = paced(line, 0.75);
  for (let i = 1; i < course.length; i++) {
    const [p, q] = [course[i - 1].p, course[i].p];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [dx, dz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    if (crossing(p, 0.6)) continue;
    const y = railHeight(p) + 0.08;
    const v = (s: number, u: number): V3 => [
      p[0] + dx * s - dz * u,
      y,
      p[1] + dz * s + dx * u,
    ];
    at(p, 0).detail.quad(
      v(-0.13, -1.25),
      v(-0.13, 1.25),
      v(0.13, 1.25),
      v(0.13, -1.25),
      SLEEPER,
    );
  }
  const long = paced(line, 6);
  for (let i = 1; i < long.length; i++) {
    const [p, q] = [long[i - 1].p, long[i].p];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [nx, nz] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    const [g, h] = [railHeight(p), railHeight(q)];
    const mesh = at(p, 0).detail;
    for (const u of [-0.76, 0.76]) {
      const v = (o: number, y: number, end: boolean): V3 =>
        end
          ? [q[0] + nx * (u + o), h + y, q[1] + nz * (u + o)]
          : [p[0] + nx * (u + o), g + y, p[1] + nz * (u + o)];
      const [c, t] = [0.045, 0.19];
      mesh.quad(
        v(-c, t, false),
        v(c, t, false),
        v(c, t, true),
        v(-c, t, true),
        "#b5afa6",
      );
      mesh.quad(
        v(-c, 0, true),
        v(-c, 0, false),
        v(-c, t, false),
        v(-c, t, true),
        STEEL,
      );
      mesh.quad(
        v(c, 0, false),
        v(c, 0, true),
        v(c, t, true),
        v(c, t, false),
        STEEL,
      );
    }
  }
  const bed = paced(line, 2);
  for (let i = 1; i < bed.length; i++) {
    const [p, q] = [bed[i - 1].p, bed[i].p];
    const m: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (crossing(m, 0.4)) paving.marks.ribbon([p, q], 2.3, "#55524e", false);
    else if (!underRails(m)) paving.asphalt.ribbon([p, q], 3.4, BALLAST, false);
  }
}

const offTracks = (p: Point) =>
  Math.min(...TRACKS.map((track) => nearestOnLine(p, track).distance));
/** Direction of the track where it passes closest to p. */
function heading(p: Point): Point {
  let best = Infinity,
    dir: Point = [0, 1];
  for (const track of TRACKS)
    for (let i = 1; i < track.length; i++) {
      const [a, b] = [track[i - 1], track[i]];
      const { distance } = nearestOnLine(p, [a, b]);
      if (distance >= best) continue;
      best = distance;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    }
  return dir;
}

/** Steel deck on brick abutments, which hold back the bank. */
function underpasses(at: At, nav: Navigation) {
  for (const { at: middle, dir, half } of UNDERPASSES) {
    const along = heading(middle);
    const sine = Math.abs(along[0] * dir[1] - along[1] * dir[0]),
      cosine = Math.abs(along[0] * dir[0] + along[1] * dir[1]);
    const rail = railHeight(middle);
    const reach = (half + ABUTMENT + 2.3 * cosine) / sine;
    const m = new Prop(at(middle, 0), middle, Math.atan2(along[0], along[1]));
    m.box(0, rail - THICK, 0, 4.6, THICK + 0.02, reach * 2, BALLAST);
    for (const x of [-2.35, 2.35]) {
      m.box(x, rail - 1, 0, 0.16, 1.45, reach * 2, "#7d8a84");
      // Warning stripes for whoever drives something tall.
      const wide = half / sine;
      for (let k = 0; k < 10; k++)
        m.box(
          x + Math.sign(x) * 0.1,
          rail - 1,
          ((k + 0.5) / 5 - 1) * wide,
          0.05,
          0.4,
          wide / 5,
          k % 2 ? "#2b2826" : "#e9c33c",
        );
    }
    for (const side of [-1, 1]) {
      const spot = (u: number, off: number): Point => [
        middle[0] + dir[0] * u - dir[1] * off * side,
        middle[1] + dir[1] * u + dir[0] * off * side,
      ];
      const crest = (p: Point) => {
        const away = offTracks(p);
        return away < 2.5
          ? railHeight(p) - 0.1
          : railHeight(p) - Math.max(0, away - 2.6) / 1.4 + 0.3;
      };
      for (let u = -22; u < 22; u++) {
        const [p, q] = [spot(u, half), spot(u + 1, half)];
        const [r, s] = [spot(u, half + ABUTMENT), spot(u + 1, half + ABUTMENT)];
        const tops = [p, q, r, s].map(crest);
        if (Math.max(tops[0], tops[1]) < Math.max(soil(p), soil(q)) + 0.12)
          continue;
        const low = Math.min(...[p, q, r, s].map(soil)) - 0.5;
        const { plain, brick } = at(p, 0);
        const wall = (c: Point, d: Point, y: number, z: number) => {
          const face: [V3, V3, V3, V3] = [
            [c[0], low, c[1]],
            [d[0], low, d[1]],
            [d[0], z, d[1]],
            [c[0], y, c[1]],
          ];
          const uv = (k: number, h: number): [number, number] => [
            (u + k) / 1.7,
            h / 1.7,
          ];
          brick.quad(...face, BRICK, [
            uv(0, low),
            uv(1, low),
            uv(1, z),
            uv(0, y),
          ]);
          brick.quad(face[1], face[0], face[3], face[2], BRICK, [
            uv(1, low),
            uv(0, low),
            uv(0, y),
            uv(1, z),
          ]);
        };
        wall(p, q, tops[0], tops[1]);
        wall(r, s, tops[2], tops[3]);
        const cap: [V3, V3, V3, V3] = [
          [p[0], tops[0], p[1]],
          [q[0], tops[1], q[1]],
          [s[0], tops[3], s[1]],
          [r[0], tops[2], r[1]],
        ];
        if (side > 0) cap.reverse();
        plain.quad(...cap, "#cbc3b2");
        nav.addWall(p, q);
        nav.addWall(r, s);
      }
    }
  }
}

/** Where the barriers and the crosses of each gated crossing stand. */
export function gatePosts(nav: Navigation) {
  return CROSSINGS.filter((c) => c.gated).flatMap((crossing) => {
    const { at: middle, road } = crossing;
    let best = Infinity,
      dir: Point = [1, 0];
    for (const { line, half } of nav.segmentsNear(middle)) {
      const { distance } = nearestOnLine(middle, line);
      if (distance - half >= best) continue;
      best = distance - half;
      const [a, b] = line;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    }
    const spot = (s: number, u: number): Point => [
      middle[0] + dir[0] * s - dir[1] * u,
      middle[1] + dir[1] * s + dir[0] * u,
    ];
    // On the right of whoever comes up to the rails.
    return [-1, 1].map((way) => ({
      crossing,
      base: spot(way * 5, -way * (road / 2 + 0.9)),
      post: spot(way * 5.6, -way * (road / 2 + 1.7)),
      /** Across the lane that comes up to the rails. */
      stop: [
        spot(way * STOP, -way * (road / 2 - 0.25)),
        spot(way * STOP, -way * 0.15),
      ] as Point[],
      heading: Math.atan2(dir[0] * way, dir[1] * way),
    }));
  });
}

/** Stands of the barriers, which train.ts moves, and crosses of the roads. */
function crossings(at: At, nav: Navigation, paving: Paving) {
  for (const { base, post: q, stop, heading } of gatePosts(nav)) {
    paving.marks.ribbon(stop, 0.4, "#f1efe8", false);
    const m = new Prop(at(base, elevation(base)), base, heading, "detail");
    m.box(0, -0.2, 0, 0.45, 1.4, 0.45, "#d9d6cc");
    nav.addObstacle(base, 0.35);
    const post = new Prop(at(q, elevation(q)), q, heading, "detail");
    post.bar([0, 0, 0], [0, 2.9, 0], 0.05, 0.05, "#9a9d9e", 6);
    for (const k of [-1, 1]) {
      post.bar(
        [-0.55 * k, 2.35, 0.08],
        [0.55 * k, 2.95, 0.08],
        0.09,
        0.09,
        "#f3f1ea",
        4,
      );
      post.bar(
        [-0.55 * k, 2.35, 0.1],
        [-0.3 * k, 2.49, 0.1],
        0.095,
        0.095,
        "#c4302b",
        4,
      );
      post.bar(
        [0.3 * k, 2.81, 0.1],
        [0.55 * k, 2.95, 0.1],
        0.095,
        0.095,
        "#c4302b",
        4,
      );
      post.bar(
        [k * 0.2, 1.9, 0],
        [k * 0.2, 1.9, 0.12],
        0.13,
        0.13,
        "#3a1f1d",
        10,
      );
    }
    post.box(0, 1.7, -0.02, 0.8, 0.4, 0.05, "#26282a");
    nav.addObstacle(q, 0.1);
  }
}

export function addRailway(at: At, nav: Navigation, paving: Paving) {
  viaducts(at, nav);
  for (const line of RAILS) lay(line, at, paving);
  underpasses(at, nav);
  crossings(at, nav, paving);
  // Buffers at the end of the disused track.
  const end = SIDINGS[1][SIDINGS[1].length - 1];
  const m = new Prop(at(end, railHeight(end)), end, 0, "detail");
  for (const x of [-0.76, 0.76]) m.box(x, 0, 0, 0.18, 1.1, 0.5, "#4a4c4d");
  m.box(0, 0.8, 0.1, 2.3, 0.4, 0.25, "#c4302b");
  nav.addObstacle(end, 0.9);
}

/** Surveyed along the bridges, but lying on the ground below them. */
const BURIED = new Set([
  ...["d1373", "d264", "d187", "d997", "d1016", "d615"],
  ...["wild420", "wild720", "wild895", "wild1995", "wild2144", "wild2223"],
  ...["wild2457", "wild2875", "wild3307", "wild1366", "wild1515"],
  ...["wild1822", "wild2564", "wild3108"],
]);
/** Lane along the river, cut where the ring road passes over it. */
const LANE = "as-way/148260394",
  CUT: Point = [8739.3, 3107.4];
export const PLATFORMS: Point[][] = [
  [
    [8539.8, 3812.9],
    [8544.4, 3812.6],
    [8546, 3844.8],
    [8548.7, 3899.5],
    [8550, 3924],
    [8545.4, 3924.2],
    [8543.4, 3883.9],
    [8542.1, 3858.3],
    [8539.8, 3812.9],
  ],
  [
    [8534.9, 3813.1],
    [8536.9, 3813],
    [8540.4, 3884.1],
    [8544.3, 3960.8],
    [8542.3, 3960.9],
    [8534.9, 3813.1],
  ],
  // Remedello Sopra, beside the station and between the tracks
  [
    [6696.7, -2646],
    [6707.7, -2610.5],
    [6706.1, -2610],
    [6710.2, -2596.8],
    [6716.5, -2576.5],
    [6721, -2561.8],
    [6721.5, -2560.2],
    [6724.8, -2561.2],
    [6736, -2524.6],
    [6737.6, -2525.1],
    [6700, -2647],
    [6696.7, -2646],
  ],
  [
    [6742.2, -2526.5],
    [6704.6, -2648.4],
    [6702.3, -2647.8],
    [6739.9, -2525.8],
    [6742.2, -2526.5],
  ],
  // Remedello Sotto
  [
    [7429.6, -284.2],
    [7441.4, -246.2],
    [7453.3, -208],
    [7455.4, -208.6],
    [7431.7, -284.9],
    [7429.6, -284.2],
  ],
];

/** No track passes there. */
const beyond = (p: Point) => (p[0] < 5850 && p[1] > -12900) || p[0] > 8650;

const PLATFORMS_GHEDI: Point[][] = [
  [
    [-1045.6, -17188.6],
    [-1048.4, -17185.3],
    [-1024.2, -17164.4],
    [-1025.1, -17163.6],
    [-1022.8, -17161.7],
    [-1008.8, -17150.3],
    [-1010.9, -17147.8],
    [-1000, -17138.6],
    [-995.9, -17142.8],
    [-984.4, -17132.6],
    [-982.3, -17134.8],
    [-1045.6, -17188.6],
  ],
  [
    [-974.6, -17132.2],
    [-1053.2, -17199.1],
    [-1051.9, -17200.6],
    [-973.3, -17133.7],
    [-974.6, -17132.2],
  ],
];
function addTracks(
  town: WorldData,
  prefix: string,
  platforms: Point[][],
  lines: Point[][],
) {
  platforms.forEach((ring, i) =>
    town.features.push({
      id: `${prefix}platform${i}`,
      kind: "surface",
      tags: { surface: "pavement", tint: "#bdb8ac" },
      polygons: [[ring]],
    }),
  );
  town.features.push({
    id: `${prefix}railway`,
    kind: "railway",
    tags: {},
    lines,
  });
}
export function addGhediTracks(ghedi: WorldData) {
  clearTracks(ghedi);
  addTracks(ghedi, "gh-", PLATFORMS_GHEDI, [GHEDI_TRACK, ...GHEDI_SIDINGS]);
}

/** Puts the railway in the survey, and out of its way what it crosses. */
export function retouchRailway(asola: WorldData) {
  asola.features = asola.features.filter(
    (f) => !BURIED.has(f.id.replace("as-", "")),
  );
  for (const f of asola.features)
    if (f.id === LANE) {
      const [line] = f.lines!,
        [widths] = f.widths!;
      const i = line.findIndex(
        (p) => Math.hypot(p[0] - CUT[0], p[1] - CUT[1]) < 1,
      );
      f.lines = [line.slice(0, i + 1), line.slice(i + 1)];
      f.widths = [widths.slice(0, i), widths.slice(i + 1)];
    }
  clearTracks(asola);
  addTracks(asola, "as-", PLATFORMS, [TRACK, ...SIDINGS]);
}

/** Nothing solid closer to the middle of the rails than this. */
const GAUGE = 2;
/** Trees, canals, fences and buildings of a town leave room for the rails. */
export function clearTracks(town: WorldData) {
  const lines = RAILS;
  // Only the squares the rails cross, with their neighbours, need a measure.
  const cell = (x: number, z: number) =>
    Math.floor(x / 8) * 100_003 + Math.floor(z / 8);
  const near = new Set(
    lines.flatMap((line) =>
      paced(line, 2).flatMap(({ p }) =>
        [-8, 0, 8].flatMap((x) =>
          [-8, 0, 8].map((z) => cell(p[0] + x, p[1] + z)),
        ),
      ),
    ),
  );
  const off = (p: Point) =>
    beyond(p) || !near.has(cell(p[0], p[1]))
      ? Infinity
      : Math.min(...lines.map((line) => nearestOnLine(p, line).distance));
  const cut = (line: Point[], step: number, room: number) => {
    if (!line.some((p) => !beyond(p))) return [line];
    const points = paced(line, step).map(({ p }) => p);
    if (!points.some((p) => off(p) <= room)) return [line];
    const pieces: Point[][] = [[]];
    for (const p of points)
      if (off(p) > room) pieces[pieces.length - 1].push(p);
      else pieces.push([]);
    return pieces.filter((piece) => piece.length > 1);
  };
  town.trees = town.trees.filter((p) => off(p) > 4.5);
  for (const f of town.features)
    // Canals pass under the rails in a pipe.
    if (f.kind === "waterway") f.lines = f.lines!.flatMap((l) => cut(l, 2, 5));
    else if (f.kind === "wall")
      f.lines = f.lines!.flatMap((l) => cut(l, 0.5, GAUGE));
    else if (f.kind === "building")
      for (const polygon of f.polygons!)
        polygon[0] = polygon[0].map((p) => {
          if (off(p) >= GAUGE) return p;
          const { point, distance } = lines
            .map((line) => nearestOnLine(p, line))
            .reduce((a, b) => (b.distance < a.distance ? b : a));
          const by = GAUGE / (distance || 1);
          return [
            point[0] + (p[0] - point[0]) * by,
            point[1] + (p[1] - point[1]) * by,
          ];
        });
}
