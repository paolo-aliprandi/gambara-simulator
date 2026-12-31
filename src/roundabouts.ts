import type { Layers } from "./buildings";
import type { Point } from "./geo";
import type { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { roadWidth } from "./roads";
import { elevation } from "./terrain";
import type { Feature } from "./types";

type At = (p: Point, lift?: MeshBuilder["lift"]) => Layers;
const STEPS = 64,
  HALF = 4.1;

/** A roundabout, as the centreline mapped around its island. */
export class Round {
  readonly centre: Point;
  readonly reach: number;
  private rim: { angle: number; radius: number }[];
  constructor(points: Point[]) {
    const middle = (i: 0 | 1) => {
      const v = points.map((p) => p[i]);
      return (Math.min(...v) + Math.max(...v)) / 2;
    };
    this.centre = [middle(0), middle(1)];
    this.rim = points
      .map((p) => ({ angle: this.angle(p), radius: this.distance(p) }))
      .sort((a, b) => a.angle - b.angle);
    // Some are traced by a shaky hand.
    for (let pass = 0; pass < 3; pass++) {
      const raw = Array.from(
        { length: STEPS },
        (_, i) => ((i + 0.5) / STEPS) * Math.PI * 2 - Math.PI,
      ).map((angle) => ({ angle, radius: this.radius(angle) }));
      this.rim = raw.map(({ angle }, i) => ({
        angle,
        radius:
          [-3, -2, -1, 0, 1, 2, 3].reduce(
            (sum, k) => sum + raw[(i + k + STEPS) % STEPS].radius,
            0,
          ) / 7,
      }));
    }
    this.reach = Math.max(...this.rim.map((r) => r.radius));
  }
  private angle(p: Point) {
    return Math.atan2(p[0] - this.centre[0], p[1] - this.centre[1]);
  }
  distance(p: Point) {
    return Math.hypot(p[0] - this.centre[0], p[1] - this.centre[1]);
  }
  radius(angle: number): number {
    const { rim } = this;
    const i = rim.findIndex((r) => r.angle >= angle);
    const next = rim[Math.max(0, i)],
      last = i > 0 ? rim[i - 1] : rim[rim.length - 1];
    const turn = Math.PI * 2;
    const span = (next.angle - last.angle + turn) % turn;
    const k = span ? ((angle - last.angle + turn) % turn) / span : 0;
    return last.radius + (next.radius - last.radius) * k;
  }
  /** Distance from the centreline: negative on the island side. */
  offset(p: Point) {
    return this.distance(p) - this.radius(this.angle(p));
  }
  outline(offset: number): Point[] {
    return Array.from({ length: STEPS + 1 }, (_, i): Point => {
      const a = ((i % STEPS) / STEPS) * Math.PI * 2 - Math.PI;
      const r = this.radius(a) + offset;
      return [
        this.centre[0] + Math.sin(a) * r,
        this.centre[1] + Math.cos(a) * r,
      ];
    });
  }
}

const found = new WeakMap<Feature[], Round[]>();
/** Every roundabout; one may be mapped as several arcs. */
export function roundabouts(features: Feature[]): Round[] {
  const known = found.get(features);
  if (known) return known;
  const groups: Point[][] = [],
    whole: Point[][] = [];
  for (const f of features) {
    if (f.kind !== "road" || f.tags.junction !== "roundabout") continue;
    for (const line of f.lines ?? []) {
      const [a, b] = [line[0], line.at(-1)!];
      // A closed ring is complete, even with another one next to it.
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.1) {
        whole.push([...line]);
        continue;
      }
      const group = groups.find((g) =>
        g.some((p) =>
          line.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 30),
        ),
      );
      if (group) group.push(...line);
      else groups.push([...line]);
    }
  }
  const rounds = [...whole, ...groups].map((g) => new Round(g));
  found.set(features, rounds);
  return rounds;
}
export const roundAt = (features: Feature[], p: Point, margin = 0) =>
  roundabouts(features).find(
    (r) => r.distance(p) < r.reach + 12 && r.offset(p) < HALF + margin,
  );

type Look = {
  /** Outer radius of the island, or how far inside the centreline it ends. */
  inset: number;
  circle?: { centre: Point; radius: number };
  striped?: boolean;
  grass?: string;
};
/** Islands compared with aerial photographs. */
const LOOKS: [Point, Look][] = [
  [
    [-330, -411],
    {
      inset: -5.5,
      circle: { centre: [-331.2, -410.6], radius: 9.4 },
      grass: "#a3a267",
    },
  ],
  [[-1149, 46], { inset: -3.5, striped: true, grass: "#aeaa6e" }],
  [[-677, 960], { inset: -4, striped: true, grass: "#aeaa6e" }],
  [[-682, -1128], { inset: -3.8, striped: true, grass: "#a5a669" }],
  [[2022, -73], { inset: -4.4, grass: "#98a05c" }],
];

