import { nearestOnLine, type Point } from "../src/geo";
import type { Navigation } from "../src/navigation";
import { roadWidth } from "../src/roads";
import { DITCH } from "../src/ditches";
import type { WorldData } from "../src/types";
import { lengthOf, Waters } from "./waters";

/** Grass bank on either side of the water. */
const BANK = 0.6,
  STEP = 4,
  /** How far from the road its field may begin. */
  REACH = 8,
  /** Shorter pieces look like puddles. */
  SHORTEST = 40,
  /** Entrances and side roads a ditch passes under. */
  CULVERT = 30,
  /** Two ditches closer than this, side by side, are one too many. */
  APART = 14;

/** Points every few metres along a line, with its direction there. */
function stations(line: Point[], widths: number[]) {
  const result: { p: Point; dir: Point; half: number }[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.01) continue;
    const dir: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const n = Math.max(1, Math.round(length / STEP));
    for (let k = 0; k < n; k++) {
      const t = ((k + 0.5) * length) / n;
      result.push({
        p: [a[0] + dir[0] * t, a[1] + dir[1] * t],
        dir,
        half: widths[i - 1] / 2,
      });
    }
  }
  return result;
}

/** Drops the points that a straight line passes close to anyway. */
function straighten(line: Point[], slack = 0.2): Point[] {
  if (line.length < 3) return line;
  const ends = [line[0], line[line.length - 1]];
  let worst = 0,
    at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const { distance } = nearestOnLine(line[i], ends);
    if (distance > worst) [worst, at] = [distance, i];
  }
  if (worst < slack) return ends;
  return [
    ...straighten(line.slice(0, at + 1), slack).slice(0, -1),
    ...straighten(line.slice(at), slack),
  ];
}

