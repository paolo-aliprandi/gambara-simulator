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

/** Accumulates flat-shaded, vertex-coloured triangles into one geometry. */
export class MeshBuilder {
  private position: number[] = [];
  private normal: number[] = [];
  private color: number[] = [];
  private uv: number[] = [];
  /** Raises everything added from now on, by an amount or by a relief. */
  lift: number | ((p: Point) => number) = 0;
  /** Lays every triangle over a relief, splitting it where the ground bends. */
  drape: ((p: Point) => number) | null = null;
  get empty() {
    return !this.position.length;
  }
  tri(a: V3, b: V3, c: V3, color: string, uv?: [V2, V2, V2]) {
    // Each split halves the area, so this floor also ends the recursion.
    const area =
      Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) /
      2;
    if (this.drape && area < 1e-6) return;
    if (this.drape && area > 0.4) {
      const sides: [V3, V3, V3][] = [
        [a, b, c],
        [b, c, a],
        [c, a, b],
      ];
      // Deciding from the side alone keeps neighbouring triangles joined.
      const [p, q, r] = sides.reduce((x, y) =>
        span(y[0], y[1]) > span(x[0], x[1]) ? y : x,
      );
      const bent = [[p, q, r] as [V3, V3, V3], ...sides].find(([s, t]) =>
        bends(s, t, this.drape!),
      );
      if (bent) {
        const [s, t, o] = bent;
        const m: V3 = [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2, (s[2] + t[2]) / 2];
        this.tri(s, m, o, color);
        this.tri(m, t, o, color);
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
      this.position.push(
        p[0],
        p[1] + (typeof lift === "number" ? lift : lift([p[0], p[2]])),
        p[2],
      );
      this.normal.push(nx / length, ny / length, nz / length);
      this.color.push(rgb[0], rgb[1], rgb[2]);
    }
    if (uv) this.uv.push(...uv[0], ...uv[1], ...uv[2]);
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
  /** Flat ribbon along a line; discs close the gaps at bends. */
  ribbon(line: Point[], width: number, color: string, discs = true) {
    const half = width / 2;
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
    if (!discs) return;
    for (const [x, z] of line)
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
  }
  /** Copies another mesh, moving its ground plane and standing it on `y`. */
  append(
    other: MeshBuilder,
    place: (x: number, z: number) => Point,
    y: number,
  ) {
    const [ox, oz] = place(0, 0);
    for (let i = 0; i < other.position.length; i += 3) {
      const [x, z] = place(other.position[i], other.position[i + 2]);
      this.position.push(x, y + other.position[i + 1], z);
      const [nx, nz] = place(other.normal[i], other.normal[i + 2]);
      this.normal.push(nx - ox, other.normal[i + 1], nz - oz);
    }
    for (const c of other.color) this.color.push(c);
  }
  build(uvScale = 0): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(this.position, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(this.normal, 3),
    );
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(this.color, 3),
    );
    if (this.uv.length)
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    else if (uvScale) {
      const uv = new Float32Array((this.position.length / 3) * 2);
      for (let i = 0; i < uv.length / 2; i++) {
        uv[i * 2] = this.position[i * 3] / uvScale;
        uv[i * 2 + 1] = this.position[i * 3 + 2] / uvScale;
      }
      geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    return geometry;
  }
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