/** Blue disc with three white arrows going round. */
function arrows(m: Prop, y: number) {
  m.bar([0, 0, 0], [0, y + 0.4, 0], 0.04, 0.04, "#9a9d9e", 6);
  m.bar([0, y, 0.03], [0, y, 0.07], 0.42, 0.42, "#1f5fae", 18);
  m.bar([0, y, 0.02], [0, y, 0.06], 0.46, 0.46, "#f3f3ef", 18);
  const at = (a: number, r: number): [number, number] => [
    Math.cos(a) * r,
    y + Math.sin(a) * r,
  ];
  for (let k = 0; k < 3; k++) {
    const from = (k * Math.PI * 2) / 3;
    for (let i = 0; i < 3; i++) {
      const [a, b] = [from + i * 0.4, from + (i + 1) * 0.4];
      m.slab(
        [at(a, 0.2), at(a, 0.28), at(b, 0.28), at(b, 0.2)],
        0.07,
        0.085,
        "#ffffff",
      );
    }
    const end = from + 1.2;
    m.slab(
      [at(end, 0.13), at(end, 0.35), at(end + 0.5, 0.24)],
      0.07,
      0.085,
      "#ffffff",
    );
  }
}
/** Give-way triangle, point down. */
export function giveWay(m: Prop) {
  m.bar([0, 0, 0], [0, 2.3, 0], 0.04, 0.04, "#9a9d9e", 6);
  const triangle = (s: number): [number, number][] => [
    [0, 2.05 - s],
    [s * 0.87, 2.05 + s / 2],
    [-s * 0.87, 2.05 + s / 2],
  ];
  m.slab(triangle(0.5), 0.04, 0.07, "#c4302b");
  m.slab(triangle(0.31), 0.07, 0.085, "#f6f5f0");
}

type Approach = {
  q: Point;
  out: Point;
  width: number;
  entry: boolean;
  oneway: boolean;
};
/** Where each road meets the ring, with its direction away from it. */
export function approaches(round: Round, features: Feature[]): Approach[] {
  const list: Approach[] = [];
  for (const f of features) {
    if (
      f.kind !== "road" ||
      f.tags.junction === "roundabout" ||
      !/^(primary|secondary|tertiary|residential|unclassified)/.test(
        f.tags.highway,
      )
    )
      continue;
    const oneway = ["yes", "1", "true"].includes(f.tags.oneway);
    for (const [l, line] of (f.lines ?? []).entries())
      for (const start of [true, false]) {
        const path = start ? line : [...line].reverse();
        if (
          round.distance(path[0]) > round.reach + 3 ||
          Math.abs(round.offset(path[0])) > 1.5
        )
          continue;
        for (let i = 1; i < path.length; i++) {
          const [a, b] = [path[i - 1], path[i]];
          const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const out: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
          let hit: Point | null = null;
          for (let d = 0; d <= length && !hit; d += 0.4) {
            const q: Point = [a[0] + out[0] * d, a[1] + out[1] * d];
            if (round.offset(q) > HALF + 0.6) hit = q;
          }
          if (!hit) continue;
          const width =
            f.widths?.[l]?.[start ? 0 : line.length - 2] ||
            roadWidth(f.tags.highway);
          list.push({
            q: hit,
            out,
            width: Math.min(width, oneway ? 5 : 9),
            entry: !oneway || !start,
            oneway,
          });
          break;
        }
      }
  }
  return list;
}

