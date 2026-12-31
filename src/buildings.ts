import * as THREE from "three";
import {
  nearestOnLine,
  noise,
  pointInPolygon,
  signedArea,
  type Point,
} from "./geo";
import { MeshBuilder, oriented, type V2, type V3 } from "./mesh";
import { buildingHeight, hash, type Navigation } from "./navigation";
import { cellUv, SHUTTERS, type Cell } from "./textures";
import type { Feature } from "./types";
import { schoolWall, solarPanels, type School } from "./schools";

export type Layer =
  "plain" | "plaster" | "brick" | "roof" | "opening" | "rail" | "detail";
export type Layers = Record<Layer, MeshBuilder>;
export type Style = {
  wall: string;
  brick?: boolean;
  roof?: string;
  /** Hand-modelled buildings bring their own doors and windows. */
  windows?: "none" | "church" | "public";
  /** Colour of the exposed frame of an industrial hall. */
  trim?: string;
  /** Side covered by a modelled façade, as an outward direction. */
  modelled?: Point;
  /** Paint of doors and shutters. */
  shutter?: number;
  /** Treated as another kind of building than surveyed. */
  as?: string;
  /** Drawn entirely by hand elsewhere. */
  skip?: boolean;
  /** Height of the vault of an open building with arches drawn elsewhere. */
  arcade?: number;
  /** Roof without a slope. */
  flat?: boolean;
  school?: School;
};
/** Stretch of façade already taken by a shop front. */
export type Taken = { p: Point; half: number };

const PLASTER = 4,
  BRICK = 1.7,
  TILE = 2.2;
const WOOD = "#6b4f3a",
  STONE = "#cbc3b2";
const OLD = [
  "#efe6cf",
  "#e9dcb9",
  "#e0c794",
  "#ead8a6",
  "#e6c8ab",
  "#deb3a0",
  "#d5ccba",
  "#e5dfd1",
  "#cbc297",
  "#edeae0",
];
const NEW = ["#efeadc", "#ecdfc0", "#e9d2a0", "#e5c3a0", "#dcd6c8", "#e8cfae"];
const BRICKS = ["#cf9c7c", "#c48d6e", "#d6ab8a", "#b98468"];

/** A straight stretch of façade; t runs along it, out points to the street. */
export class Wall {
  readonly length: number;
  readonly dir: Point;
  constructor(
    readonly a: Point,
    readonly b: Point,
    readonly layers: Layers,
  ) {
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.dir = [(b[0] - a[0]) / this.length, (b[1] - a[1]) / this.length];
  }
  point(t: number, out: number): Point {
    const [dx, dz] = this.dir;
    return [this.a[0] + dx * t + dz * out, this.a[1] + dz * t - dx * out];
  }
  at(t: number, out: number, y: number): V3 {
    const p = this.point(t, out);
    return [p[0], y, p[1]];
  }
  panel(
    layer: Layer,
    [t0, t1, y0, y1]: [number, number, number, number],
    out: number,
    color: string,
    uv?: [V2, V2, V2, V2],
  ) {
    const scale = layer === "plaster" ? PLASTER : layer === "brick" ? BRICK : 0;
    if (scale)
      uv = [
        [-t1 / scale, y0 / scale],
        [-t0 / scale, y0 / scale],
        [-t0 / scale, y1 / scale],
        [-t1 / scale, y1 / scale],
      ];
    this.layers[layer].quad(
      this.at(t1, out, y0),
      this.at(t0, out, y0),
      this.at(t0, out, y1),
      this.at(t1, out, y1),
      color,
      uv,
    );
  }
  opening(
    cell: Cell,
    t: number,
    y: number,
    w: number,
    h: number,
    shutter = 0,
    out = 0.04,
  ) {
    this.panel(
      "opening",
      [t - w / 2, t + w / 2, y, y + h],
      out,
      "#ffffff",
      cellUv(cell, shutter),
    );
  }
  /** Upright see-through panel, visible from both sides. */
  rail(a: V3, b: V3, height: number, length: number, color: string) {
    this.layers.rail.quad(
      a,
      b,
      [b[0], b[1] + height, b[2]],
      [a[0], a[1] + height, a[2]],
      color,
      [
        [0, 0],
        [length, 0],
        [length, 1],
        [0, 1],
      ],
    );
  }
  /** Block standing proud of the wall: sills, cornices, pilasters, slabs. */
  slab(
    [t0, t1, y0, y1]: [number, number, number, number],
    out: number,
    color: string,
    layer: Layer = "detail",
    from = 0,
  ) {
    const b = this.layers[layer];
    this.panel(layer, [t0, t1, y0, y1], out, color);
    const side = (t: number, flip: boolean) => {
      const near = this.at(t, from, y0),
        far = this.at(t, out, y0),
        farUp = this.at(t, out, y1),
        nearUp = this.at(t, from, y1);
      const uv: [V2, V2, V2, V2] | undefined =
        layer === "plaster" || layer === "brick"
          ? [
              [0, y0 / 4],
              [out / 4, y0 / 4],
              [out / 4, y1 / 4],
              [0, y1 / 4],
            ]
          : undefined;
      if (flip) b.quad(far, near, nearUp, farUp, color, uv);
      else b.quad(near, far, farUp, nearUp, color, uv);
    };
    side(t0, false);
    side(t1, true);
    const flat: [V2, V2, V2, V2] | undefined =
      layer === "plaster" || layer === "brick"
        ? [
            [0, 0],
            [1, 0],
            [1, 0.1],
            [0, 0.1],
          ]
        : undefined;
    b.quad(
      this.at(t1, out, y1),
      this.at(t0, out, y1),
      this.at(t0, from, y1),
      this.at(t1, from, y1),
      color,
      flat,
    );
    b.quad(
      this.at(t1, from, y0),
      this.at(t0, from, y0),
      this.at(t0, out, y0),
      this.at(t1, out, y0),
      color,
      flat,
    );
  }
}