/** Joins the stretches of a road, which the survey splits at every junction. */
function wholeRoads(data: WorldData) {
  type Stretch = { line: Point[]; widths: number[] };
  const parts: Stretch[] = [];
  for (const f of data.features)
    if (f.kind === "road")
      for (const [l, line] of (f.lines ?? []).entries())
        if (line.length > 1)
          parts.push({
            line,
            widths: line
              .slice(1)
              .map((_, i) => f.widths?.[l]?.[i] || roadWidth(f.tags.highway)),
          });
  const key = (p: Point) => p.map((v) => v.toFixed(1)).join();
  const ends = new Map<string, Stretch[]>();
  for (const part of parts)
    for (const p of [part.line[0], part.line.at(-1)!])
      ends.set(key(p), [...(ends.get(key(p)) ?? []), part]);
  const turned = ({ line, widths }: Stretch): Stretch => ({
    line: [...line].reverse(),
    widths: [...widths].reverse(),
  });
  const used = new Set<Stretch>();
  const extend = (road: Stretch) => {
    for (;;) {
      const [p, q] = road.line.slice(-2);
      let best: Stretch | null = null,
        chosen: Stretch | null = null,
        straight = 0.75;
      for (const part of ends.get(key(q)) ?? []) {
        if (used.has(part)) continue;
        const next = key(part.line[0]) === key(q) ? part : turned(part);
        const [a, b] = next.line;
        const cos =
          ((q[0] - p[0]) * (b[0] - a[0]) + (q[1] - p[1]) * (b[1] - a[1])) /
          (Math.hypot(q[0] - p[0], q[1] - p[1]) *
            Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
        if (cos > straight) [best, chosen, straight] = [next, part, cos];
      }
      if (!best || !chosen) return road;
      used.add(chosen);
      road = {
        line: [...road.line, ...best.line.slice(1)],
        widths: [...road.widths, ...best.widths],
      };
    }
  };
  return parts
    .sort((a, b) => lengthOf(b.line) - lengthOf(a.line))
    .flatMap((part) => {
      if (used.has(part)) return [];
      used.add(part);
      return [extend(turned(extend(part)))];
    });
}

/**
 * Ditches between the fields and the roads along them. The survey only has the
 * larger ones, so these are drawn where a field meets a road: on one side of
 * it, passing under entrances and side roads, and not along other water.
 */
export function roadsideDitches(
  data: WorldData,
  nav: Navigation,
  waters: Waters,
): Point[][] {
  const field = (p: Point) => nav.groundAt(p) === "field";
  const room = DITCH / 2 + BANK;
  const clear = (p: Point) =>
    nav.roadClearance(p) > room - 0.05 &&
    nav.isFree(p, room) &&
    ![0, 1, 2, 3].some((i) => {
      const a = (i * Math.PI) / 2;
      const q: Point = [p[0] + Math.sin(a) * room, p[1] + Math.cos(a) * room];
      return !/field|wild|green|wood|verge|^$/.test(nav.groundAt(q));
    });
  /** Whether a pipe can go straight from a to b. */
  const passes = (a: Point, b: Point) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let k = 1; k < n; k++) {
      const p: Point = [
        a[0] + ((b[0] - a[0]) * k) / n,
        a[1] + ((b[1] - a[1]) * k) / n,
      ];
      if (!nav.isFree(p, room, true)) return false;
    }
    return true;
  };

  const roads = wholeRoads(data).map(({ line, widths }) => {
    const along = stations(line, widths);
    const sides = [-1, 1].map((side) => {
      const away = along.map(({ p, dir, half }) => {
        const at = (d: number): Point => [
          p[0] - dir[1] * d * side,
          p[1] + dir[0] * d * side,
        ];
        for (let d = half + 0.1; d < half + REACH; d += 0.5) {
          const q = at(d);
          // Whatever lies across another road is that road's business.
          if (d > half + 0.7 && nav.roadClearance(q) < 0) return 0;
          if (field(q)) return field(at(d + 4)) ? d + room : 0;
        }
        return 0;
      });
      const runs: Point[][] = [];
      let run: Point[] = [];
      const close = () => {
        if (run.length > 1) runs.push(run);
        run = [];
      };
      along.forEach(({ p, dir }, i) => {
        if (!away[i]) return close();
        // Follows the outermost edge nearby, rather than each of its corners.
        const beside = [i - 1, i, i + 1].map((j) => {
          const near = [j - 1, j, j + 1].map((k) => away[k] ?? 0);
          return Math.max(...near) || away[i];
        });
        const d = beside.reduce((s, v) => s + v, 0) / 3;
        const q: Point = [p[0] - dir[1] * d * side, p[1] + dir[0] * d * side];
        if (!clear(q)) return close();
        const last = run[run.length - 1];
        if (last) {
          const gap = Math.hypot(q[0] - last[0], q[1] - last[1]);
          // Inside a sharp bend the points would run backwards.
          if ((q[0] - last[0]) * dir[0] + (q[1] - last[1]) * dir[1] < 0.3)
            return;
          const middle: Point = [(q[0] + last[0]) / 2, (q[1] + last[1]) / 2];
          if (gap > STEP * 3 || !clear(middle)) close();
        }
        run.push(q);
      });
      close();
      return { runs, length: runs.reduce((s, r) => s + lengthOf(r), 0) };
    });
    // The other side only fills in where the first has none.
    sides.sort((a, b) => b.length - a.length);
    return sides;
  });
  roads.sort((a, b) => b[0].length - a[0].length);

  const join = (runs: Point[][]) => {
    const joined: Point[][] = [];
    for (const run of runs) {
      const before = joined.at(-1);
      const [a, b] = [before?.at(-1), run[0]];
      if (
        before &&
        a &&
        Math.hypot(b[0] - a[0], b[1] - a[1]) < CULVERT &&
        passes(a, b)
      )
        before.push(...run);
      else joined.push([...run]);
    }
    return joined;
  };
  /** Inside a hairpin, a ditch would come back beside itself. */
  const once = (run: Point[]) => {
    const beside = run.findIndex((p, i) => {
      let along = 0;
      for (let k = i - 1; k >= 0; k--) {
        along += Math.hypot(
          run[k + 1][0] - run[k][0],
          run[k + 1][1] - run[k][1],
        );
        const gap = Math.hypot(run[k][0] - p[0], run[k][1] - p[1]);
        if (gap < APART && along > APART * 2.5) return true;
      }
      return false;
    });
    return beside < 0 ? run : run.slice(0, beside);
  };
  const lines: Point[][] = [];
  for (const side of [0, 1])
    for (const road of roads) {
      const kept = road[side].runs.flatMap((run) =>
        waters.without(run, APART, true),
      );
      for (const run of join(kept).map(once)) {
        if (lengthOf(run) < SHORTEST) continue;
        const line = straighten(run);
        for (const at of [0, -1]) {
          const end = line.at(at)!;
          const water = waters.nearest(end, 12);
          if (!water || water.distance < 0.5 || !passes(end, water.point))
            continue;
          const shore = waters.shore(end, water.point);
          if (at) line.push(shore);
          else line.unshift(shore);
        }
        lines.push(line);
        waters.addLine(line, DITCH / 2);
      }
    }
  return lines;
}
