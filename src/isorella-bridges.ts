import { guardrail } from "./bridges";
import type { Point } from "./geo";
import { SPANS } from "./isorella";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { facing, fence, outward, type At } from "./street";
import { elevation } from "./terrain";

const ZINC = "#8b9498",
  TIMBER = "#7a5638",
  /** Below the water, which lies 0.8 m under the road. */
  DEEP = 1.1,
  KERB = 0.32;

/** Thick sides with a kerb, piers in the banks and railings on top. */
export function addIsorellaBridges(at: At, nav: Navigation) {
  for (const { rail, sides } of SPANS) {
    const corners = sides.flat();
    const centre: Point = [
      corners.reduce((s, p) => s + p[0] / 4, 0),
      corners.reduce((s, p) => s + p[1] / 4, 0),
    ];
    const timber = rail === "wood";
    const beam = timber ? TIMBER : "#aba79c",
      edge = timber ? "#8d6847" : "#cbc7bb";
    for (const [a, b] of sides) {
      const w = facing(
        a,
        b,
        [a[0] + b[0] - centre[0], a[1] + b[1] - centre[1]],
        at(a, elevation),
      );
      const L = w.length;
      w.slab([0, L, -DEEP, KERB], 0.32, beam, "plain", -0.1);
      w.panel("plain", [0, L, -0.25, 0.05], 0.36, edge);
      for (const t of [0, L])
        w.slab([t - 0.45, t + 0.45, -DEEP - 0.3, 0], 0.55, beam, "plain", -0.1);
      if (rail === "guardrail") guardrail(at, nav, a, b);
      else
        fence(at, nav, [a, b], {
          height: 0.85,
          post: timber ? TIMBER : ZINC,
          bars: [timber ? TIMBER : ZINC],
          pitch: 1.5,
          base: { height: KERB - 0.1, color: edge, cap: edge },
          level: timber ? 4 : undefined,
        });
      const high = rail === "guardrail" ? 0.75 : 1.25;
      for (const t of [0, L]) {
        const p = w.point(t, 0.1);
        const m = new Prop(at(p), p, outward(w));
        m.box(0, -0.3, 0, 0.42, high + 0.3, 0.42, beam);
        m.box(0, high, 0, 0.54, 0.12, 0.54, edge, 0.04);
      }
    }
  }
}
