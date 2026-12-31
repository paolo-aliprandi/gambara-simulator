import { inBase } from "./ghedi-airbase-plan";
import {
  inBoundary,
  polygonTest,
  nearestOnLine,
  pointInPolygon,
  type Point,
  type Polygon,
} from "./geo";
import { waterWidth } from "./ditches";
import { UNDER } from "./earthworks";
import { roadWidth } from "./roads";
import type { Feature, WorldData } from "./types";

const CELL = 64;
/** Largest collision radius; index cells are padded by this much. */
const MAX_RADIUS = 2;
type Box = [number, number, number, number];
type Area = { polygon: Polygon; box: Box };
type Water = Area & { within?: (p: Point) => boolean };
type Building = Area & { height: number };
type Segment = { line: Point[]; half: number };
/** On a bridge from this height up, or under one up to that height. */
export type Level = { from?: number; to?: number };
/** Whether something is out of the way of whoever is at height y. */
const elsewhere = ({ from, to }: Level, y?: number) =>
  y !== undefined &&
  ((from !== undefined && y < from - UNDER) ||
    (to !== undefined && y > to - UNDER));
const boxOf = (ring: Point[]): Box => {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of ring) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], z);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], z);
  }
  return box;
};
const near = ([x, z]: Point, box: Box, pad = 0) =>
  x >= box[0] - pad &&
  x <= box[2] + pad &&
  z >= box[1] - pad &&
  z <= box[3] + pad;
/** Half thickness of garden walls and fences. */
const WALL = 0.13;

export const PAVED = new Set([
  "asphalt",
  "junction",
  "parking",
  "crossing",
  "square",
  "pavement",
  "gravel",
  "path",
  "island",
  "yard",
]);

export function hash(text: string): number {
  let value = 0;
  for (const c of text) value = (Math.imul(value, 31) + c.charCodeAt(0)) | 0;
  return Math.abs(value);
}

export function buildingHeight(f: Feature): number {
  const explicit = parseFloat(f.tags.height ?? "");
  if (explicit > 0) return Math.min(60, explicit);
  return 6;
}

