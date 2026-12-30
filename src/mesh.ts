import * as THREE from "three";
import { signedArea, type Point, type Polygon } from "./geo";

export type V3 = [number, number, number];
export type V2 = [number, number];
const colors = new Map<string, V3>();
function linear(color: string): V3 {
  let rgb = colors.get(color);
  if (!rgb) {
    const c = new THREE.Color(color);
    colors.set(color, (rgb = [c.r, c.g, c.b]));
  }
  return rgb;
}

const span = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[2] - a[2]);
function bends(a: V3, b: V3, relief: (p: Point) => number): boolean {
  const length = span(a, b);
  if (length < 1.5) return false;
  const n = Math.min(24, Math.max(2, Math.ceil(length / 12)));
  // Finer in town, where houses stand on pavements.
  const slack = Math.hypot(a[0] + b[0], a[2] + b[2]) < 1600 ? 0.05 : 0.12;
  const from = relief([a[0], a[2]]),
    to = relief([b[0], b[2]]);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const y = relief([a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k]);
    if (Math.abs(y - from - (to - from) * k) > slack) return true;
  }
  return false;
}

/** Where a relief steps: both sides of a cutting straight through a bank. */
export type Step = { at: Point; dir: Point; half: number };
/** How far from the middle of a step triangles are cut along it. */
const STEPPED = 30;
const beside = ({ at }: Step, a: V3, b: V3, c: V3) =>
  Math.min(a[0], b[0], c[0]) - at[0] < STEPPED &&
  Math.max(a[0], b[0], c[0]) - at[0] > -STEPPED &&
  Math.min(a[2], b[2], c[2]) - at[1] < STEPPED &&
  Math.max(a[2], b[2], c[2]) - at[1] > -STEPPED;
/** Distance of p from the middle of a cutting, to one side or the other. */
const across = ({ at, dir }: Step, p: V3) =>
  (p[2] - at[1]) * dir[0] - (p[0] - at[0]) * dir[1];

const byte = (v: number) => Math.round(v * 127);
const short = (v: number) => Math.round(v * 65535);
/** Slots for looking up vertices to share; a clash only costs a duplicate. */
const SHARED = 1 << 15;

/**
 * Accumulates flat-shaded, vertex-coloured triangles into one geometry. Phones
 * have little memory, so numbers are packed as they come. With `shared`,
 * triangles have their corners in common through an index.
 */
