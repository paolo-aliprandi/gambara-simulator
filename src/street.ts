import { Wall, type Layers } from "./buildings";
import { noise, type Point } from "./geo";
import { gardenWall } from "./landmarks";
import { oriented, type MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";

export type Paving = { asphalt: MeshBuilder; marks: MeshBuilder };
export type At = (p: Point, lift?: MeshBuilder["lift"]) => Layers;

/** The wall between two corners, seen from the side of `outside`. */
export function facing(
  a: Point,
  b: Point,
  outside: Point,
  layers: Layers,
): Wall {
  const [x, z] = [b[0] - a[0], b[1] - a[1]];
  const side = z * (outside[0] - a[0]) - x * (outside[1] - a[1]);
  return side > 0 ? new Wall(a, b, layers) : new Wall(b, a, layers);
}
export const outward = (w: Wall) => Math.atan2(w.dir[1], -w.dir[0]);

/** Green pharmacy cross, sticking out from the wall. */
export function pharmacyCross(w: Wall, t: number, y: number) {
  const m = new Prop(w.layers, w.point(t, 0.65), outward(w) + Math.PI / 2);
  m.box(0, y, 0, 0.32, 1, 0.14, "#1fae5a");
  m.box(0, y + 0.34, 0, 1, 0.32, 0.14, "#1fae5a");
}

/** Railing or fence on a low wall, or straight on the ground without one. */
export function fence(
  at: At,
  nav: Navigation,
  line: Point[],
  o: {
    height: number;
    post: string;
    /** One colour per panel, in turn. */
    bars: string[];
    pitch?: number;
    base?: { height: number; color: string; cap: string };
    /** Horizontal rails instead of upright bars. */
    level?: number;
    /** Netting: thin wires both ways. */
    net?: boolean;
  },
) {
  const foot = o.base ? o.base.height + 0.1 : 0;
  let panel = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const layers = at(a, elevation);
    if (o.base)
      gardenWall(
        layers,
        a,
        b,
        o.base.height,
        o.base.color,
        "plaster",
        o.base.cap,
      );
    const w = new Wall(a, b, layers);
    const n = Math.max(1, Math.round(w.length / (o.pitch ?? 2)));
    const step = w.length / n;
    for (let k = 0; k < n; k++) {
      const color = o.bars[panel++ % o.bars.length];
      const [p, q] = [w.point(k * step, 0), w.point((k + 1) * step, 0)];
      const bar = (y: number, tint: string, size = 0.05) => {
        const [g, h] = [elevation(p), elevation(q)];
        // Bars follow the slope between two posts.
        new Prop(at(p, 0), [0, 0], 0, "detail").bar(
          [p[0], g + y, p[1]],
          [q[0], h + y, q[1]],
          size,
          size,
          tint,
          4,
        );
      };
      if (o.level)
        for (let j = 1; j < o.level; j++)
          bar(foot + (o.height * j) / o.level, color, 0.025);
      else {
        const panelLayers = at(p, elevation);
        new Wall(p, q, panelLayers).rail(
          [p[0], foot + 0.08, p[1]],
          [q[0], foot + 0.08, q[1]],
          o.height - 0.12,
          step,
          color,
        );
        bar(foot + 0.1, color, 0.03);
        if (o.net)
          for (let y = 0.3; y < o.height - 0.1; y += 0.2)
            bar(foot + y, color, 0.012);
      }
      bar(foot + o.height, o.level ? o.post : color, 0.04);
    }
    const posts = i === line.length - 1 ? n : n - 1;
    for (let k = 0; k <= posts; k++) {
      const p = w.point(k * step, 0);
      new Prop(at(p), p, outward(w), "detail").box(
        0,
        foot - 0.05,
        0,
        0.09,
        o.height + 0.1,
        0.09,
        o.post,
      );
    }
    nav.addWall(a, b);
  }
}

/** Kerb round an island, with whatever it holds back. */
export function kerb(
  at: At,
  outline: Point[],
  o: { width: number; height: number; color: string; fill?: string },
) {
  const ring = oriented(outline);
  const layers = at(ring[0], elevation);
  if (o.fill) layers.plain.cap([ring], o.height, o.fill);
  const n = ring.length - 1;
  const inner = Array.from({ length: n }, (_, i): Point => {
    const [a, b, c] = [ring[(i + n - 1) % n], ring[i], ring[(i + 1) % n]];
    const unit = (p: Point, q: Point): Point => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    };
    const [d, e] = [unit(a, b), unit(b, c)];
    const s: Point = [-(d[1] + e[1]), d[0] + e[0]];
    const l = Math.hypot(...s) || 1;
    return [b[0] + (s[0] / l) * o.width, b[1] + (s[1] / l) * o.width];
  });
  const y = o.height + 0.015;
  for (let i = 0; i < n; i++) {
    const [a, b] = [ring[i], ring[i + 1]];
    const [c, d] = [inner[(i + 1) % n], inner[i]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01) continue;
    const w = new Wall(a, b, layers);
    w.panel("plain", [0, w.length, -0.1, y], 0, o.color);
    layers.plain.quad(
      [b[0], y, b[1]],
      [a[0], y, a[1]],
      [d[0], y, d[1]],
      [c[0], y, c[1]],
      o.color,
    );
  }
}