/** Drops vertices that barely bend the outline. */
export function simplify(ring: Point[]): Point[] {
  const points = ring.slice(0, -1);
  for (let i = 0; i < points.length && points.length > 3;) {
    const n = points.length;
    const { distance } = nearestOnLine(points[i], [
      points[(i + n - 1) % n],
      points[(i + 1) % n],
    ]);
    if (distance < 0.07) points.splice(i, 1);
    else i++;
  }
  return [...points, points[0]];
}

const cross = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
const area = (ring: Point[]) => Math.abs(signedArea(ring));

/** Splits L- and U-shaped outlines so that each wing gets its own roof. */
export function wings(ring: Point[], depth = 5): Point[][] {
  const p = ring.slice(0, -1),
    n = p.length;
  let best: { length: number; parts: [Point[], Point[]] } | null = null;
  if (depth && n > 5)
    for (let i = 0; i < n; i++) {
      const before = p[(i + n - 1) % n],
        after = p[(i + 1) % n];
      const l1 = Math.hypot(p[i][0] - before[0], p[i][1] - before[1]),
        l2 = Math.hypot(after[0] - p[i][0], after[1] - p[i][1]);
      if (cross(before, p[i], after) / (l1 * l2) > -0.5) continue;
      for (const [dx, dz] of [
        [(p[i][0] - before[0]) / l1, (p[i][1] - before[1]) / l1],
        [(p[i][0] - after[0]) / l2, (p[i][1] - after[1]) / l2],
      ]) {
        let length = Infinity,
          edge = -1;
        for (let j = 0; j < n; j++) {
          if (j === i || (j + 1) % n === i) continue;
          const c = p[j],
            d = p[(j + 1) % n];
          const ex = d[0] - c[0],
            ez = d[1] - c[1];
          const det = dx * ez - dz * ex;
          if (Math.abs(det) < 1e-9) continue;
          const t = ((c[0] - p[i][0]) * ez - (c[1] - p[i][1]) * ex) / det;
          const u = ((c[0] - p[i][0]) * dz - (c[1] - p[i][1]) * dx) / det;
          if (t > 0.05 && t < length && u >= 0 && u <= 1) {
            length = t;
            edge = j;
          }
        }
        if (edge < 0 || (best && best.length <= length)) continue;
        const hit: Point = [p[i][0] + dx * length, p[i][1] + dz * length];
        const walk = (from: number, to: number) => {
          const list: Point[] = [];
          for (let k = from; ; k = (k + 1) % n) {
            list.push(p[k]);
            if (k === to) return list;
          }
        };
        const one = [...walk(i, edge), hit],
          two = [hit, ...walk((edge + 1) % n, i)];
        const parts: [Point[], Point[]] = [
          [...one, one[0]],
          [...two, two[0]],
        ];
        if (parts.some((r) => r.length < 5 || area(r) < 14)) continue;
        best = { length, parts };
      }
    }
  return best ? best.parts.flatMap((r) => wings(r, depth - 1)) : [ring];
}

