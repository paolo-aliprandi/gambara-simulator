import type { Point, Polygon } from "./geo";
import { pointInPolygon } from "./geo";
import { MeshBuilder } from "./mesh";
import { KERB, onPavement, soil } from "./terrain";

const EDGE = "#dad4c6",
  WIDTH = 0.16;

/** Pavements standing above the street: their paving, and the kerb around. */
export class Pavements {
  readonly top = new MeshBuilder(true);
  readonly kerbs = new MeshBuilder(true);
  /** `built` tells where a wall hides the kerb. */
  constructor(private built: (p: Point) => boolean) {
    this.top.drape = (p) => soil(p) + KERB;
  }
  add(polygon: Polygon, color: string) {
    this.top.cap(polygon, 0, color);
    for (const ring of polygon)
      for (let i = 1; i < ring.length; i++)
        this.edge(ring[i - 1], ring[i], polygon);
  }
  private edge(a: Point, b: Point, polygon: Polygon) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.02) return;
    let [nx, nz] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // The normal points off the pavement, to the right of a to b.
    if (
      pointInPolygon([middle[0] + nx * 0.03, middle[1] + nz * 0.03], polygon)
    ) {
      [a, b] = [b, a];
      [nx, nz] = [-nx, -nz];
    }
    const n = Math.ceil(length / 3);
    const at = (k: number): Point => [
      a[0] + ((b[0] - a[0]) * k) / n,
      a[1] + ((b[1] - a[1]) * k) / n,
    ];
    for (let k = 0; k < n; k++) {
      const [p, q] = [at(k), at(k + 1)];
      const out: Point = [
        (p[0] + q[0]) / 2 + nx * 0.12,
        (p[1] + q[1]) / 2 + nz * 0.12,
      ];
      if (this.built(out) || onPavement(out)) continue;
      const [g, h] = [soil(p), soil(q)];
      const inner = (s: Point, y: number): [number, number, number] => [
        s[0] - nx * WIDTH,
        y + KERB,
        s[1] - nz * WIDTH,
      ];
      this.kerbs.quad(
        [p[0], g - 0.15, p[1]],
        [q[0], h - 0.15, q[1]],
        [q[0], h + KERB, q[1]],
        [p[0], g + KERB, p[1]],
        EDGE,
      );
      this.kerbs.quad(
        [p[0], g + KERB, p[1]],
        [q[0], h + KERB, q[1]],
        inner(q, h),
        inner(p, g),
        EDGE,
      );
    }
  }
}
