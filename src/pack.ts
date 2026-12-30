import type { Point } from "./geo";
import type { WorldData } from "./types";

/** A line in centimetres, each corner as the step from the one before it. */
type Packed = number[];
const packed = (line: Point[] | Packed): line is Packed =>
  typeof line[0] === "number";

function fold(line: Point[]): Packed {
  const steps: Packed = [];
  let [x, z] = [0, 0];
  for (const p of line) {
    const [u, v] = p.map((c) => Math.round(c * 100));
    steps.push(u - x, v - z);
    [x, z] = [u, v];
  }
  return steps;
}
/**
 * One array for all the corners in the same place. Half of them are shared by
 * a field, its neighbour and the fence between, and phones have little memory.
 */
class Corners {
  private slots = new Int32Array(1 << 21);
  private known: Point[] = [];
  at(x: number, z: number): Point {
    const mask = this.slots.length - 1;
    let i = Math.imul(x, 73856093) ^ Math.imul(z, 19349663);
    i = (i ^ (i >>> 15)) & mask;
    const p: Point = [x / 100, z / 100];
    for (; this.slots[i]; i = (i + 1) & mask) {
      const q = this.known[this.slots[i] - 1];
      if (q[0] === p[0] && q[1] === p[1]) return q;
    }
    // Room for as much again, or looking would take too long.
    if (this.known.length > this.slots.length / 2) return p;
    this.slots[i] = this.known.push(p);
    return p;
  }
}
function unfold(line: Point[] | Packed, corners: Corners): Point[] {
  if (!packed(line)) return line;
  const points: Point[] = [];
  let x = 0,
    z = 0;
  for (let i = 0; i < line.length; i += 2) {
    // Rounding may bring two corners together, and a wall needs some length.
    if (i && line.length > 4 && !line[i] && !line[i + 1]) continue;
    points.push(corners.at((x += line[i]), (z += line[i + 1])));
  }
  return points;
}

function each(data: WorldData, change: (line: Point[]) => Point[]) {
  for (const f of data.features) {
    if (f.polygons)
      f.polygons = f.polygons.map((polygon) => polygon.map(change));
    if (f.lines) f.lines = f.lines.map(change);
  }
  for (const key of ["trees", "lamps", "pylons"] as const)
    data[key] = change(data[key]);
  return data;
}
/** Makes an extract a third smaller to download; `data` itself is changed. */
export const pack = (data: WorldData) =>
  each(data, fold as unknown as (line: Point[]) => Point[]);
/** The other way round. Extracts that are not packed stay as they are. */
export function unpack<T extends WorldData | WorldData[]>(data: T): T {
  const corners = new Corners();
  for (const town of [data].flat() as WorldData[])
    each(town, (line) => unfold(line, corners));
  return data;
}