function clip(points: Point[], side: (p: Point) => number): Point[] {
  const result: Point[] = [];
  points.forEach((b, i) => {
    const a = points[(i + points.length - 1) % points.length];
    const sa = side(a),
      sb = side(b);
    if (sa * sb < 0) {
      const k = sa / (sa - sb);
      result.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
    if (sb >= 0) result.push(b);
  });
  return result;
}

type Slope = {
  axis: Point;
  /** Position of the ridge across the axis, and the run down to the eaves. */
  middle: number;
  run: number;
  rise: number;
  height: number;
};
const across = (s: Slope, p: Point) => p[1] * s.axis[0] - p[0] * s.axis[1];
const roofY = (s: Slope, p: Point) =>
  s.height + s.rise * (1 - Math.abs(across(s, p) - s.middle) / s.run);

function surface(
  b: MeshBuilder,
  points: Point[],
  y: (p: Point) => number,
  color: string,
  up: boolean,
  uv?: (p: Point) => V2,
) {
  if (points.length < 3) return;
  const flat = points.map((p) => new THREE.Vector2(p[0], p[1]));
  for (const face of THREE.ShapeUtils.triangulateShape(flat, [])) {
    let [i, j, k] = face.map((n) => points[n]);
    if (cross(i, j, k) > 0 === up) [j, k] = [k, j];
    b.tri(
      [i[0], y(i), i[1]],
      [j[0], y(j), j[1]],
      [k[0], y(k), k[1]],
      color,
      uv && [uv(i), uv(j), uv(k)],
    );
  }
}

/** Heights are eaves heights, so the roof always rises above them. */
function pitchedRoof(
  piece: Point[],
  isOuter: (a: Point, b: Point) => boolean,
  height: number,
  base: number,
  slopeRatio: number,
  nav: Navigation,
  layers: Layers,
  colors: { wall: string; roof: string; tiled: boolean; brick: boolean },
) {
  const edges = piece.slice(1).map((b, i) => {
    const a = piece[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    const dir: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const beside = [0.2, 0.5, 0.8].map((k) =>
      nav.heightAt([
        a[0] + (b[0] - a[0]) * k + dir[1] * 0.35,
        a[1] + (b[1] - a[1]) * k - dir[0] * 0.35,
      ]),
    );
    return {
      a,
      b,
      length,
      dir,
      outer: isOuter(a, b),
      neighbour: Math.min(...beside),
      exposed: beside[1] < height - 0.7,
    };
  });
  const longest = edges.reduce((x, y) => (y.length > x.length ? y : x));
  const option = (axis: Point) => {
    const v = piece.map((p) => p[1] * axis[0] - p[0] * axis[1]);
    const span = Math.max(...v) - Math.min(...v);
    let score = 0;
    for (const e of edges) {
      const along = Math.abs(e.dir[0] * axis[0] + e.dir[1] * axis[1]);
      score += e.length * (e.exposed ? along : 1 - along);
    }
    return { axis, low: Math.min(...v), span, score };
  };
  const one = option(longest.dir),
    two = option([-longest.dir[1], longest.dir[0]]);
  // Row houses drain to the street; free-standing ones span the short way.
  let pick = one.score >= two.score ? one : two;
  const other = pick === one ? two : one;
  if (pick.span > other.span * 1.5 && pick.span > 11) pick = other;
  const slope: Slope = {
    axis: pick.axis,
    middle: pick.low + pick.span / 2,
    run: pick.span / 2,
    rise: 0,
    height,
  };
  if (pick.span < 6.5) {
    // Lean-to against a taller neighbour.
    const taller = edges.find(
      (e) =>
        e.neighbour > height + 0.8 &&
        e.length > 2 &&
        Math.abs(e.dir[0] * pick.axis[0] + e.dir[1] * pick.axis[1]) > 0.9,
    );
    if (taller) {
      const v = across(slope, taller.a);
      slope.middle = v > slope.middle ? pick.low + pick.span : pick.low;
      slope.run = pick.span;
    }
  }
  slope.rise = Math.min(4, slope.run * slopeRatio);

  const wallLayer = colors.brick ? "brick" : "plaster";
  const scale = colors.brick ? BRICK : PLASTER;
  for (const e of edges) {
    const va = across(slope, e.a) - slope.middle,
      vb = across(slope, e.b) - slope.middle;
    const stops = [e.a];
    if (va * vb < -1e-6) {
      const k = va / (va - vb);
      stops.push([
        e.a[0] + (e.b[0] - e.a[0]) * k,
        e.a[1] + (e.b[1] - e.a[1]) * k,
      ]);
    }
    stops.push(e.b);
    if (e.neighbour >= Math.max(...stops.map((p) => roofY(slope, p)))) continue;
    let t = 0;
    for (let i = 1; i < stops.length; i++) {
      const [p, q] = [stops[i - 1], stops[i]];
      const next = t + Math.hypot(q[0] - p[0], q[1] - p[1]);
      const y0 = e.outer ? base : height - 0.05;
      const yp = roofY(slope, p) - 0.03,
        yq = roofY(slope, q) - 0.03;
      layers[wallLayer].quad(
        [q[0], y0, q[1]],
        [p[0], y0, p[1]],
        [p[0], yp, p[1]],
        [q[0], yq, q[1]],
        colors.wall,
        [
          [-next / scale, y0 / scale],
          [-t / scale, y0 / scale],
          [-t / scale, yp / scale],
          [-next / scale, yq / scale],
        ],
      );
      t = next;
    }
  }

  // Eaves overhang open sides only, never the house next door.
  const overhang = edges.map((e) => {
    if (!e.outer || !e.exposed) return 0;
    const along = Math.abs(e.dir[0] * slope.axis[0] + e.dir[1] * slope.axis[1]);
    return along > 0.6 ? (colors.tiled ? 0.6 : 0.25) : 0.18;
  });
  const n = edges.length;
  const corners = edges.map((e, i): Point => {
    const f = edges[(i + n - 1) % n];
    const o1 = overhang[(i + n - 1) % n],
      o2 = overhang[i];
    const n1: Point = [f.dir[1], -f.dir[0]],
      n2: Point = [e.dir[1], -e.dir[0]];
    const det = n1[0] * n2[1] - n1[1] * n2[0];
    if (Math.abs(det) < 0.35) {
      const o = Math.min(o1, o2);
      return [
        e.a[0] + ((n1[0] + n2[0]) / 2) * o,
        e.a[1] + ((n1[1] + n2[1]) / 2) * o,
      ];
    }
    return [
      e.a[0] + (o1 * n2[1] - o2 * n1[1]) / det,
      e.a[1] + (o2 * n1[0] - o1 * n2[0]) / det,
    ];
  });
  const y = (p: Point) => roofY(slope, p);
  for (const sign of [1, -1]) {
    const half = clip(
      corners,
      (p) => sign * (across(slope, p) - slope.middle) + 1e-6,
    );
    surface(
      layers[colors.tiled ? "roof" : "plain"],
      half,
      y,
      colors.roof,
      true,
      colors.tiled
        ? (p) => [
            (p[0] * slope.axis[0] + p[1] * slope.axis[1]) / TILE,
            -Math.abs(across(slope, p) - slope.middle) / TILE,
          ]
        : undefined,
    );
    surface(layers.plain, half, (p) => y(p) - 0.14, WOOD, false);
  }
  corners.forEach((a, i) => {
    if (!overhang[i]) return;
    const b = corners[(i + 1) % n];
    const va = across(slope, a) - slope.middle,
      vb = across(slope, b) - slope.middle;
    const stops = [a];
    if (va * vb < -1e-6) {
      const k = va / (va - vb);
      stops.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
    stops.push(b);
    const color = overhang[i] > 0.2 ? "#5b4a3f" : colors.roof;
    for (let j = 1; j < stops.length; j++) {
      const [p, q] = [stops[j - 1], stops[j]];
      layers.plain.quad(
        [q[0], y(q) - 0.15, q[1]],
        [p[0], y(p) - 0.15, p[1]],
        [p[0], y(p) + 0.03, p[1]],
        [q[0], y(q) + 0.03, q[1]],
        color,
      );
    }
  });
  return slope;
}

/** Flat walls and a hipped cap, for towers and tiny volumes. */
export function hippedRoof(
  ring: Point[],
  height: number,
  base: number,
  rise: number,
  layers: Layers,
  colors: { wall: string; roof: string; brick: boolean },
) {
  const points = ring.slice(0, -1);
  const c = points.reduce((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]);
  const centre: Point = [c[0] / points.length, c[1] / points.length];
  for (let i = 1; i < ring.length; i++) {
    const wall = new Wall(ring[i - 1], ring[i], layers);
    if (wall.length < 0.01) continue;
    wall.panel(
      colors.brick ? "brick" : "plaster",
      [0, wall.length, base, height],
      0,
      colors.wall,
    );
    const grow = (p: Point): V3 => [
      centre[0] + (p[0] - centre[0]) * 1.12,
      height - 0.05,
      centre[1] + (p[1] - centre[1]) * 1.12,
    ];
    const a = grow(ring[i - 1]),
      b = grow(ring[i]);
    layers.roof.tri(b, a, [centre[0], height + rise, centre[1]], colors.roof, [
      [wall.length / TILE, 0],
      [0, 0],
      [wall.length / 2 / TILE, 1],
    ]);
    layers.plain.tri(a, b, [centre[0], height - 0.06, centre[1]], WOOD);
  }
}

const TERRACOTTA = new THREE.Color("#b56a49");
/** Aerial colours are hazy: bring reddish roofs back towards terracotta. */
function roofColor(tag: string | undefined, tiled: boolean, seed: number) {
  const color = new THREE.Color(tag ?? "#a87560");
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  if (!tiled) return color;
  const tone = 0.85 + noise(seed % 983, 4) * 0.35;
  return color.lerp(TERRACOTTA.clone().multiplyScalar(tone), 0.62);
}

export function addBuilding(
  f: Feature,
  layers: Layers,
  nav: Navigation,
  landmark?: Style,
  /** How far the ground falls below the floor at the lowest corner. */
  drop = 0,
  taken: Taken[] = [],
) {
  if (landmark?.skip) return;
  const kind = landmark?.as ?? f.tags.building;
  const seed = hash(f.tags.group ?? f.id),
    own = hash(f.id);
  const random = (n: number) => noise(seed % 997, n, 11);
  const height = buildingHeight(f);
  const canopy = f.tags.open === "yes";
  const base = canopy ? Math.max(height - 0.3, 0) : 0;
  const passage = canopy && height > 4;
  const from = passage ? (landmark?.arcade ?? 3.1) : base;
  const industrial = kind === "industrial";
  const church = kind === "church" || kind === "tower";
  for (const polygon of f.polygons ?? []) {
    const outer = simplify(oriented(polygon[0]));
    const size = area(outer);
    if (size < 1.5) continue;
    const centre = outer[0];
    const old =
      Math.hypot(centre[0] - 300, centre[1] - 60) < 520 ||
      Math.hypot(centre[0] - 2760, centre[1] + 1850) < 220 ||
      Math.hypot(centre[0] - 9360, centre[1] - 3800) < 330;
    const brick =
      landmark?.brick ??
      (!industrial &&
        !church &&
        kind !== "barracks" &&
        random(1) <
          (kind === "farm"
            ? 0.5
            : kind === "annex"
              ? 0.25
              : old
                ? 0.06
                : 0.14));
    const palette = old ? OLD : NEW;
    const wall =
      landmark?.wall ??
      (kind === "barracks"
        ? ["#e5dcc2", "#d8d3c3", "#dfd3b4"][seed % 3]
        : industrial
          ? ["#c9c7bd", "#bfc3c1", "#d3cdbc"][seed % 3]
          : church
            ? "#eee1c0"
            : brick
              ? BRICKS[seed % BRICKS.length]
              : palette[seed % palette.length]);
    const tiled =
      kind !== "barracks" &&
      !(industrial && size > 220) &&
      !(kind === "farm" && size > 700);
    const roof =
      landmark?.roof ??
      `#${roofColor(f.tags.roof, tiled, seed).getHexString()}`;
    const shutter =
      landmark?.shutter ?? [0, 1, 1, 0, 3, 4, 2, 1][seed % 8] % SHUTTERS;
    const colors = { wall, roof, tiled, brick };

    if (size < 34 && height > 12 && !landmark?.flat)
      hippedRoof(
        outer,
        height,
        from,
        kind === "tower" ? 2.2 : 3,
        layers,
        colors,
      );
    else if (polygon.length > 1 || landmark?.flat) {
      const holes = polygon.slice(1).map((r) => [...oriented(r)].reverse());
      for (const ring of [outer, ...holes])
        for (let i = 1; i < ring.length; i++) {
          const w = new Wall(ring[i - 1], ring[i], layers);
          if (w.length > 0.01)
            w.panel(
              brick ? "brick" : "plaster",
              [0, w.length, from, height],
              0,
              wall,
            );
        }
      layers.plain.cap([outer, ...holes], height, roof);
      if (landmark?.school?.solar) solarPanels(polygon, height, layers);
    } else {
      const outline = [...outer];
      const isOuter = (a: Point, b: Point) =>
        nearestOnLine([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], outline)
          .distance < 0.05;
      for (const piece of wings(outer))
        pitchedRoof(
          piece,
          isOuter,
          height,
          from,
          tiled ? (church ? 0.42 : 0.34) : 0.1,
          nav,
          layers,
          colors,
        );
    }
    if (canopy) {
      if (passage) {
        surface(
          layers.plain,
          outer.slice(0, -1),
          () => from,
          landmark?.arcade ? "#efe7d6" : WOOD,
          false,
        );
      }
      for (let i = 1; i < outer.length && !landmark?.arcade; i++) {
        const w = new Wall(outer[i - 1], outer[i], layers);
        const n = Math.max(1, Math.round(w.length / 4));
        for (let j = 0; j < n; j++) {
          const p = w.point((j * w.length) / n, -0.25);
          if (!nav.heightAt(p) && nav.roadClearance(p) > 0.2)
            layers.detail.box(0.38, from + 0.05, 0.38, p[0], 0, p[1], wall);
        }
      }
      if (!passage) continue;
    }

    if (drop > 0.03 && !canopy)
      for (let i = 1; i < outer.length; i++) {
        const w = new Wall(outer[i - 1], outer[i], layers);
        if (w.length > 0.05)
          w.panel("detail", [0, w.length, -drop, 0], 0, STONE);
      }
    const walls = outer
      .slice(1)
      .map((b, i) => new Wall(outer[i], b, layers))
      .filter((w) => w.length > 1.3);
    if (!walls.length) continue;
    const street = walls.map((w) =>
      nav.heightAt(w.point(w.length / 2, 0.5))
        ? Infinity
        : nav.roadClearance(w.point(w.length / 2, 0.5)) -
          Math.min(3, w.length / 6),
    );
    const front = street.indexOf(Math.min(...street));
    walls.forEach((w, index) => {
      const beside = (t: number) => nav.heightAt(w.point(t, 0.4));
      const covered = beside(w.length / 2);
      if (covered < 0.5 && from === 0 && !church)
        w.panel(
          "detail",
          [0, w.length, 0, industrial ? 0.4 : 0.35 + random(20) * 0.5],
          0.02,
          industrial ? "#a5a297" : brick ? "#a39a89" : STONE,
        );
      if (landmark?.windows === "none") return;
      if (landmark?.school) {
        schoolWall(w, height, beside, landmark.school);
        return;
      }
      const [ox, oz] = landmark?.modelled ?? [0, 0];
      if (w.dir[1] * ox - w.dir[0] * oz > 0.7) return;
      const isFront = index === front && street[front] < 25;
      if (church || landmark?.windows === "church") {
        classical(w, height, covered, isFront && kind !== "tower", size);
        return;
      }
      if (industrial) {
        factory(w, height, beside, isFront, landmark?.trim);
        return;
      }
      if (kind === "barracks") {
        barracks(w, height, beside, isFront);
        return;
      }
      facade(w, {
        height,
        from,
        beside,
        isFront,
        shutter,
        taken,
        seed: own,
        kind,
        old,
        public: landmark?.windows === "public",
        busy: isFront && old && street[front] < 5,
      });
      if (isFront && covered < 1)
        for (const t of [0.12, w.length - 0.12])
          if (w.length > 4 && noise(own % 991, t) < 0.75)
            w.slab([t - 0.04, t + 0.04, 0.1, height - 0.1], 0.09, "#75655a");
    });

    if (
      !church &&
      !industrial &&
      !landmark?.flat &&
      kind !== "annex" &&
      kind !== "barracks" &&
      size > 45
    ) {
      const count = size > 160 ? 2 : 1;
      for (let i = 0, tries = 0; i < count && tries < 8; tries++) {
        const xs = outer.map((p) => p[0]),
          zs = outer.map((p) => p[1]);
        const p: Point = [
          Math.min(...xs) +
            (Math.max(...xs) - Math.min(...xs)) *
              (0.2 + 0.6 * noise(own % 977, tries)),
          Math.min(...zs) +
            (Math.max(...zs) - Math.min(...zs)) *
              (0.2 + 0.6 * noise(tries, own % 977)),
        ];
        if (!pointInPolygon(p, polygon)) continue;
        i++;
        const top = height + 2.4 + noise(own % 983, i) * 0.6;
        layers.plain.box(
          0.55,
          top - height,
          0.7,
          p[0],
          height,
          p[1],
          brick ? wall : "#b98a6d",
        );
        layers.plain.box(0.75, 0.14, 0.9, p[0], top, p[1], "#a35f43");
        if (i === 1 && random(31) < 0.6) {
          const [x, z] = [p[0] + 0.9, p[1] + 0.4];
          layers.detail.box(0.05, 3.4, 0.05, x, height, z, "#7c7f80");
          layers.detail.box(1.3, 0.04, 0.04, x, height + 3.2, z, "#7c7f80");
          for (const o of [-0.5, -0.2, 0.1, 0.4])
            layers.detail.box(
              0.04,
              0.04,
              0.7,
              x + o,
              height + 3.2,
              z,
              "#7c7f80",
            );
        }
      }
    }
  }
}

type Facade = {
  height: number;
  from: number;
  beside: (t: number) => number;
  isFront: boolean;
  shutter: number;
  taken: Taken[];
  seed: number;
  kind: string;
  old: boolean;
  public: boolean;
  busy: boolean;
};
function facade(w: Wall, o: Facade) {
  const r = (n: number) => noise(o.seed % 991, n, Math.round(w.a[0] * 7) % 89);
  const annex = o.kind === "annex" || o.kind === "farm";
  const storeys = Math.max(1, Math.round((o.height - 0.3) / 3.15));
  const floor = Math.min(3.5, o.height / storeys);
  const count = Math.max(
    1,
    Math.floor((w.length - 0.3) / (annex ? 3.6 : 2.75)),
  );
  const entrance = Math.floor(count / 2);
  const wide = o.isFront && count > 1 ? Math.floor(r(1) * count) : -1;
  const wideCell: Cell =
    o.busy && r(2) < 0.22
      ? "shop"
      : r(2) < (o.old ? 0.72 : 0.3)
        ? "gate"
        : "garage";
  for (let j = 0; j < count; j++) {
    const t = ((j + 0.5) * w.length) / count;
    const open = o.beside(t);
    for (let s = 0; s < storeys; s++) {
      const y = s * floor;
      if (y < o.from - 0.2 || y + 0.9 < open || y + 2.2 > o.height) continue;
      if (s === 0) {
        const [x, z] = w.point(t, 0);
        if (
          o.taken.some(
            ({ p, half }) => Math.hypot(p[0] - x, p[1] - z) < half + 0.9,
          )
        )
          continue;
        if (o.kind === "farm") {
          if (o.isFront || r(j + 9) < 0.5)
            w.opening(
              "barn",
              t,
              0,
              Math.min(3, w.length * 0.8),
              Math.min(3.4, o.height - 0.4),
            );
          continue;
        }
        if (annex) {
          if (!o.isFront && r(j + 5) < 0.6) continue;
          const low = Math.min(2.2, o.height - 0.3);
          if (o.isFront && w.length > 2.9 && j === entrance)
            w.opening("garage", t, 0, 2.5, low, o.shutter);
          else if (j === 0)
            w.opening("door", t, 0, 0.95, Math.min(2.1, low), o.shutter);
          else w.opening("grille", t, 1.2, 0.8, 0.8);
          continue;
        }
        if (o.public) {
          w.opening(
            j === entrance && o.isFront ? "portal" : "arched",
            t,
            j === entrance && o.isFront ? 0 : 0.9,
            1.5,
            j === entrance && o.isFront ? 3 : 2,
          );
          continue;
        }
        if (j === wide) {
          const width = Math.min(
            wideCell === "shop" ? 2.6 : 2.5,
            (w.length / count) * 0.95,
          );
          w.opening(
            wideCell,
            t,
            0,
            width,
            Math.min(wideCell === "gate" ? 3 : 2.4, floor - 0.2),
            o.shutter,
          );
          continue;
        }
        if (
          o.isFront &&
          j === (entrance === wide ? (entrance + 1) % count : entrance)
        ) {
          w.opening("door", t, 0, 1.1, 2.35, o.shutter);
          w.slab([t - 0.7, t + 0.7, 0, 0.14], 0.32, "#b9b1a0");
          continue;
        }
      }
      if (r(j * 7 + s) < (o.isFront ? 0.06 : 0.28)) continue;
      if (o.public) {
        w.opening("arched", t, y + 0.95, 1.2, 1.9);
        continue;
      }
      const pick = r(j * 13 + s * 5 + 40);
      const sill = y + 0.95;
      const tall = Math.min(1.55, o.height - sill - 0.25);
      if (s > 0 && o.isFront && !o.old && pick < 0.24 && floor > 2.7) {
        w.opening("balcony", t, y + 0.12, 2, 2.2, o.shutter);
        w.slab([t - 1.3, t + 1.3, y - 0.06, y + 0.1], 1, "#cfc8b8");
        balustrade(w, t, y + 0.1);
      } else if (s === 0 && o.isFront && o.old && pick < 0.6)
        w.opening("grille", t, sill, 1.1, tall);
      else if (!o.old && pick < 0.6)
        w.opening("roller", t, sill, 1.25, tall, o.shutter);
      else if (pick < 0.68) w.opening("open", t, sill, 2, tall, o.shutter);
      else w.opening("closed", t, sill, 1.15, tall, o.shutter);
    }
    const left = o.height - storeys * floor;
    if (o.isFront && o.old && !annex && left > 0.75 && open < 1)
      w.opening("attic", t, o.height - 0.75, 0.7, 0.5);
  }
}
function balustrade(w: Wall, t: number, y: number) {
  const rail = (a: V3, b: V3, length: number) => {
    w.rail(a, b, 1, length, "#4a4a48");
  };
  rail(w.at(t - 1.28, 0.97, y), w.at(t + 1.28, 0.97, y), 2.6);
  rail(w.at(t - 1.28, 0, y), w.at(t - 1.28, 0.97, y), 1);
  rail(w.at(t + 1.28, 0, y), w.at(t + 1.28, 0.97, y), 1);
}
/** Even rows of windows, as the army builds them. */
function barracks(
  w: Wall,
  height: number,
  beside: (t: number) => number,
  front: boolean,
) {
  const storeys = Math.max(1, Math.floor(height / 3.1));
  const count = Math.max(1, Math.floor(w.length / 3.1));
  const band = (y: number) =>
    w.panel("detail", [0, w.length, y, y + 0.14], 0.03, "#b9ae95");
  for (let s = 1; s < storeys; s++) band(s * 3.1);
  if (w.length < 2) return;
  for (let j = 0; j < count; j++) {
    const t = ((j + 0.5) * w.length) / count,
      covered = beside(t);
    for (let s = 0; s < storeys; s++) {
      const sill = s * 3.1 + 1;
      if (covered > sill || sill + 1.4 > height) continue;
      if (front && s === 0 && j === count >> 1)
        w.opening("door", t, 0, 1.5, Math.min(2.4, height - 0.2), 4);
      else w.opening("roller", t, sill, 1.35, 1.35, 4);
    }
  }
}
function factory(
  w: Wall,
  height: number,
  beside: (t: number) => number,
  front: boolean,
  trim?: string,
) {
  if (trim) w.slab([0, w.length, height - 0.8, height], 0.12, trim);
  const count = Math.max(1, Math.floor(w.length / 6));
  for (let j = 0; j < count; j++) {
    const t = ((j + 0.5) * w.length) / count;
    if (beside(t) > 0.5) continue;
    if (w.length > 5)
      w.panel(
        "detail",
        [
          t - w.length / count / 2 - (trim ? 0.15 : 0.05),
          t - w.length / count / 2 + (trim ? 0.15 : 0.05),
          0,
          height,
        ],
        0.02,
        trim ?? "#a9a79c",
      );
    if (front && j % 3 === 1 % count && w.length > 4)
      w.opening(
        "sectional",
        t,
        0,
        Math.min(4, w.length * 0.7),
        Math.min(4.2, height - 0.5),
      );
    else if (height > 3.6 && w.length > 4)
      w.opening("strip", t, height - 1.9, Math.min(4.2, w.length * 0.7), 1.1);
  }
}
/** Pilasters, cornice and arched windows shared by the churches. */
function classical(
  w: Wall,
  height: number,
  covered: number,
  front: boolean,
  size: number,
) {
  if (w.length < 2 || covered > height - 2.5) return;
  const trim = "#f1ead8";
  w.slab([0, w.length, height - 0.55, height - 0.1], 0.3, trim, "plain");
  if (covered < 1) w.slab([0, w.length, 0, 0.7], 0.12, "#c9c0ad", "plain");
  if (size < 34) {
    // Bell towers: openings only at the top.
    if (height > 12)
      w.opening(
        "belfry",
        w.length / 2,
        height - 3.6,
        Math.min(1.5, w.length * 0.5),
        2.6,
      );
    return;
  }
  const count = Math.max(1, Math.round(w.length / 5));
  const low = Math.max(covered, 0.5);
  if (w.length > 4)
    for (let j = 0; j <= count; j++) {
      const t = Math.min(w.length - 0.4, Math.max(0.4, (j * w.length) / count));
      w.slab([t - 0.35, t + 0.35, low, height - 0.5], 0.16, trim, "plain");
    }
  for (let j = 0; j < count; j++) {
    const t = ((j + 0.5) * w.length) / count;
    if (front && j === count >> 1 && covered < 1 && w.length > 4)
      w.opening("woodDoor", t, 0, 1.8, 3.2);
    if (w.length > 3 && height - low > 4)
      w.opening("churchWindow", t, Math.max(low + 0.8, height - 4.4), 1.3, 2.4);
  }
}
