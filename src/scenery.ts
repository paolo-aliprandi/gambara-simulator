import type { Point } from "./geo";
import { Site } from "./site";
import type { At } from "./street";
import type { WorldData } from "./types";

/** Surveyed shells; brickwork, openings and roof details are stylised. */
export function addRuralSites(data: WorldData, at: At) {
  for (const f of data.features) {
    const tower = f.tags.name === "Torre Mangeri";
    if (!tower && f.id !== "v3657") continue;
    const site = new Site(data, at, f.id);
    const total = parseFloat(f.tags.height);
    const top = tower ? total - 2 : total - 0.45;
    for (const w of site.walls()) {
      w.panel(
        tower ? "brick" : "plaster",
        [0, w.length, 0, top],
        0,
        tower ? "#b88b6d" : "#d4c6a9",
      );
      if (tower) {
        w.slab([0, w.length, top - 0.55, top - 0.25], 0.16, "#bd967b");
        w.slab([-0.18, w.length + 0.18, top - 0.15, top], 0.26, "#bb8b6a");
        for (const y of [2.4, 6.4, 10.4]) {
          w.slab(
            [w.length / 2 - 0.4, w.length / 2 + 0.4, y - 0.1, y + 1.1],
            0.03,
            "#d0b095",
          );
          w.panel(
            "detail",
            [w.length / 2 - 0.25, w.length / 2 + 0.25, y, y + 0.95],
            0.04,
            "#3d3833",
          );
        }
      }
    }
    const ring = site.ring.slice(0, -1);
    const centre = ring.reduce<Point>(
      (p, q) => [p[0] + q[0] / ring.length, p[1] + q[1] / ring.length],
      [0, 0],
    );
    const roof = site.layers().roof;
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
      roof.tri(
        [b[0], top, b[1]],
        [a[0], top, a[1]],
        [centre[0], total, centre[1]],
        tower ? "#a46e4d" : "#947258",
      );
    }
    const w = site.wall(tower ? [9290, 184] : [1793, 2577]);
    const t = w.length / 2;
    const h = tower ? 2 : 1.55;
    w.slab([t - 0.65, t + 0.65, 0, h], 0.05, tower ? "#77513a" : "#64705f");
    w.slab([t + 0.35, t + 0.4, 0.7, 0.9], 0.09, "#b8b8ac");
  }
}
