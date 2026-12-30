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

/** With a step of 2, `ring` lists both ends of each side instead. */
export function pointInRing([x, y]: Point, ring: Point[], step = 1): boolean {
  let inside = false;
  for (
    let i = step - 1, j = step > 1 ? 0 : ring.length - 1;
    i < ring.length;
    i += step, j = i - 1
  ) {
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

/** The same test for many points: only the sides at their height are looked at. */
export function polygonTest(
  polygon: Polygon,
  height = 8,
): (p: Point) => boolean {
  const rings = polygon.map((ring) => {
    const bands = new Map<number, Point[]>();
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [low, high] = [
        Math.min(ring[i][1], ring[j][1]) - 1e-6,
        Math.max(ring[i][1], ring[j][1]) + 1e-6,
      ].map((z) => Math.floor(z / height));
      for (let k = low; k <= high; k++) {
        const band = bands.get(k);
        if (band) band.push(ring[j], ring[i]);
        else bands.set(k, [ring[j], ring[i]]);
      }
    }
    // Growing leaves room to spare, which some of these would keep for good.
    for (const [k, band] of bands) bands.set(k, band.slice());
    return bands;
  });
  const within = (p: Point, bands: Map<number, Point[]>) => {
    const sides = bands.get(Math.floor(p[1] / height));
    return !!sides && pointInRing(p, sides, 2);
  };
  return (p) =>
    within(p, rings[0]) && !rings.slice(1).some((bands) => within(p, bands));
}

export function inBoundary(p: Point, boundary: MultiPolygon): boolean {
  return boundary.some((polygon) => pointInPolygon(p, polygon));
}

export function nearestOnLine(
  p: Point,
  line: Point[],
): { point: Point; distance: number } {
  // Called millions of times while loading: nothing is allocated on the way.
  const [px, py] = p;
  let [x, y] = line[0];
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    const length = dx * dx + dy * dy;
    const t = length
      ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / length))
      : 0;
    const qx = a[0] + t * dx,
      qy = a[1] + t * dy;
    const d = (px - qx) * (px - qx) + (py - qy) * (py - qy);
    if (d < best) {
      x = qx;
      y = qy;
      best = d;
    }
  }
  return { point: [x, y], distance: Math.sqrt(best) };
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
