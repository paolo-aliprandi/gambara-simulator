import { nearestOnLine, type Point } from "./geo";
import type { Edge, RoadGraph } from "./roads";
import { STOPS } from "./stops";

/** Seconds with the doors open. */
export const DWELL = 4.5;
/** Seconds lost slowing down for a stop and moving off again. */
const BRAKING = 4;
/** How close to the sign the timetable can be read. */
const READABLE = 5;
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Via Brescia and Via Mantova, well outside the town. */
const GAMBARA: Point[] = [
  [-434, -739],
  [1506, 1],
];
/** From the road to Gambara, through the centre of Fiesse, past Cadimarco. */
const FIESSE: Point[] = [
  [2560, 1488],
  [2187, 2578],
  [4981, 3915],
];
/** From the road to Gambara to that for Mantova, along the edge of Asola. */
const ASOLA: Point[] = [
  [2560, 1488],
  [2187, 2578],
  [9317, 3466],
  [10608, 3106],
];
/** Via Roma, continuing beyond the school stops in Gottolengo. */
const GOTTOLENGO: Point[] = [
  [-434, -739],
  [-2250, -4600],
];
/** From the road to Gottolengo, through Piazza Roma, to that for Brescia. */
const GHEDI: Point[] = [
  [361.06, -12509.63],
  [-1217.14, -16266.68],
  [-1735.23, -16335.59],
  [-1895, -17613],
];

/** One direction of the bus service along the main road. */
export class Line {
  /** Distance from the start of the line to that of each edge. */
  readonly starts: number[] = [];
  readonly calls: { name: string; p: Point; along: number }[] = [];

  constructor(
    readonly edges: Edge[],
    /** Where it is bound for. */
    readonly to: string,
  ) {
    let total = 0;
    for (const e of edges) {
      this.starts.push(total);
      total += e.length;
    }
    for (const { name, p } of STOPS) {
      const best = edges
        .map((e, i) => ({ e, i, ...nearestOnLine(p, [e.a, e.b]) }))
        .reduce((a, b) => (b.distance < a.distance ? b : a));
      const { e, i, point, distance } = best;
      // Only the stops on the side of the doors.
      const right = e.dir[0] * (p[1] - e.a[1]) - e.dir[1] * (p[0] - e.a[0]) > 0;
      if (right && distance < 14)
        this.calls.push({ name, p, along: this.starts[i] + gap(e.a, point) });
    }
    this.calls.sort((a, b) => a.along - b.along);
  }
  /** Seconds a bus takes between two points of the line, traffic aside. */
  travel(from: number, to: number, pace: (e: Edge) => number): number {
    let seconds = 0;
    for (const [i, e] of this.edges.entries()) {
      const start = Math.max(from, this.starts[i]);
      const end = Math.min(to, this.starts[i] + e.length);
      if (end > start) seconds += (end - start) / pace(e);
    }
    const calls = this.calls.filter((c) => c.along > from && c.along < to - 1);
    return seconds + calls.length * (DWELL + BRAKING);
  }
  /** Where the line comes within reach of p, unless it starts close by. */
  approach(p: Point, reach: number): { leg: number; t: number } | null {
    for (const [leg, e] of this.edges.entries())
      for (let t = 0; t < e.length; t += 8) {
        const d = gap(p, [e.a[0] + e.dir[0] * t, e.a[1] + e.dir[1] * t]);
        if (d < reach) return d > reach / 2 ? { leg, t } : null;
      }
    return null;
  }
}

export function busLines(graph: RoadGraph): Line[] {
  const id = (p: Point) =>
    graph.nodes.findIndex((n) => n[0] === p[0] && n[1] === p[1]);
  return [
    { through: GAMBARA, to: "Mantova" },
    { through: [...GAMBARA].reverse(), to: "Brescia" },
    { through: FIESSE, to: "Cadimarco" },
    { through: ASOLA, to: "Asola" },
    { through: [...FIESSE].reverse(), to: "Gambara" },
    { through: [...ASOLA].reverse(), to: "Gambara" },
    { through: GOTTOLENGO, to: "Gottolengo" },
    { through: [...GOTTOLENGO].reverse(), to: "Gambara" },
    { through: GHEDI, to: "Brescia" },
  ].flatMap(({ through, to }) => {
    const ids = through
      .slice(1)
      .flatMap((p, i) => graph.route(through[i], p))
      .map(id)
      .filter((n, i, all) => n >= 0 && n !== all[i - 1]);
    const edges = ids
      .slice(1)
      .map((n, i) => graph.out[ids[i]].find((e) => e.to === n && e.traffic));
    return edges.length && edges.every((e) => e !== undefined)
      ? [new Line(edges, to)]
      : [];
  });
}

/** The stop whose sign can be read from p. */
export const stopNear = (p: Point) =>
  STOPS.find((s) => gap(s.p, p) < READABLE) ?? null;

export function arrival(to: string, seconds: number): string {
  if (seconds <= 0) return `Bus per ${to} · in fermata`;
  if (seconds < 8) return `Bus per ${to} · in arrivo`;
  const rounded = Math.ceil(seconds / 5) * 5;
  const [m, s] = [Math.floor(rounded / 60), rounded % 60];
  const time = [m && `${m} min`, s && `${s} s`].filter(Boolean).join(" ");
  return `Bus per ${to} · tra circa ${time}`;
}
