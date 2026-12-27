import { nearestOnLine, type Point } from "../src/geo";
import type { Navigation } from "../src/navigation";
import { roadWidth } from "../src/roads";
import { DITCH } from "../src/ditches";
import type { WorldData } from "../src/types";

/** Grass bank on either side of the water. */
const BANK = 0.6,
  STEP = 4,
  /** How far from the road its field may begin. */
  REACH = 8,
  /** Shorter pieces look like puddles. */
  SHORTEST = 8;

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

/**
 * Ditches between the fields and the roads along them. The survey only has the
 * larger ones, so these are drawn wherever a field meets a road, leaving out
 * junctions, entrances and the stretches with a surveyed ditch or canal.
 */
export function roadsideDitches(data: WorldData, nav: Navigation): Point[][] {
  const CELL = 40;
  const mapped = new Map<string, Point[][]>();
  const key = (x: number, z: number) =>
    `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  for (const f of data.features)
    if (f.kind === "waterway")
      for (const line of f.lines ?? [])
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1], line[i]];
          const cells = new Set<string>();
          const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10) || 1;
          for (let k = 0; k <= n; k++)
            for (const dx of [-5, 5])
              for (const dz of [-5, 5])
                cells.add(
                  key(
                    a[0] + ((b[0] - a[0]) * k) / n + dx,
                    a[1] + ((b[1] - a[1]) * k) / n + dz,
                  ),
                );
          for (const cell of cells)
            mapped.set(cell, [...(mapped.get(cell) ?? []), [a, b]]);
        }
  const field = (p: Point) => nav.groundAt(p) === "field";
  const room = DITCH / 2 + BANK;
  const clear = (p: Point) =>
    nav.roadClearance(p) > room - 0.05 &&
    nav.isFree(p, room) &&
    ![0, 1, 2, 3].some((i) => {
      const a = (i * Math.PI) / 2;
      const q: Point = [p[0] + Math.sin(a) * room, p[1] + Math.cos(a) * room];
      return !/field|wild|green|wood|verge|^$/.test(nav.groundAt(q));
    }) &&
    !mapped
      .get(key(...p))
      ?.some((segment) => nearestOnLine(p, segment).distance < 4);

  const lines: Point[][] = [];
  for (const f of data.features) {
    if (f.kind !== "road") continue;
    for (const [l, line] of (f.lines ?? []).entries()) {
      const widths = line
        .slice(1)
        .map((_, i) => f.widths?.[l]?.[i] || roadWidth(f.tags.highway));
      const along = stations(line, widths);
      for (const side of [-1, 1]) {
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
        let run: Point[] = [];
        const close = () => {
          const length = run
            .slice(1)
            .reduce(
              (s, p, i) => s + Math.hypot(p[0] - run[i][0], p[1] - run[i][1]),
              0,
            );
          if (length >= SHORTEST) lines.push(straighten(run));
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
      }
    }
  }
  return lines.map((line) =>
    line.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]),
  );
}