export function addRoundabouts(
  features: Feature[],
  at: At,
  nav: Navigation,
  paving: { marks: MeshBuilder },
) {
  for (const round of roundabouts(features)) {
    const { centre } = round;
    const look: Look = LOOKS.find(([p]) => round.distance(p) < 15)?.[1] ?? {
      inset: -4.7,
    };
    const roads = approaches(round, features);
    // On the last layer, to cover the lines of the roads underneath.
    paving.marks.cap([round.outline(HALF)], 0, "#a3a19c");

    const edge = round.outline(HALF - 0.45);
    for (let i = 1; i < edge.length; i++) {
      const m: Point = [
        (edge[i - 1][0] + edge[i][0]) / 2,
        (edge[i - 1][1] + edge[i][1]) / 2,
      ];
      // The line opens where a road comes in.
      if (
        roads.some(
          ({ q, width }) =>
            Math.hypot(q[0] - m[0], q[1] - m[1]) < width / 2 + 1.6,
        )
      )
        continue;
      paving.marks.ribbon([edge[i - 1], edge[i]], 0.14, "#efede5", false);
    }

    const rim = (shrink: number): Point[] =>
      look.circle
        ? Array.from({ length: STEPS + 1 }, (_, i): Point => {
            const a = ((i % STEPS) / STEPS) * Math.PI * 2;
            const r = look.circle!.radius - shrink;
            return [
              look.circle!.centre[0] + Math.sin(a) * r,
              look.circle!.centre[1] + Math.cos(a) * r,
            ];
          })
        : round.outline(look.inset - shrink);
    paving.marks.ribbon(rim(-0.35), 0.14, "#efede5", false);
    // Under the flyover, where one passes over it.
    const layers = at(centre, (p) => elevation(p, -Infinity)).plain;
    const [outer, inner, lawn] = [
      rim(0),
      rim(0.3),
      rim(look.striped ? 0.3 : 1.3),
    ];
    for (let i = 1; i < outer.length; i++) {
      const [a, b, c, d] = [outer[i - 1], outer[i], inner[i], inner[i - 1]];
      const color = !look.striped ? "#d2ccbf" : i % 2 ? "#f1f0ea" : "#4a4a48";
      layers.quad(
        [a[0], -0.1, a[1]],
        [b[0], -0.1, b[1]],
        [b[0], 0.15, b[1]],
        [a[0], 0.15, a[1]],
        color,
      );
      layers.quad(
        [a[0], 0.15, a[1]],
        [b[0], 0.15, b[1]],
        [c[0], 0.15, c[1]],
        [d[0], 0.15, d[1]],
        color,
      );
      if (look.striped) continue;
      const [e, f] = [lawn[i], lawn[i - 1]];
      layers.quad(
        [d[0], 0.15, d[1]],
        [c[0], 0.15, c[1]],
        [e[0], 0.16, e[1]],
        [f[0], 0.16, f[1]],
        i % 2 ? "#b8a995" : "#ad9e8b",
      );
    }
    layers.cap([lawn], 0.16, look.grass ?? "#87a052");

    const placed: Point[] = [];
    const put = (p: Point, heading: number, draw: (m: Prop) => void) => {
      if (!nav.isFree(p, 0.2)) return;
      draw(new Prop(at(p), p, heading));
      nav.addObstacle(p, 0.08);
    };
    const hub = look.circle?.centre ?? centre;
    for (const { q, out, width, entry, oneway } of roads) {
      if (!entry) continue;
      // Drivers come in against `out` and keep to their right.
      const right: Point = [out[1], -out[0]];
      const lateral = (s: number, d = 0): Point => [
        q[0] + right[0] * s + out[0] * d,
        q[1] + right[1] * s + out[1] * d,
      ];
      for (
        let s = oneway ? 0.3 - width / 2 : 0.3;
        s < width / 2 - 0.5;
        s += 0.85
      )
        paving.marks.ribbon(
          [lateral(s), lateral(s + 0.5)],
          0.45,
          "#f1efe8",
          false,
        );
      const facing = Math.atan2(out[0], out[1]);
      const post = [0.6, 1.1, 1.7]
        .map((o) => lateral(width / 2 + o, 0.6))
        .find(
          (p) => nav.roadClearance(p) > 0.15 && round.offset(p) > HALF + 0.2,
        );
      if (post) put(post, facing, giveWay);
      const l = Math.hypot(q[0] - hub[0], q[1] - hub[1]);
      const u: Point = [(q[0] - hub[0]) / l, (q[1] - hub[1]) / l];
      const near = look.circle
        ? look.circle.radius
        : round.radius(Math.atan2(u[0], u[1])) + look.inset;
      const spot: Point = [
        hub[0] + u[0] * (near - 0.7),
        hub[1] + u[1] * (near - 0.7),
      ];
      if (placed.some((p) => Math.hypot(p[0] - spot[0], p[1] - spot[1]) < 6))
        continue;
      placed.push(spot);
      put(spot, Math.atan2(u[0], u[1]), (m) => {
        m.box(0, 0.1, 0.1, 0.5, 0.95, 0.3, "#f2c230");
        arrows(m, 1.65);
      });
    }
    if (look.circle) hedged(look.circle, at, nav);
  }
}

/** Next to the supermarket: a clipped ring of hedge around white stones. */
function hedged(
  { centre, radius }: { centre: Point; radius: number },
  at: At,
  nav: Navigation,
) {
  const m = new Prop(at(centre), centre, 0.5);
  const n = 40;
  for (let i = 0; i < n; i++) {
    if (i % 10 === 0) continue;
    const a = (i / n) * Math.PI * 2,
      r = radius - 1.5;
    const p: Point = [centre[0] + Math.sin(a) * r, centre[1] + Math.cos(a) * r];
    new Prop(at(p), p, a).box(
      0,
      0.1,
      0,
      1.3,
      0.62 + (i % 3) * 0.05,
      0.85,
      ["#55793b", "#4d7036", "#5f8443"][i % 3],
      0.08,
    );
    nav.addObstacle(p, 0.5);
  }
  m.bar([0, 0.1, 0], [0, 0.3, 0], 1.9, 1.8, "#d8d3c6", 16);
  m.box(-0.5, 0.3, 0, 0.6, 1.7, 0.5, "#f0ede4", 0.08);
  m.box(0.45, 0.3, 0.2, 0.5, 1.15, 0.5, "#f0ede4", 0.06);
  m.ball(0.45, 1.85, 0.2, 0.42, "#f5f3ec");
  m.ball(-0.4, 0.62, 1, 0.34, "#e6e2d6");
  nav.addObstacle(centre, 1.7);
}
