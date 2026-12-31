import { deckAt, DECKS } from "../src/earthworks";
import type { Point } from "../src/geo";
import { PAVED, type Navigation } from "../src/navigation";
import type { WorldData } from "../src/types";

/** Roads that are surfaced from side to side; tracks may well be grass. */
export const DRIVEN = new Set(
  ["trunk", "primary", "secondary", "tertiary"]
    .flatMap((k) => [k, `${k}_link`])
    .concat("unclassified", "residential", "living_street"),
);
const STEP = 0.5;
/** Shorter ones are seams of the survey, too narrow to be seen. */
const SHORT = 1.5;

export type Gap = {
  road: string;
  name?: string;
  /** Its middle line, with the width of the road there. */
  line: Point[];
  width: number;
  length: number;
  /** What covers the road before it, or after. */
  surface: string;
  /** Bare from side to side; otherwise with road on both, as an island. */
  whole: boolean;
};

export const gapId = ({ road, line }: Gap) =>
  `${road}@${line[0].map(Math.round)}`;

/** Where the survey measured a road but has no surface for it. */
export function roadGaps(data: WorldData, nav: Navigation): Gap[] {
  const gaps: Gap[] = [];
  // Water is crossed by the bridges, whose decks are drawn on their own.
  const bare = (p: Point) => {
    const ground = nav.groundAt(p);
    return ground !== "water" && !PAVED.has(ground) && deckAt(p) === null;
  };
  for (const f of data.features) {
    if (f.kind !== "road" || !DRIVEN.has(f.tags.highway)) continue;
    if (DECKS.some((d) => d.id === f.id)) continue;
    for (const [l, line] of (f.lines ?? []).entries()) {
      let gap: Gap | null = null,
        sides = 0,
        islands = 0,
        surface = "";
      const close = () => {
        if (gap && gap.length >= SHORT) {
          gap.whole = sides * STEP >= gap.length * 0.6;
          gap.surface ||= surface || "asphalt";
          // With one side bare, the line merely runs along the edge.
          if (gap.whole || islands * STEP >= gap.length * 0.6) gaps.push(gap);
        }
        gap = null;
      };
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const width = f.widths?.[l]?.[i - 1] ?? 0;
        const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (gap && (gap as Gap).width !== width) close();
        if (!width || size < 0.01) continue;
        const [dx, dz] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
        const at = (t: number, o = 0): Point => [
          a[0] + dx * t - dz * o,
          a[1] + dz * t + dx * o,
        ];
        const n = Math.ceil(size / STEP);
        for (let k = 0; k < n; k++) {
          const t = ((k + 0.5) * size) / n;
          if (!bare(at(t))) {
            const ground = nav.groundAt(at(t));
            if (gap) close();
            if (PAVED.has(ground))
              surface = ["gravel", "path", "yard"].includes(ground)
                ? "gravel"
                : "asphalt";
            continue;
          }
          const [from, to] = [at((k * size) / n), at(((k + 1) * size) / n)];
          if (!gap) {
            sides = islands = 0;
            gap = {
              road: f.id,
              name: f.tags.name,
              line: [from, to],
              width,
              length: 0,
              surface,
              whole: false,
            };
          } else if (k) gap.line[gap.line.length - 1] = to;
          else gap.line.push(to);
          gap.length += size / n;
          const left = bare(at(t, width * 0.3)),
            right = bare(at(t, -width * 0.3));
          if (left && right) sides++;
          if (!left && !right) islands++;
        }
      }
      close();
    }
  }
  return gaps;
}

/** The outline of the missing piece, a little under what surrounds it. */
export function patch({ line, width }: Gap): Point[] {
  const half = width / 2,
    last = line.length - 1;
  const left: Point[] = [],
    right: Point[] = [];
  for (const [i, p] of line.entries()) {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(last, i + 1)]];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [dx, dz] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
    const out = i === 0 ? -0.6 : i === last ? 0.6 : 0;
    const [x, z] = [p[0] + dx * out, p[1] + dz * out];
    left.push([x - dz * half, z + dx * half]);
    right.push([x + dz * half, z - dx * half]);
  }
  return [...left, ...right.reverse(), left[0]];
}
