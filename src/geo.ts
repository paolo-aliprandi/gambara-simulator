export type Point = [number, number];
export type Polygon = Point[][];
export type MultiPolygon = Polygon[];
export const ORIGIN: Point = [10.2934106, 45.2552458];
const METRES = 111_320;

/** Deterministic pseudo-random number in [0, 1). */
export function noise(a: number, b: number, salt = 0): number {
  const s = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

export function project(lon: number, lat: number): Point {
  return [
    (lon - ORIGIN[0]) * METRES * Math.cos((ORIGIN[1] * Math.PI) / 180),
    -(lat - ORIGIN[1]) * METRES,
  ];
}

export function pointInRing([x, y]: Point, ring: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ay = ring[j][1],
      by = ring[i][1];
    // Most sides are nowhere near the height of the point.
    if (ay > y + 1e-7 ? by > y + 1e-7 : ay < y - 1e-7 && by < y - 1e-7)
      continue;
    const ax = ring[j][0],
      bx = ring[i][0];
    const cross = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
    if (
      Math.abs(cross) < 1e-7 &&
      x >= Math.min(ax, bx) - 1e-7 &&
      x <= Math.max(ax, bx) + 1e-7 &&
      y >= Math.min(ay, by) - 1e-7 &&
      y <= Math.max(ay, by) + 1e-7
    )
      return true;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside;
  }
  return inside;
}

export function pointInPolygon(p: Point, polygon: Polygon): boolean {
  return (
    pointInRing(p, polygon[0]) &&
    !polygon.slice(1).some((r) => pointInRing(p, r))
  );
}

export function inBoundary(p: Point, boundary: MultiPolygon): boolean {
  return boundary.some((polygon) => pointInPolygon(p, polygon));
}

export function nearestOnLine(
  p: Point,
  line: Point[],
): { point: Point; distance: number } {
  let point: Point = line[0];
  let distance = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    const length = dx * dx + dy * dy;
    const t = length
      ? Math.max(
          0,
          Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length),
        )
      : 0;
    const q: Point = [a[0] + t * dx, a[1] + t * dy];
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d < distance) {
      point = q;
      distance = d;
    }
  }
  return { point, distance };
}

export function signedArea(ring: Point[]): number {
  let area = 0;
  for (let i = 1; i < ring.length; i++)
    area += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  return area / 2;
}

export function clipLine(line: Point[], boundary: MultiPolygon): Point[][] {
  const result: Point[][] = [];
  let current: Point[] = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    const cuts = [0, 1];
    for (const polygon of boundary)
      for (const ring of polygon)
        for (let j = 1; j < ring.length; j++) {
          const c = ring[j - 1],
            d = ring[j];
          const ex = d[0] - c[0],
            ey = d[1] - c[1];
          const denominator = dx * ey - dy * ex;
          if (Math.abs(denominator) < 1e-9) continue;
          const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / denominator;
          const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / denominator;
          if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
        }
    cuts.sort((x, y) => x - y);
    for (let j = 1; j < cuts.length; j++) {
      const t0 = cuts[j - 1],
        t1 = cuts[j];
      if (t1 - t0 < 1e-9) continue;
      if (
        inBoundary(
          [a[0] + (dx * (t0 + t1)) / 2, a[1] + (dy * (t0 + t1)) / 2],
          boundary,
        )
      ) {
        const start: Point = [a[0] + dx * t0, a[1] + dy * t0];
        const end: Point = [a[0] + dx * t1, a[1] + dy * t1];
        const last = current.at(-1);
        if (
          last &&
          Math.hypot(last[0] - start[0], last[1] - start[1]) > 0.001
        ) {
          result.push(current);
          current = [];
        }
        if (!current.length) current.push(start);
        current.push(end);
      } else if (current.length) {
        result.push(current);
        current = [];
      }
    }
  }
  if (current.length) result.push(current);
  return result;
}