export class Navigation {
  private buildings = new Map<string, Building[]>();
  private segments = new Map<string, Segment[]>();
  private walls = new Map<string, ({ line: Point[] } & Level)[]>();
  private grounds = new Map<string, (Area & { kind: string })[]>();
  private roadBoxes: Box[] = [];
  private waters = new Map<string, Water[]>();
  private ditches = new Map<string, Segment[]>();
  private obstacles = new Map<
    string,
    ({ point: Point; radius: number } & Level)[]
  >();
  private stands = new Map<string, (Area & { there: () => boolean })[]>();
  private density = new Map<string, number>();
  readonly roads: Point[][] = [];
  private readonly borders: ((p: Point) => boolean)[];
  constructor(readonly data: WorldData) {
    this.borders = data.boundary.map((polygon) => polygonTest(polygon));
    for (const f of data.features) {
      if (f.kind === "road")
        for (const [l, line] of (f.lines ?? []).entries()) {
          this.roads.push(line);
          this.roadBoxes.push(boxOf(line));
          for (let i = 1; i < line.length; i++) {
            const segment = [line[i - 1], line[i]];
            this.index(this.segments, segment, 12, {
              line: segment,
              half: (f.widths?.[l]?.[i - 1] || roadWidth(f.tags.highway)) / 2,
            });
          }
        }
      if (f.kind === "waterway") {
        const half = waterWidth(f.tags.waterway) / 2;
        for (const line of f.lines ?? [])
          for (let i = 1; i < line.length; i++)
            this.index(this.ditches, [line[i - 1], line[i]], half, {
              line: [line[i - 1], line[i]],
              half,
            });
      }
      if (f.kind === "wall")
        for (const line of f.lines ?? [])
          for (let i = 1; i < line.length; i++)
            this.addWall(line[i - 1], line[i]);
      if (f.kind === "surface" || f.kind === "land" || f.kind === "water")
        for (const polygon of f.polygons ?? [])
          this.index(this.grounds, polygon[0], 0, {
            polygon,
            box: boxOf(polygon[0]),
            kind: f.tags.surface ?? f.tags.cover ?? "water",
          });
      if (f.kind === "water")
        for (const polygon of f.polygons ?? [])
          this.index(this.waters, polygon[0], MAX_RADIUS, {
            polygon,
            box: boxOf(polygon[0]),
          });
      // Porticoes and passages stay walkable.
      if (f.kind === "building" && !f.tags.open)
        for (const polygon of f.polygons ?? []) {
          this.index(this.buildings, polygon[0], MAX_RADIUS, {
            polygon,
            box: boxOf(polygon[0]),
            height: buildingHeight(f),
          });
          const key = this.key(polygon[0][0]);
          this.density.set(key, (this.density.get(key) ?? 0) + 1);
        }
    }
  }
  private index<T>(
    grid: Map<string, T[]>,
    points: Point[],
    pad: number,
    value: T,
  ) {
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    for (
      let x = Math.floor((Math.min(...xs) - pad) / CELL);
      x <= Math.floor((Math.max(...xs) + pad) / CELL);
      x++
    )
      for (
        let y = Math.floor((Math.min(...ys) - pad) / CELL);
        y <= Math.floor((Math.max(...ys) + pad) / CELL);
        y++
      ) {
        const key = `${x},${y}`;
        const entries = grid.get(key);
        if (entries) entries.push(value);
        else grid.set(key, [value]);
      }
  }
  private key(p: Point) {
    return `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;
  }
  private at<T>(grid: Map<string, T[]>, p: Point): T[] {
    return grid.get(this.key(p)) ?? [];
  }
  /** Built-up area: enough buildings in the surrounding 200 m block. */
  inTown(p: Point): boolean {
    let count = 0;
    for (const x of [-CELL, 0, CELL])
      for (const z of [-CELL, 0, CELL])
        count += this.density.get(this.key([p[0] + x, p[1] + z])) ?? 0;
    return count >= 24;
  }
  addWall(a: Point, b: Point, level?: Level) {
    this.index(this.walls, [a, b], MAX_RADIUS, { line: [a, b], ...level });
  }
  addObstacle(point: Point, radius: number, level?: Level) {
    this.index(this.obstacles, [point], MAX_RADIUS + radius, {
      point,
      radius,
      ...level,
    });
  }
  /** Opens walls and clears posts and trunks around p. */
  breach(p: Point, radius: number, y?: number): boolean {
    let opened = false;
    const remove = <T>(grid: Map<string, T[]>, value: T) => {
      opened = true;
      for (const [key, list] of grid)
        if (list.includes(value))
          grid.set(
            key,
            list.filter((v) => v !== value),
          );
    };
    for (const o of this.at(this.obstacles, p))
      if (
        !elsewhere(o, y) &&
        Math.hypot(p[0] - o.point[0], p[1] - o.point[1]) < radius + o.radius
      )
        remove(this.obstacles, o);
    for (const wall of this.at(this.walls, p)) {
      const { distance, point } = nearestOnLine(p, wall.line);
      if (distance >= radius || elsewhere(wall, y)) continue;
      remove(this.walls, wall);
      const half = Math.sqrt(radius ** 2 - distance ** 2);
      for (const end of wall.line) {
        const left = Math.hypot(end[0] - point[0], end[1] - point[1]);
        if (left < half + 0.2) continue;
        this.addWall(
          end,
          [
            point[0] + ((end[0] - point[0]) * half) / left,
            point[1] + ((end[1] - point[1]) * half) / left,
          ],
          { from: wall.from, to: wall.to },
        );
      }
    }
    return opened;
  }
  /** Something solid, for as long as it is there. */
  addStand(ring: Point[], there = () => true) {
    this.index(this.stands, ring, MAX_RADIUS, {
      there,
      polygon: [ring],
      box: boxOf(ring),
    });
  }
  /** Height of the building at p, or 0 in the open. */
  heightAt(p: Point): number {
    let height = 0;
    for (const b of this.at(this.buildings, p))
      if (b.height > height && near(p, b.box) && pointInPolygon(p, b.polygon))
        height = b.height;
    return height;
  }
  /** Surveyed ground at p: a road surface when there is one, else land cover. */
  groundAt(p: Point): string {
    let cover = "";
    for (const g of this.at(this.grounds, p)) {
      if (!near(p, g.box) || !pointInPolygon(p, g.polygon)) continue;
      if (PAVED.has(g.kind)) return g.kind;
      cover = g.kind;
    }
    return cover;
  }
  /** True where a car keeps its grip. */
  paved(p: Point): boolean {
    return this.roadClearance(p) < 1 || PAVED.has(this.groundAt(p));
  }
  /** Open water of a surveyed canal, pond or moat; bridges are dry. */
  wet(p: Point): boolean {
    return (
      this.at(this.waters, p).some(
        (w) =>
          near(p, w.box) &&
          // Only the long canals are worth an index.
          (w.polygon[0].length < 60
            ? pointInPolygon(p, w.polygon)
            : (w.within ??= polygonTest(w.polygon))(p)),
      ) &&
      this.roadClearance(p) > 0.3 &&
      !PAVED.has(this.groundAt(p))
    );
  }
  /** In the water of a ditch, which is shallow enough to walk through. */
  inDitch(p: Point): boolean {
    return (
      this.at(this.ditches, p).some(
        ({ line, half }) => nearestOnLine(p, line).distance < half,
      ) &&
      this.roadClearance(p) > 0.3 &&
      !PAVED.has(this.groundAt(p))
    );
  }
  segmentsNear(p: Point): readonly Segment[] {
    return this.at(this.segments, p);
  }
  /** Distance to the edge of the closest road; negative on the carriageway. */
  roadClearance(p: Point): number {
    let best = Infinity;
    for (const s of this.at(this.segments, p))
      best = Math.min(best, nearestOnLine(p, s.line).distance - s.half);
    return best;
  }
  /** Room at height y for something this big; water is no obstacle to those who dare. */
  isFree(p: Point, radius = 0.45, swims = false, y?: number): boolean {
    for (const o of this.at(this.obstacles, p))
      if (
        Math.hypot(p[0] - o.point[0], p[1] - o.point[1]) < radius + o.radius &&
        !elsewhere(o, y)
      )
        return false;
    for (const wall of this.at(this.walls, p))
      if (
        nearestOnLine(p, wall.line).distance < radius + WALL &&
        !elsewhere(wall, y)
      )
        return false;
    const solid: Area[] = this.at(this.buildings, p);
    const stands = this.at(this.stands, p).filter((s) => s.there());
    for (const { polygon, box } of stands.length
      ? [...solid, ...stands]
      : solid)
      if (
        near(p, box, radius) &&
        (pointInPolygon(p, polygon) ||
          polygon.some((ring) => nearestOnLine(p, ring).distance < radius))
      )
        return false;
    if (!swims && this.at(this.waters, p).length) {
      if (this.wet(p)) return false;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        if (
          this.wet([p[0] + Math.sin(a) * radius, p[1] + Math.cos(a) * radius])
        )
          return false;
      }
    }
    return this.borders.some((within) => within(p));
  }
  safeDestination(p: Point): Point | null {
    if (!this.borders.some((within) => within(p))) return null;
    // Most calls end at a road close by, without measuring all the others.
    for (const reach of [60, Infinity]) {
      const candidates = this.roads
        .filter((_, i) => near(p, this.roadBoxes[i], reach))
        .map((line) => nearestOnLine(p, line))
        .filter((c) => c.distance <= reach)
        .sort((a, b) => a.distance - b.distance);
      for (const candidate of candidates)
        if (this.isFree(candidate.point)) return candidate.point;
    }
    if (this.isFree(p)) return p;
    return null;
  }
  move(
    p: Point,
    dx: number,
    dy: number,
    radius = 0.45,
    swims = false,
    height?: number,
  ): Point {
    let result: Point = [...p];
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.4));
    for (let i = 0; i < steps; i++) {
      const next: Point = [result[0] + dx / steps, result[1] + dy / steps];
      if (this.isFree(next, radius, swims, height)) result = next;
      else {
        const x: Point = [result[0] + dx / steps, result[1]];
        if (this.isFree(x, radius, swims, height)) result = x;
        const y: Point = [result[0], result[1] + dy / steps];
        if (this.isFree(y, radius, swims, height)) result = y;
      }
    }
    return result;
  }
  street(p: Point): string {
    let best = 45,
      name = inBase(p)
        ? "Aeroporto militare di Ghedi"
        : `Campagna di ${this.data.homes?.find((h) => inBoundary(p, h.boundary))?.name ?? "Gambara"}`;
    for (const f of this.data.features) {
      if (f.kind !== "road" || !f.tags.name) continue;
      for (const line of f.lines ?? []) {
        const d = nearestOnLine(p, line).distance;
        if (d < best) {
          best = d;
          name = f.tags.name;
        }
      }
    }
    return name;
  }
}
