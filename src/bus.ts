import { nearestOnLine, type Point } from "./geo";
import type { Edge, RoadGraph } from "./roads";
import { STOPS } from "./stops";

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Via Brescia and Via Mantova, well outside the town. */
const ENDS: [Point, Point] = [
  [-434, -739],
  [1506, 1],
];

/** One direction of the bus service along the main road. */
export class Line {
  /** Distance from the start of the line to that of each edge. */
  readonly starts: number[] = [];
  readonly calls: { name: string; along: number }[] = [];

  constructor(readonly edges: Edge[]) {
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
        this.calls.push({ name, along: this.starts[i] + gap(e.a, point) });
    }
    this.calls.sort((a, b) => a.along - b.along);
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
  return [ENDS, [...ENDS].reverse() as [Point, Point]].flatMap(([a, b]) => {
    const ids = graph
      .route(a, b)
      .map(id)
      .filter((n, i, all) => n >= 0 && n !== all[i - 1]);
    const edges = ids
      .slice(1)
      .map((to, i) => graph.out[ids[i]].find((e) => e.to === to && e.traffic));
    return edges.length && edges.every((e) => e !== undefined)
      ? [new Line(edges)]
      : [];
  });
}
