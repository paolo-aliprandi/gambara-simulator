import {
  nearestOnLine,
  pointInPolygon,
  signedArea,
  type Point,
  type Polygon,
} from "../src/geo";
import type { Navigation } from "../src/navigation";
import type { WorldData } from "../src/types";
import { waterWidth, type Ditches } from "../src/ditches";

const CELL = 20;
/** Lines this close to a surveyed canal are the same water, drawn twice. */
const SAME = 6;
/** Breaks in a canal, mostly at bridges, that water passes through. */
const BREAK = 20;
/** Land narrower than this between two canals is a fault of the survey. */
const SLIVER = 1.2;

export const lengthOf = (line: Point[]) =>
  line
    .slice(1)
    .reduce(
      (s, p, i) => s + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]),
      0,
    );

const between = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

const boxOf = ([ring]: Polygon) => {
  const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]));
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
};

type Edge = { a: Point; b: Point; half: number };

/** Edges of the water laid down so far. */
export class Waters {
  private cells = new Map<string, Edge[]>();
  private boxes: number[][];
  constructor(private canals: Polygon[]) {
    this.boxes = canals.map(boxOf);
    for (const polygon of canals)
      for (const ring of polygon) this.addLine(ring, 0);
  }
  addLine(line: Point[], half: number) {
    for (let i = 1; i < line.length; i++) {
      const edge = { a: line[i - 1], b: line[i], half };
      const n = Math.ceil(lengthOf([edge.a, edge.b]) / 5) || 1;
      const keys = new Set<string>();
      for (let k = 0; k <= n; k++)
        keys.add(key(between(edge.a, edge.b, k / n)));
      for (const k of keys) {
        const list = this.cells.get(k);
        if (list) list.push(edge);
        else this.cells.set(k, [edge]);
      }
    }
  }
  private inside(p: Point) {
    return this.boxes.some(
      ([x0, z0, x1, z1], i) =>
        p[0] >= x0 &&
        p[0] <= x1 &&
        p[1] >= z0 &&
        p[1] <= z1 &&
        pointInPolygon(p, this.canals[i]),
    );
  }
  /** Where the way from a to b first meets a canal, or else b. */
  shore(a: Point, b: Point): Point {
    const n = Math.ceil(lengthOf([a, b]) / 0.2) || 1;
    for (let k = 1; k < n; k++) {
      const p = between(a, b, k / n);
      if (this.inside(p)) return p;
    }
    return b;
  }
  /** Closest water within reach, optionally only if it runs along `dir`. */
  nearest(p: Point, reach: number, dir?: Point) {
    let best: { distance: number; point: Point } | null = null;
    for (const dx of [-CELL, 0, CELL])
      for (const dz of [-CELL, 0, CELL])
        for (const { a, b, half } of this.cells.get(
          key([p[0] + dx, p[1] + dz]),
        ) ?? []) {
          if (dir) {
            const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const cos =
              ((b[0] - a[0]) * dir[0] + (b[1] - a[1]) * dir[1]) / length;
            if (Math.abs(cos) < 0.75) continue;
          }
          const { distance, point } = nearestOnLine(p, [a, b]);
          if (distance - half < (best?.distance ?? reach))
            best = { distance: distance - half, point };
        }
    return best;
  }
  /** What is left of a line away from the water, or from water beside it. */
  without(line: Point[], reach: number, beside = false): Point[][] {
    const pieces: Point[][] = [];
    let piece: Point[] = [];
    line.forEach((p, i) => {
      const [a, b] = [
        line[Math.max(0, i - 1)],
        line[Math.min(line.length - 1, i + 1)],
      ];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const dir: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      if (!this.inside(p) && !this.nearest(p, reach, beside ? dir : undefined))
        return piece.push(p);
      if (piece.length > 1) pieces.push(piece);
      piece = [];
    });
    if (piece.length > 1) pieces.push(piece);
    return pieces;
  }
}
const key = (p: Point) =>
  `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;

export const canalsOf = (data: WorldData) =>
  data.features
    .filter((f) => f.kind === "water")
    .flatMap((f) => f.polygons ?? []);

/** Surveyed lines, without those that repeat a canal, led into it instead. */
export function streams(data: WorldData, waters: Waters): Ditches["streams"] {
  const result: Ditches["streams"] = [];
  const seen = new Set<string>();
  for (const f of data.features) {
    if (f.kind !== "waterway") continue;
    const lines: Point[][] = [];
    for (const line of f.lines ?? []) {
      // Watercourses are mapped both whole and in stretches.
      const fine: (Point | null)[] = [];
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const id = [a, b].map(String).sort().join();
        if (seen.has(id)) {
          fine.push(null);
          continue;
        }
        seen.add(id);
        const n = Math.ceil(lengthOf([a, b]) / 3) || 1;
        for (let k = fine.at(-1) ? 1 : 0; k <= n; k++)
          fine.push(between(a, b, k / n));
      }
      const runs: Point[][] = [[]];
      for (const p of fine)
        if (p) runs.at(-1)!.push(p);
        else runs.push([]);
      for (const run of runs)
        for (const piece of waters.without(run, SAME)) {
          if (lengthOf(piece) < 15) continue;
          const out = simple(piece);
          for (const at of [0, -1]) {
            const end = out.at(at)!;
            const water = waters.nearest(end, SAME * 2);
            // Cut short above, or stops there in the survey too.
            if (!water) continue;
            const shore = waters.shore(end, water.point);
            if (at) out.push(shore);
            else out.unshift(shore);
          }
          lines.push(out);
        }
    }
    if (lines.length) result.push({ id: f.id, tags: f.tags, lines });
  }
  for (const { tags, lines } of result)
    for (const line of lines)
      waters.addLine(line, waterWidth(tags.waterway) / 2);
  return result;
}

/** Drops the points that lie on a straight line. */
function simple(line: Point[]): Point[] {
  const out = [line[0]];
  for (let i = 1; i < line.length - 1; i++)
    if (nearestOnLine(line[i], [out.at(-1)!, line[i + 1]]).distance > 0.05)
      out.push(line[i]);
  return [...out, line.at(-1)!];
}

/** Points at most a step apart along a ring. */
function paced(ring: Point[], step: number): Point[] {
  return ring.slice(1).flatMap((b, i) => {
    const n = Math.ceil(lengthOf([ring[i], b]) / step) || 1;
    return Array.from({ length: n }, (_, k) => between(ring[i], b, k / n));
  });
}

/** Outline of a set of points. */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (
        out.length > 1 &&
        signedArea([out.at(-2)!, out.at(-1)!, p, out.at(-2)!]) <= 0
      )
        out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const ring = [...half(sorted), ...half(sorted.reverse())];
  return [...ring, ring[0]];
}

/** Water between the ends of canals that the survey leaves apart. */
export function links(
  canals: Polygon[],
  nav: Navigation,
  rail: (p: Point) => number,
) {
  const boxes = canals.map(boxOf);
  const rings: Point[][] = [];
  for (let i = 0; i < canals.length; i++)
    for (let j = i + 1; j < canals.length; j++) {
      const [s, t] = [boxes[i], boxes[j]];
      if (
        s[0] > t[2] + BREAK ||
        t[0] > s[2] + BREAK ||
        s[1] > t[3] + BREAK ||
        t[1] > s[3] + BREAK
      )
        continue;
      const [one, two] = [canals[i][0], canals[j][0]];
      const sides = [
        [one, two],
        [two, one],
      ].map(([from, to]) =>
        paced(from, 0.5).map((p) => ({ p, ...nearestOnLine(p, to) })),
      );
      const gap = Math.min(...sides.flat().map((s) => s.distance));
      if (gap > BREAK) continue;
      // Slivers of land between canals that touch, or the ends of two canals.
      const reach = gap < SLIVER ? SLIVER : gap + 0.8;
      const close = sides.map((side) => side.filter((s) => s.distance < reach));
      if (gap >= SLIVER) {
        const [{ p }] = close.flat();
        // Side by side, rather than one after the other.
        if (close.flat().some((s) => lengthOf([p, s.p]) > gap + 12)) continue;
        const free = close.flat().every((s) =>
          [0, 0.25, 0.5, 0.75, 1].every((k) => {
            const q = between(s.p, s.point, k);
            return nav.isFree(q, 0.1, true) && rail(q) > 5;
          }),
        );
        if (!free) continue;
      }
      if (gap >= SLIVER) {
        rings.push(hull(close.flat().flatMap((s) => [s.p, s.point])));
        continue;
      }
      for (const side of sides) {
        let run: typeof side = [];
        const finish = () => {
          const ring = simple([
            ...run.map((s) => s.p),
            ...run.reverse().map((s) => s.point),
          ]);
          if (run.length > 1 && Math.abs(signedArea([...ring, ring[0]])) > 0.05)
            rings.push([...ring, ring[0]]);
          run = [];
        };
        for (const s of [...side, side[0]]) {
          const last = run.at(-1);
          if (s.distance >= reach) finish();
          else {
            if (last && lengthOf([last.point, s.point]) > 3) finish();
            run.push(s);
          }
        }
        finish();
      }
    }
  return rings;
}