const LEAVES = ["#55793b", "#4d7036", "#5f8443", "#6d9149"];
/** Low shrub, with flowers if given their colours. */
export function shrub(at: At, p: Point, r: number, flowers?: string[]) {
  const seed = noise(p[0], p[1], 7);
  const m = new Prop(at(p), p, seed * 6, "detail");
  m.ball(0, r * 0.6, 0, r, LEAVES[Math.floor(seed * 4)]);
  if (!flowers) return;
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed * 3;
    m.box(
      Math.sin(a) * r * 0.62,
      r * (1.12 + (k % 2) * 0.12),
      Math.cos(a) * r * 0.62,
      0.13,
      0.12,
      0.13,
      flowers[k % flowers.length],
    );
  }
}

/** Trimmed hedge, no taller than `height`. */
export function trimmed(
  at: At,
  nav: Navigation,
  a: Point,
  b: Point,
  height: number,
) {
  const w = new Wall(a, b, at(a, elevation));
  const n = Math.max(1, Math.round(w.length / 1.5));
  for (let k = 0; k < n; k++) {
    const p = w.point(((k + 0.5) * w.length) / n, 0);
    new Prop(at(p), p, outward(w), "detail").box(
      0,
      -0.1,
      0,
      w.length / n + 0.05,
      height + noise(p[0], p[1]) * 0.08,
      0.7,
      LEAVES[k % 3],
      0.05,
    );
  }
  nav.addWall(a, b);
}

const POLE = "#9a9d9e";
/** Road sign on its pole, facing `heading`. */
export function sign(
  at: At,
  nav: Navigation,
  p: Point,
  heading: number,
  kind: "right" | "closed" | "parking" | "disabled",
) {
  if (!nav.isFree(p, 0.1)) return;
  const m = new Prop(at(p), p, heading, "detail");
  const y = kind === "right" ? 1.3 : 2.1;
  m.bar([0, 0, 0], [0, y + 0.4, 0], 0.04, 0.04, POLE, 6);
  if (kind === "parking" || kind === "disabled") {
    m.box(0, y - 0.4, 0.05, 0.62, 0.8, 0.04, "#f3f3ef");
    m.box(0, y - 0.36, 0.06, 0.55, 0.72, 0.04, "#1f5fae");
    const white = (x: number, h: number, w: number, t: number) =>
      m.box(x, y + h, 0.085, w, t, 0.02, "#ffffff");
    if (kind === "parking") {
      white(-0.1, -0.25, 0.09, 0.5);
      white(0.02, 0.16, 0.2, 0.09);
      white(0.02, -0.05, 0.2, 0.09);
      white(0.13, 0.02, 0.09, 0.17);
    } else {
      m.bar([-0.02, y + 0.2, 0.08], [-0.02, y + 0.2, 0.1], 0.06, 0.06, "#fff");
      white(-0.02, -0.08, 0.08, 0.2);
      white(0.05, -0.1, 0.2, 0.07);
      white(0.13, -0.26, 0.07, 0.2);
    }
  } else {
    const disc = (r: number, z: number, color: string) =>
      m.bar([0, y, z], [0, y, z + 0.03], r, r, color, 18);
    disc(0.42, 0.04, "#f3f3ef");
    disc(0.38, 0.05, kind === "right" ? "#1f5fae" : "#c4302b");
    if (kind === "closed") m.box(0, y - 0.07, 0.085, 0.54, 0.14, 0.02, "#fff");
    else {
      // Arrow down to the right of whoever reads it.
      const s = Math.SQRT1_2;
      const turn = ([u, v]: [number, number]): [number, number] => [
        (u + v) * s,
        y + (v - u) * s,
      ];
      const shape = (points: [number, number][]) =>
        m.slab(points.map(turn), 0.08, 0.1, "#ffffff");
      shape([
        [-0.27, -0.05],
        [0.06, -0.05],
        [0.06, 0.05],
        [-0.27, 0.05],
      ]);
      shape([
        [0.04, -0.16],
        [0.28, 0],
        [0.04, 0.16],
      ]);
    }
  }
  nav.addObstacle(p, 0.08);
}

/** Sash window in a raised frame, with an iron grille if on the ground. */
export function sash(
  w: Wall,
  [t, y, width, height]: [number, number, number, number],
  o: {
    frame: string;
    grille?: boolean;
    /** Lowered roller shutter, from none to all of it. */
    roller?: number;
    border?: number;
    glass?: string;
  },
) {
  const [a, b] = [t - width / 2, t + width / 2];
  const e = o.border ?? 0.16;
  w.slab([a - e, b + e, y - e, y + height + e], 0.07, o.frame);
  w.slab(
    [a - e - 0.06, b + e + 0.06, y - e - 0.08, y - e + 0.03],
    0.18,
    o.frame,
  );
  w.panel("detail", [a, b, y, y + height], 0.08, o.glass ?? "#4d6672");
  const split = y + height * (1 - (o.roller ?? 0));
  w.panel("detail", [t - 0.03, t + 0.03, y, split], 0.09, "#f3f1ea");
  if (o.roller) {
    w.panel("detail", [a, b, split, y + height], 0.1, "#eceae4");
    for (let k = split + 0.12; k < y + height; k += 0.16)
      w.panel("detail", [a, b, k, k + 0.03], 0.105, "#c9c7c0");
  } else
    w.panel(
      "detail",
      [a, b, y + height * 0.62, y + height * 0.62 + 0.05],
      0.09,
      "#f3f1ea",
    );
  if (!o.grille) return;
  for (let k = a + 0.1; k < b; k += 0.18)
    w.panel("detail", [k - 0.02, k + 0.02, y, y + height], 0.14, "#3f4343");
  for (const f of [0.1, 0.5, 0.9])
    w.panel(
      "detail",
      [a, b, y + height * f, y + height * f + 0.04],
      0.145,
      "#3f4343",
    );
}
