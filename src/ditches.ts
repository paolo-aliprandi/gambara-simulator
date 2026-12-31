import type { Point } from "./geo";
import { inBase } from "./ghedi-airbase-plan";
import type { WorldData } from "./types";

/** Width of the water in a ditch between a field and the road. */
export const DITCH = 1.5;
/** Depth of the water in ditches, less than in canals. */
export const SHALLOW = 0.35;

/** Width of a watercourse known only by its line. */
export const waterWidth = (waterway: string) =>
  ({ river: 9, stream: 4.5, roadside: DITCH })[waterway] ?? 1.6;

/** Made by `npm run ditches`, so that all water joins up. */
export type Ditches = {
  /** Water between surveyed canals that nearly touch. */
  links: Point[][];
  /** Surveyed ditches, without those that repeat a canal. */
  streams: { id: string; tags: Record<string, string>; lines: Point[][] }[];
  /** Ditches between fields and roads, which are not surveyed. */
  roadside: Point[][];
  /** Pieces of road that the survey left without a surface. */
  gaps?: { surface: string; ring: Point[] }[];
};

/** The stretches of a line that stay out of the air base. */
function outsideBase(line: Point[]) {
  const runs: Point[][] = [[]];
  for (const p of line)
    if (inBase(p)) runs.push([]);
    else runs[runs.length - 1].push(p);
  return runs.filter((run) => run.length > 1);
}

/** Puts these in place of the ditches of the survey. */
export function addDitches(data: WorldData, ditches: Ditches) {
  data.features = data.features.filter((f) => f.kind !== "waterway");
  data.features.push(
    {
      id: "canal-links",
      kind: "water",
      tags: {},
      polygons: ditches.links.map((ring) => [ring]),
    },
    ...ditches.streams.map((f) => ({ ...f, kind: "waterway" as const })),
    {
      id: "roadside-ditches",
      kind: "waterway",
      tags: { waterway: "roadside" },
      // The verges of the air base are mown, without any.
      lines: ditches.roadside.flatMap(outsideBase),
    },
    ...(ditches.gaps ?? []).map(({ surface, ring }, i) => ({
      id: `road-gap-${i}`,
      kind: "surface" as const,
      tags: { surface },
      polygons: [[ring]],
    })),
  );
}
