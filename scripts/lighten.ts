import { nearestOnLine, type Point } from "../src/geo";
import type { Feature } from "../src/types";

/** How far the edge of each kind of ground may be moved, in metres. */
const SLACK: Record<string, number> = {
  wild: 0.6,
  field: 0.6,
  green: 0.4,
  wood: 0.6,
};

/** Drops the corners that a straight side passes close to anyway. */
function straighten(line: Point[], slack: number): Point[] {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)!];
  let worst = 0,
    at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const distance =
      a[0] === b[0] && a[1] === b[1]
        ? Math.hypot(line[i][0] - a[0], line[i][1] - a[1])
        : nearestOnLine(line[i], [a, b]).distance;
    if (distance > worst) [worst, at] = [distance, i];
  }
  if (worst < slack) return [a, b];
  return [
    ...straighten(line.slice(0, at + 1), slack).slice(0, -1),
    ...straighten(line.slice(at), slack),
  ];
}
/** The survey follows every bank within centimetres; nobody would notice. */
export function lighten(features: Feature[]) {
  for (const f of features) {
    if (!["land", "water", "surface"].includes(f.kind)) continue;
    const slack = f.kind === "land" ? (SLACK[f.tags.cover] ?? 0.15) : 0.1;
    f.polygons = f
      .polygons!.map((polygon) =>
        polygon
          .map((ring) => straighten(ring, slack))
          .filter((ring) => ring.length > 3),
      )
      .filter((polygon) => polygon.length);
  }
}
