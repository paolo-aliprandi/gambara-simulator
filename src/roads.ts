import { nearestOnLine, type Point } from "./geo";
import type { Feature } from "./types";

const WIDTHS: Record<string, number> = {
  primary: 9,
  secondary: 8,
  tertiary: 7,
  tertiary_link: 6,
  residential: 6,
  unclassified: 5.5,
  living_street: 5,
  pedestrian: 5,
  service: 3.8,
  track: 3,
  cycleway: 2.2,
  footway: 1.6,
  path: 1.6,
};
export const roadWidth = (highway: string) => WIDTHS[highway] ?? 4;
const TRAFFIC = new Set([
  "primary",
  "secondary",
  "tertiary",
  "tertiary_link",
  "residential",
  "unclassified",
  "living_street",
]);
const OFF_LIMITS = new Set(["cycleway", "footway", "path", "pedestrian"]);

export type Edge = {
  from: number;
  to: number;
  a: Point;
  b: Point;
  length: number;
  /** Unit direction from a to b. */
  dir: Point;
  width: number;
  highway: string;
  /** False when a one-way restriction forbids this direction. */
  allowed: boolean;
  traffic: boolean;
};

/** Directed graph: every OSM segment yields an edge per direction. */
export class RoadGraph {
  readonly nodes: Point[] = [];
  readonly out: Edge[][] = [];
  readonly edges: Edge[] = [];

  constructor(features: Feature[]) {
    const ids = new Map<string, number>();
    const node = (p: Point) => {
      const key = `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
      let id = ids.get(key);
      if (id === undefined) {
        id = this.nodes.push(p) - 1;
        this.out.push([]);
        ids.set(key, id);
      }
      return id;
    };
    for (const f of features) {
      if (f.kind !== "road") continue;
      const highway = f.tags.highway;
      const reverseOnly = f.tags.oneway === "-1";
      const oneway =
        ["yes", "1", "true"].includes(f.tags.oneway) ||
        f.tags.junction === "roundabout";
      for (const [l, line] of (f.lines ?? []).entries())
        for (let i = 1; i < line.length; i++) {
          const from = node(line[i - 1]),
            to = node(line[i]);
          if (from === to) continue;
          const width = f.widths?.[l]?.[i - 1] || roadWidth(highway);
          this.add(from, to, highway, width, !reverseOnly);
          this.add(to, from, highway, width, !oneway);
        }
    }
  }

  private add(
    from: number,
    to: number,
    highway: string,
    width: number,
    allowed: boolean,
  ) {
    const a = this.nodes[from],
      b = this.nodes[to];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const edge: Edge = {
      from,
      to,
      a,
      b,
      length,
      dir: [(b[0] - a[0]) / length, (b[1] - a[1]) / length],
      width,
      highway,
      allowed,
      traffic: allowed && TRAFFIC.has(highway),
    };
    this.out[from].push(edge);
    this.edges.push(edge);
  }

  private nearest(p: Point) {
    let edge = this.edges[0],
      point = edge.a,
      distance = Infinity;
    for (const candidate of this.edges) {
      const hit = nearestOnLine(p, [candidate.a, candidate.b]);
      if (hit.distance < distance) {
        edge = candidate;
        ({ point, distance } = hit);
      }
    }
    return { edge, point };
  }

  /** Shortest route for the GPS, preferring roads a car may use. */
  route(start: Point, end: Point): Point[] {
    const s = this.nearest(start),
      e = this.nearest(end);
    const same =
      (s.edge.from === e.edge.from && s.edge.to === e.edge.to) ||
      (s.edge.from === e.edge.to && s.edge.to === e.edge.from);
    if (same) return [start, s.point, e.point, end];
    const cost = new Float64Array(this.nodes.length).fill(Infinity);
    const previous = new Int32Array(this.nodes.length).fill(-1);
    const heap: [number, number][] = [];
    const push = (item: [number, number]) => {
      let i = heap.push(item) - 1;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heap[parent][0] <= heap[i][0]) break;
        [heap[parent], heap[i]] = [heap[i], heap[parent]];
        i = parent;
      }
    };
    const pop = () => {
      const top = heap[0],
        last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let child = 2 * i + 1;
          if (child >= heap.length) break;
          if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0])
            child++;
          if (heap[i][0] <= heap[child][0]) break;
          [heap[i], heap[child]] = [heap[child], heap[i]];
          i = child;
        }
      }
      return top;
    };
    const gap = (p: Point, id: number) =>
      Math.hypot(p[0] - this.nodes[id][0], p[1] - this.nodes[id][1]);
    for (const id of [s.edge.from, s.edge.to]) {
      cost[id] = gap(s.point, id);
      push([cost[id], id]);
    }
    while (heap.length) {
      const [c, id] = pop();
      if (c > cost[id]) continue;
      if (cost[e.edge.from] <= c && cost[e.edge.to] <= c) break;
      for (const edge of this.out[id]) {
        const factor = OFF_LIMITS.has(edge.highway)
          ? 6
          : edge.allowed
            ? edge.highway === "track"
              ? 1.6
              : 1
            : 4;
        const next = c + edge.length * factor;
        if (next < cost[edge.to]) {
          cost[edge.to] = next;
          previous[edge.to] = id;
          push([next, edge.to]);
        }
      }
    }
    const last =
      cost[e.edge.from] + gap(e.point, e.edge.from) <
      cost[e.edge.to] + gap(e.point, e.edge.to)
        ? e.edge.from
        : e.edge.to;
    if (!Number.isFinite(cost[last])) return [];
    const path: Point[] = [end, e.point];
    for (let id = last; id !== -1; id = previous[id]) path.push(this.nodes[id]);
    path.push(s.point, start);
    return path.reverse();
  }

  /** Picks where to go at the end of an edge, favouring straight ahead. */
  next(
    edge: Edge,
    usable: (e: Edge) => boolean,
    random: () => number,
  ): Edge | null {
    const all = this.out[edge.to].filter(usable);
    const options = all.filter((e) => e.to !== edge.from);
    if (!options.length) return all[0] ?? null;
    const weights = options.map(
      (e) =>
        0.25 +
        Math.max(0, e.dir[0] * edge.dir[0] + e.dir[1] * edge.dir[1]) ** 2,
    );
    let pick = random() * weights.reduce((x, y) => x + y, 0);
    for (let i = 0; i < options.length; i++)
      if ((pick -= weights[i]) <= 0) return options[i];
    return options[options.length - 1];
  }
}

export function pathLength(path: Point[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++)
    total += Math.hypot(
      path[i][0] - path[i - 1][0],
      path[i][1] - path[i - 1][1],
    );
  return total;
}
