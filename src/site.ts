import { simplify, Wall } from "./buildings";
import type { Point } from "./geo";
import { oriented } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { outward, type At } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

/** A surveyed building, to be dressed by hand; y = 0 is its floor. */
export class Site {
  readonly ring: Point[];
  readonly floor: number;
  constructor(
    data: WorldData,
    private at: At,
    id: string,
  ) {
    const raw = data.features.find((f) => f.id === id)?.polygons?.[0]?.[0];
    if (!raw) throw new Error(`No building ${id}`);
    this.floor = raw.reduce((s, p) => s + elevation(p), 0) / raw.length;
    this.ring = simplify(oriented(raw));
  }
  /** Fetched anew each time: layers are shared and their lift changes. */
  layers() {
    return this.at(this.ring[0], this.floor);
  }
  walls(): Wall[] {
    const layers = this.layers();
    return this.ring
      .slice(1)
      .map((b, i) => new Wall(this.ring[i], b, layers))
      .filter((w) => w.length > 0.3);
  }
  /** The wall whose middle is closest to p. */
  wall(p: Point): Wall {
    const away = (w: Wall) => {
      const [x, z] = w.point(w.length / 2, 0);
      return Math.hypot(x - p[0], z - p[1]);
    };
    return this.walls().reduce((a, b) => (away(b) < away(a) ? b : a));
  }
}

export const onWall = (w: Wall, t: number, out = 0) =>
  new Prop(w.layers, w.point(t, out), outward(w));

export type Pane = {
  /** How far the wall behind already stands out. */
  out?: number;
  frame: string;
  glass?: string;
  /** Lowered part of the roller blind, and its colour. */
  roller?: [share: number, color: string];
  /** Open shutters at the sides. */
  leaves?: string;
  /** Width of the frame. */
  border?: number;
  bars?: boolean;
};
export function pane(
  w: Wall,
  [t, y, width, height]: [number, number, number, number],
  o: Pane,
) {
  const [a, b] = [t - width / 2, t + width / 2],
    e = o.border ?? 0.14,
    out = o.out ?? 0;
  w.slab([a - e, b + e, y - e, y + height + e], 0.07 + out, o.frame);
  w.panel("detail", [a, b, y, y + height], 0.09 + out, o.glass ?? "#4d6672");
  w.panel("detail", [t - 0.03, t + 0.03, y, y + height], 0.1 + out, "#e9e6dd");
  if (o.roller) {
    const [share, color] = o.roller;
    w.panel(
      "detail",
      [a, b, y + height * (1 - share), y + height],
      0.11 + out,
      color,
    );
  }
  if (o.leaves)
    for (const k of [a - width * 0.27, b + width * 0.27])
      w.slab(
        [k - width * 0.23, k + width * 0.23, y, y + height],
        0.11 + out,
        o.leaves,
      );
  if (o.bars)
    for (let k = a + 0.12; k < b; k += 0.24)
      w.panel(
        "detail",
        [k - 0.02, k + 0.02, y, y + height],
        0.15 + out,
        "#33302d",
      );
}

export type Dress = {
  /** Distance between windows; walls get as many as fit. */
  pitch: number;
  rows: { y: number; w: number; h: number; pane: Pane }[];
  bands?: [y0: number, y1: number, out: number, color: string][];
  /** Strips at the ends of each wall. */
  ends?: { width: number; color: string; top: number };
  /** Walls dressed otherwise, by a point near their middle. */
  except?: Point[];
};
/** Regular windows and bands on every free side. */
export function dress(site: Site, nav: Navigation, o: Dress) {
  const kept = o.except?.map((p) => site.wall(p).a) ?? [];
  for (const w of site.walls()) {
    for (const [y0, y1, out, color] of o.bands ?? [])
      w.slab([-out, w.length + out, y0, y1], out, color);
    if (o.ends && w.length > 3)
      for (const t of [0, w.length - o.ends.width])
        w.slab([t, t + o.ends.width, 0, o.ends.top], 0.05, o.ends.color);
    if (kept.some((a) => a[0] === w.a[0] && a[1] === w.a[1])) continue;
    const n = Math.floor((w.length - 0.4) / o.pitch);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * w.length) / n;
      const covered = Math.max(
        ...[-0.6, 0.6].map((k) => nav.heightAt(w.point(t + k, 0.5))),
      );
      for (const row of o.rows)
        if (covered < row.y + row.h)
          pane(w, [t, row.y, row.w, row.h], row.pane);
    }
  }
}

/** Stone parapet with its balusters. */
export function balusters(
  w: Wall,
  [t0, t1]: [number, number],
  y: number,
  out: number,
  color: string,
) {
  w.slab([t0, t1, y, y + 0.12], out + 0.1, color, "detail", out - 0.1);
  w.slab([t0, t1, y + 0.8, y + 0.94], out + 0.12, color, "detail", out - 0.12);
  const n = Math.max(1, Math.round((t1 - t0) / 0.36));
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n,
      half = i % n ? 0.06 : 0.12;
    w.slab(
      [t - half, t + half, y + 0.12, y + 0.8],
      out + half,
      color,
      "detail",
      out - half,
    );
  }
}

/** Half-round steps in front of a door, at t along the wall. */
export function roundSteps(
  w: Wall,
  t: number,
  n: number,
  r: number,
  color: string,
) {
  const m = onWall(w, t);
  for (let i = 0; i < n; i++) {
    const top = 0.16 * (n - i);
    m.bar([0, -0.6, 0], [0, top, 0], r + i * 0.32, r + i * 0.32, color, 20);
  }
}

/** Round pot with a bush. */
export function planter(at: At, nav: Navigation, p: Point, r = 0.55) {
  if (!nav.isFree(p, r)) return;
  const m = new Prop(at(p), p, p[0], "detail");
  m.bar([0, 0, 0], [0, 0.5, 0], r * 0.45, r, "#3b3a38", 12);
  m.ball(0, 0.95, 0, r * 0.95, "#5f8443");
  nav.addObstacle(p, r);
}

export function bench(at: At, nav: Navigation, p: Point, heading: number) {
  if (!nav.isFree(p, 0.6)) return;
  const m = new Prop(at(p), p, heading, "detail");
  for (const k of [-0.7, 0.7]) m.box(k, 0, 0, 0.08, 0.45, 0.45, "#33302d");
  m.box(0, 0.42, 0.05, 1.8, 0.07, 0.45, "#7a4a30");
  m.box(0, 0.6, -0.2, 1.8, 0.35, 0.06, "#7a4a30");
  nav.addObstacle(p, 0.55);
}

export const middle = (ring: Point[]): Point => {
  const n = ring.length;
  return ring.reduce<Point>(
    (s, p) => [s[0] + p[0] / n, s[1] + p[1] / n],
    [0, 0],
  );
};