export class MeshBuilder {
  private count = 0;
  private position = new Float32Array(0);
  private normal = new Int8Array(0);
  private color = new Uint16Array(0);
  private uv: number[] = [];
  private index = new Uint32Array(0);
  private corners = 0;
  private slots: Int32Array | null = null;
  private readonly bits = new Float32Array(3);
  private readonly words = new Int32Array(this.bits.buffer);
  constructor(private readonly shared = false) {}
  /** Raises everything added from now on, by an amount or by a relief. */
  lift: number | ((p: Point) => number) = 0;
  /** Lays every triangle over a relief, splitting it where the ground bends. */
  drape: ((p: Point) => number) | null = null;
  /** Triangles smaller than this are not split, in square metres. */
  finest = 0.4;
  /** Steps of that relief, which triangles then follow exactly. */
  steps: Step[] = [];
  get empty() {
    return !this.count;
  }
  private vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    rgb: V3,
  ) {
    const i = this.count++;
    if (i * 3 >= this.position.length) {
      const room = Math.max(48, i * 2);
      const grow = <T extends Float32Array | Int8Array | Uint16Array>(
        to: T,
        from: T,
      ) => (to.set(from), to);
      this.position = grow(new Float32Array(room * 3), this.position);
      this.normal = grow(new Int8Array(room * 4), this.normal);
      this.color = grow(new Uint16Array(room * 4), this.color);
    }
    const { position, normal, color } = this;
    position[i * 3] = x;
    position[i * 3 + 1] = y;
    position[i * 3 + 2] = z;
    normal[i * 4] = byte(nx);
    normal[i * 4 + 1] = byte(ny);
    normal[i * 4 + 2] = byte(nz);
    color[i * 4] = short(rgb[0]);
    color[i * 4 + 1] = short(rgb[1]);
    color[i * 4 + 2] = short(rgb[2]);
    color[i * 4 + 3] = 65535;
  }
  /** Adds a corner of a triangle, using again a vertex just like it. */
  private corner(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    rgb: V3,
  ) {
    const { bits, words, position, normal, color } = this;
    this.slots ??= new Int32Array(SHARED).fill(-1);
    bits[0] = x;
    bits[1] = y;
    bits[2] = z;
    let hash = Math.imul(words[0], 73856093) ^ Math.imul(words[2], 19349663);
    hash = (hash ^ (hash >>> 15)) & (SHARED - 1);
    let i = this.slots[hash];
    if (
      i < 0 ||
      position[i * 3] !== bits[0] ||
      position[i * 3 + 1] !== bits[1] ||
      position[i * 3 + 2] !== bits[2] ||
      normal[i * 4] !== byte(nx) ||
      normal[i * 4 + 1] !== byte(ny) ||
      normal[i * 4 + 2] !== byte(nz) ||
      color[i * 4] !== short(rgb[0]) ||
      color[i * 4 + 1] !== short(rgb[1]) ||
      color[i * 4 + 2] !== short(rgb[2])
    ) {
      i = this.slots[hash] = this.count;
      this.vertex(x, y, z, nx, ny, nz, rgb);
    }
    if (this.corners === this.index.length) {
      const longer = new Uint32Array(Math.max(96, this.corners * 2));
      longer.set(this.index);
      this.index = longer;
    }
    this.index[this.corners++] = i;
  }
  tri(a: V3, b: V3, c: V3, color: string, uv?: [V2, V2, V2]) {
    this.split(a, b, c, color, uv, 0);
  }
  /** `straight` has a bit for each side already known not to bend. */
  private split(
    a: V3,
    b: V3,
    c: V3,
    color: string,
    uv: [V2, V2, V2] | undefined,
    straight: number,
  ) {
    // Each split halves the area, so this floor also ends the recursion.
    const area =
      Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) /
      2;
    if (this.drape && area < 1e-6) return;
    const step =
      this.drape && this.steps.length
        ? this.steps.find((s) => beside(s, a, b, c))
        : undefined;
    if (step && this.cut(step, [a, b, c], color)) return;
    if (this.drape && area > this.finest) {
      const ab = span(a, b),
        bc = span(b, c),
        ca = span(c, a);
      // The longest first. Deciding from the side alone keeps neighbouring
      // triangles joined.
      const longest = bc > ab ? (ca > bc ? 2 : 1) : ca > ab ? 2 : 0;
      const next = longest ? 0 : 1;
      const corners = [a, b, c];
      for (const side of [longest, next, 3 - longest - next]) {
        if (straight & (1 << side)) continue;
        const s = corners[side],
          t = corners[(side + 1) % 3],
          o = corners[(side + 2) % 3];
        if (!bends(s, t, this.drape)) {
          straight |= 1 << side;
          continue;
        }
        const m: V3 = [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2, (s[2] + t[2]) / 2];
        const os = (straight >> ((side + 2) % 3)) & 1,
          to = (straight >> ((side + 1) % 3)) & 1;
        this.split(s, m, o, color, undefined, os << 2);
        this.split(m, t, o, color, undefined, to << 1);
        return;
      }
    }
    const lift = this.drape ?? this.lift;
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    const vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) return;
    const rgb = linear(color);
    for (const p of [a, b, c]) {
      let on: Point = [p[0], p[2]];
      if (step) {
        // On the edge of a step, the height is that of this side of it.
        const off = across(step, p);
        const middle =
          (across(step, a) + across(step, b) + across(step, c)) / 3;
        if (Math.abs(Math.abs(off) - step.half) < 0.01) {
          const by = Math.sign(middle - off) * 0.02;
          on = [p[0] - step.dir[1] * by, p[2] + step.dir[0] * by];
        }
      }
      const y = p[1] + (typeof lift === "number" ? lift : lift(on));
      const [x, , z] = p;
      if (this.shared)
        this.corner(x, y, z, nx / length, ny / length, nz / length, rgb);
      else this.vertex(x, y, z, nx / length, ny / length, nz / length, rgb);
    }
    if (uv) this.uv.push(...uv[0], ...uv[1], ...uv[2]);
  }
  /** Splits a triangle by a step, once it is small; false if it is clear. */
  private cut(step: Step, corners: V3[], color: string): boolean {
    // Deciding from each side alone keeps neighbouring triangles joined.
    const sides = [0, 1, 2]
      .map((i) => [0, 1, 2].map((k) => corners[(i + k) % 3]))
      .filter(([s, t]) => beside(step, s, t, t))
      .sort((p, q) => span(q[0], q[1]) - span(p[0], p[1]));
    for (const [s, t, o] of sides) {
      let k = span(s, t) > 3 ? 0.5 : 0;
      const [from, to] = [across(step, s), across(step, t)];
      if (!k)
        for (const edge of [-step.half, step.half])
          if (
            Math.min(from, to) < edge - 0.005 &&
            Math.max(from, to) > edge + 0.005
          )
            k = (edge - from) / (to - from);
      if (!k) continue;
      const m = s.map((v, j) => v + (t[j] - v) * k) as V3;
      this.tri(s, m, o, color);
      this.tri(m, t, o, color);
      return true;
    }
    return false;
  }
  /** Counter-clockwise when seen from the visible side. */
  quad(a: V3, b: V3, c: V3, d: V3, color: string, uv?: [V2, V2, V2, V2]) {
    this.tri(a, b, c, color, uv && [uv[0], uv[1], uv[2]]);
    this.tri(a, c, d, color, uv && [uv[0], uv[2], uv[3]]);
  }
  /** Box centred on x/z with its base at y; taper shrinks the top. */
  box(
    w: number,
    h: number,
    l: number,
    x: number,
    y: number,
    z: number,
    color: string,
    taper = 0,
    slant = 0,
  ) {
    const X = w / 2,
      Z = l / 2,
      tx = X - taper / 2,
      tz = Z - taper;
    const lo: V3[] = [
      [x - X, y, z - Z],
      [x + X, y, z - Z],
      [x + X, y, z + Z],
      [x - X, y, z + Z],
    ];
    const hi: V3[] = [
      [x - tx, y + h, z - tz - slant],
      [x + tx, y + h, z - tz - slant],
      [x + tx, y + h, z + tz - slant],
      [x - tx, y + h, z + tz - slant],
    ];
    this.quad(lo[1], lo[0], hi[0], hi[1], color);
    this.quad(lo[2], lo[1], hi[1], hi[2], color);
    this.quad(lo[3], lo[2], hi[2], hi[3], color);
    this.quad(lo[0], lo[3], hi[3], hi[0], color);
    this.quad(hi[3], hi[2], hi[1], hi[0], color);
    this.quad(lo[0], lo[1], lo[2], lo[3], color);
  }
  /** Horizontal polygon facing up. */
  cap(polygon: Polygon, y: number, color: string) {
    const [outer, ...holes] = polygon.map((ring) =>
      ring.slice(0, -1).map(([x, z]) => new THREE.Vector2(x, z)),
    );
    const all = [outer, ...holes].flat();
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outer, holes)) {
      const p = [all[i], all[j], all[k]].map((v): V3 => [v.x, y, v.y]);
      const area =
        (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) -
        (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]);
      if (area > 0) this.tri(p[0], p[2], p[1], color);
      else this.tri(p[0], p[1], p[2], color);
    }
  }
  /** Flat ribbon with bounded miter joins and round ends, or separate strips. */
  ribbon(line: Point[], width: number, color: string, discs = true) {
    const half = width / 2;
    if (discs) {
      const points = line.filter(
        (p, i) =>
          !i ||
          Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) >= 0.001,
      );
      if (points.length < 2) return;
      const normals = points.slice(1).map((b, i): Point => {
        const a = points[i],
          length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
      });
      const closed =
        Math.hypot(
          points[0][0] - points.at(-1)![0],
          points[0][1] - points.at(-1)![1],
        ) < 0.001;
      const offsets = points.map((_, i): Point => {
        const a =
            normals[
              i === 0 && closed ? normals.length - 1 : Math.max(0, i - 1)
            ],
          b =
            normals[
              i === normals.length && closed
                ? 0
                : Math.min(i, normals.length - 1)
            ];
        const dot = Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
        const x = ((a[0] + b[0]) * half) / dot,
          z = ((a[1] + b[1]) * half) / dot;
        if (Math.hypot(x, z) < 0.001) return [b[0] * half, b[1] * half];
        const scale = Math.min(1, width / Math.hypot(x, z));
        return [x * scale, z * scale];
      });
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const [p, q] = [offsets[i - 1], offsets[i]];
        this.quad(
          [a[0] - p[0], 0, a[1] - p[1]],
          [a[0] + p[0], 0, a[1] + p[1]],
          [b[0] + q[0], 0, b[1] + q[1]],
          [b[0] - q[0], 0, b[1] - q[1]],
          color,
        );
      }
      for (const [x, z] of closed ? [] : [points[0], points.at(-1)!])
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4,
            b = ((i + 1) * Math.PI) / 4;
          this.tri(
            [x, 0, z],
            [x + Math.sin(a) * half, 0, z + Math.cos(a) * half],
            [x + Math.sin(b) * half, 0, z + Math.cos(b) * half],
            color,
          );
        }
      return;
    }
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1],
        [bx, bz] = line[i];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.001) continue;
      const rx = (-(bz - az) / length) * half,
        rz = ((bx - ax) / length) * half;
      this.quad(
        [ax - rx, 0, az - rz],
        [ax + rx, 0, az + rz],
        [bx + rx, 0, bz + rz],
        [bx - rx, 0, bz - rz],
        color,
      );
    }
  }
  /** Copies another mesh, moving its ground plane and standing it on `y`. */
  append(
    other: MeshBuilder,
    place: (x: number, z: number) => Point,
    y: number,
  ) {
    const [ox, oz] = place(0, 0);
    const { position, normal, color } = other;
    for (let i = 0; i < other.count; i++) {
      const [x, z] = place(position[i * 3], position[i * 3 + 2]);
      const [nx, nz] = place(normal[i * 4] / 127, normal[i * 4 + 2] / 127);
      this.vertex(
        x,
        y + position[i * 3 + 1],
        z,
        nx - ox,
        normal[i * 4 + 1] / 127,
        nz - oz,
        [0, 1, 2].map((k) => color[i * 4 + k] / 65535) as V3,
      );
    }
  }
  build(uvScale = 0): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const { count } = this;
    const position = this.position.slice(0, count * 3);
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    // Four numbers each, for graphics cards want whole words.
    geometry.setAttribute(
      "normal",
      new THREE.BufferAttribute(this.normal.slice(0, count * 4), 4, true),
    );
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(this.color.slice(0, count * 4), 4, true),
    );
    if (this.shared)
      geometry.setIndex(
        new THREE.BufferAttribute(this.index.slice(0, this.corners), 1),
      );
    if (this.uv.length)
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    else if (uvScale) {
      const uv = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        uv[i * 2] = position[i * 3] / uvScale;
        uv[i * 2 + 1] = position[i * 3 + 2] / uvScale;
      }
      geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    // World builders live on in closures; their buffers need not.
    this.position = new Float32Array(0);
    this.normal = new Int8Array(0);
    this.color = new Uint16Array(0);
    this.index = new Uint32Array(0);
    this.uv = [];
    this.slots = null;
    this.count = this.corners = 0;
    return geometry;
  }
}

/**
 * Leaves the vertices of something that never changes to the graphics card
 * alone, once they are there. If it loses them, the page is loaded again.
 */
export function release(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingSphere();
  for (const attribute of Object.values(geometry.attributes))
    (attribute as THREE.BufferAttribute).onUpload(function (
      this: THREE.BufferAttribute,
    ) {
      (this as { array: unknown }).array = null;
    });
}

/** Ring with positive signed area, so walls can be wound consistently. */
export const oriented = (ring: Point[]) =>
  signedArea(ring) < 0 ? [...ring].reverse() : ring;

export function textSprite(
  text: string,
  color = "#fff",
  background = "rgba(28,36,32,.82)",
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = "bold 40px system-ui, sans-serif";
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 40;
  canvas.height = 64;
  ctx.font = font;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, 64);
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 20, 34);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, transparent: true }),
  );
  sprite.scale.set(canvas.width / 64, 1, 1);
  return sprite;
}
