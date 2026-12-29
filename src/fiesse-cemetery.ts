import { gable } from "./landmarks";
import { buryIn, niches } from "./cemetery";
import { nearestOnLine, pointInPolygon, type Point } from "./geo";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { onWall, Site } from "./site";
import type { At } from "./street";
import type { WorldData } from "./types";

const GATE = "fi-v1608";
const COURTS = ["fi-yards636", "fi-yards574"];
const CREAM = "#e6dfcf",
  STONE = "#c8c3b9",
  WHITE = "#eeeae0";

/** The survey closes the entrance with a small solid religious volume. */
export function retouchFiesseCemetery(data: WorldData) {
  for (const f of data.features) {
    const p = f.polygons?.[0]?.[0]?.[0];
    if (
      f.kind === "building" &&
      p &&
      p[0] > 2978 &&
      p[0] < 3062 &&
      p[1] > 2805 &&
      p[1] < 2888
    )
      f.tags.cemetery = "fiesse";
    if (f.id === GATE) f.tags.open = "yes";
  }
  if (data.features.some((f) => f.id === "fi-cemetery-access")) return;
  const fields = data.features
    .find((f) => f.id === "fi-yards636")!
    .polygons![0].slice(1);
  for (const [i, ring] of fields.entries())
    data.features.push({
      id: `fi-cemetery-graves-${i}`,
      kind: "surface",
      tags: { surface: "gravel" },
      polygons: [[ring]],
    });
  const road = data.features.find((f) => f.id === "fi-way/1165136644")!;
  const line = road.lines![0];
  const end: Point = [2988.3, 2842.9];
  const start = nearestOnLine([2986.25, 2842.54], line).point;
  const segment = line.findIndex(
    (a, i) =>
      i + 1 < line.length &&
      nearestOnLine(start, [a, line[i + 1]]).distance < 0.01,
  );
  const widths = road.widths?.[0];
  if (widths) widths.splice(segment, 0, widths[segment]);
  line.splice(segment + 1, 0, start);
  data.features.push({
    id: "fi-cemetery-access",
    kind: "road",
    tags: { highway: "footway", bridge: "yes" },
    lines: [[start, end]],
    widths: [[3.5]],
  });
}

/** Surveyed galleries and burial plots; grave details are illustrative. */
export function addFiesseCemetery(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  const courts = data.features
    .filter((f) => COURTS.includes(f.id))
    .flatMap((f) => f.polygons ?? []);
  for (const f of data.features) {
    if (f.tags.cemetery !== "fiesse" || f.id === GATE) continue;
    const site = new Site(data, at, f.id);
    for (const w of site.walls()) {
      w.slab([0, w.length, 0, 0.45], 0.06, STONE);
      if (
        Number(f.tags.height) < 5.5 &&
        courts.some((p) => pointInPolygon(w.point(w.length / 2, 0.6), p))
      )
        niches(w, Number(f.tags.height));
    }
  }
  // The regional survey encodes the burial fields as holes in the court.
  const fields = data.features
    .find((f) => f.id === "fi-yards636")!
    .polygons![0].slice(1);
  for (const ring of fields)
    buryIn([ring], "#c8c3b7", (p) => at(p), nav, -1.757);

  const gate = new Site(data, at, GATE);
  const w = gate.wall([2985, 2842.5]),
    L = w.length;
  for (const t of [0.2, L - 0.2]) {
    w.slab([t - 0.2, t + 0.2, 0, 3.25], 0.3, CREAM, "plaster", -0.5);
    nav.addObstacle(w.point(t, -0.1), 0.2);
  }
  w.slab([0, L, 3.2, 4.1], 0.3, CREAM, "plaster", -0.5);
  gable(w, w.layers, [-0.15, L + 0.15, 4.1, 0.9], 0.2, CREAM);
  signs.add(
    "CIMITERO DI FIESSE",
    w,
    L / 2,
    3.45,
    L - 0.2,
    gate.floor,
    CREAM,
    0.33,
    0.35,
  );

  const chapel = new Site(data, at, "fi-v614");
  const front = chapel.wall([3006.5, 2833]),
    c = front.length / 2;
  front.slab([c - 1.1, c + 1.1, 0, 3.4], 0.1, WHITE);
  front.slab([c - 0.8, c + 0.8, 0, 3.1], 0.14, "#454743");
  const m = onWall(front, c, 0.2);
  m.box(0, 4.9, 0, 0.12, 1.5, 0.1, "#454743");
  m.box(0, 5.85, 0, 0.75, 0.12, 0.1, "#454743");
}
