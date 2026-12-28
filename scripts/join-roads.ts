import { nearestOnLine, type MultiPolygon, type Point } from "../src/geo";
import type { Feature } from "../src/types";

/** Rejoins surveyed pieces of the same OSM road at an import boundary. */
export function joinRoads(
  features: Feature[],
  others: Feature[],
  boundary: MultiPolygon,
  prefix: string,
) {
  const reach = 8;
  const ends = new Map<string, Point[]>();
  for (const f of others)
    if (f.kind === "road") {
      const id = f.id.replace(/^[a-z]+-/, "");
      ends.set(id, [
        ...(ends.get(id) ?? []),
        ...(f.lines ?? []).flatMap((line) => [line[0], line.at(-1)!]),
      ]);
    }
  const moves = new Map<string, Point>();
  for (const f of features) {
    if (f.kind !== "road") continue;
    for (const line of f.lines ?? [])
      for (const p of [line[0], line.at(-1)!]) {
        if (
          !boundary
            .flat()
            .some((ring) => nearestOnLine(p, ring).distance < reach)
        )
          continue;
        const gap = (q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
        const near = (ends.get(f.id.slice(prefix.length)) ?? [])
          .filter((q) => gap(q) < reach)
          .sort((a, b) => gap(a) - gap(b))[0];
        if (near) moves.set(p.join(), near);
      }
  }
  let joined = 0;
  for (const f of features)
    if (f.kind === "road")
      f.lines = f.lines?.map((line) =>
        line.map((p) => {
          const q = moves.get(p.join());
          if (q) joined++;
          return q ?? p;
        }),
      );
  console.log(`Roads joined across the border: ${joined} ends`);
}
