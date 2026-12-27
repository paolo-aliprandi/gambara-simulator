import type { Point } from "./geo";
import type { WorldData } from "./types";

/** Width of the water in a ditch between a field and the road. */
export const DITCH = 1.1;

/** Width of a watercourse known only by its line. */
export const waterWidth = (waterway: string) =>
  ({ river: 9, stream: 4.5, roadside: DITCH })[waterway] ?? 1.6;

/** Adds the ditches drawn along the fields by `npm run ditches`. */
export function addDitches(data: WorldData, lines: Point[][]) {
  data.features.push({
    id: "roadside-ditches",
    kind: "waterway",
    tags: { waterway: "roadside" },
    lines,
  });
}
