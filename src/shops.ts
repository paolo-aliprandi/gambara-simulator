import * as THREE from "three";
import { Wall, type Layers } from "./buildings";
import { pointInPolygon, type Point } from "./geo";
import { MeshBuilder, oriented, type V2 } from "./mesh";
import { buildingHeight, type Navigation } from "./navigation";
import { Prop } from "./monuments";
import { KINDS, MODELLED, type Place } from "./places";
import { pharmacyCross } from "./street";
import type { WorldData } from "./types";

export type Front = {
  place: Place;
  /** Façade corners, in the direction walls run. */
  a: Point;
  b: Point;
  t: number;
  height: number;
  p: Point;
  half: number;
};
const RETAIL_BUILDINGS: Record<string, string> = {
  "IN's Mercato di Gottolengo": "go-ins-store",
  "Coop di Gottolengo": "go-v3096",
};

/** Finds the stretch of façade where each shop most likely has its door. */
export function planShops(data: WorldData, nav: Navigation): Front[] {
  const buildings = data.features.filter(
    (f) => f.kind === "building" && !f.tags.open && buildingHeight(f) > 2.7,
  );
  const fronts: Front[] = [];
  for (const place of data.places) {
    const kind = KINDS[place.type];
    if (!kind?.sign || MODELLED.has(place.name)) continue;
    const { point } = place;
    const retailBuilding = RETAIL_BUILDINGS[place.name];
    const half =
      place.name === "Italmark" ||
      place.name === "Coop di Gottolengo" ||
      place.name === "IN's Mercato di Gottolengo"
        ? 3.8
        : place.name === "Dion"
          ? 3.2
          : place.type === "greengrocer"
            ? 2.1
            : kind.garage
              ? 1.6
              : 1.35;
    let best: Front | null = null,
      low = 34;
    for (const f of retailBuilding
      ? buildings.filter((f) => f.id === retailBuilding)
      : buildings)
      for (const polygon of f.polygons ?? []) {
        const [x, z] = polygon[0][0];
        if (Math.abs(x - point[0]) > 110) continue;
        if (Math.hypot(x - point[0], z - point[1]) > 110) continue;
        const inside = pointInPolygon(point, polygon);
        const ring = oriented(polygon[0]);
        for (let i = 1; i < ring.length; i++) {
          const [a, b] = [ring[i - 1], ring[i]];
          const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (length < half * 2 + 0.3) continue;
          const dir: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
          const along = (point[0] - a[0]) * dir[0] + (point[1] - a[1]) * dir[1];
          const [min, max] = [half + 0.1, length - half - 0.1];
          for (const shift of [0, 3.4, -3.4, 6.8, -6.8]) {
            const t = Math.min(max, Math.max(min, along + shift));
            const at = (out: number, side = 0): Point => [
              a[0] + dir[0] * (t + side) + dir[1] * out,
              a[1] + dir[1] * (t + side) - dir[0] * out,
            ];
            const p = at(0);
            const score =
              Math.hypot(p[0] - point[0], p[1] - point[1]) +
              Math.max(0, nav.roadClearance(at(0.5))) *
                (retailBuilding ? 0.1 : 0.8) -
              (inside ? 6 : 0);
            if (
              score >= low ||
              [-half, 0, half].some((s) => !nav.isFree(at(0.8, s), 0.3)) ||
              fronts.some(
                (o) =>
                  Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) <
                  half + o.half + 0.3,
              )
            )
              continue;
            low = score;
            best = { place, a, b, t, height: buildingHeight(f), p, half };
          }
        }
      }
    if (best) fronts.push(best);
  }
  return fronts;
}

const WIDTH = 2048,
  ROWS = 64,
  /** The longest label, and the height of all. */
  CELL: V2 = [512, 64];
/** All lettering in town, on one texture and one mesh. */
export class Signs {
  private canvas = document.createElement("canvas");
  private ctx: CanvasRenderingContext2D;
  readonly mesh = new MeshBuilder();
  /** How much of each row is written already, in pixels. */
  private rows = new Array<number>(ROWS).fill(0);
  /** Lettering that found no room. */
  readonly dropped: string[] = [];
  /** In labels of full length. */
  readonly room = (WIDTH * ROWS) / CELL[0];
  get used() {
    return Math.ceil(this.rows.reduce((s, x) => s + x, 0) / CELL[0]);
  }
  private labels = new Map<
    string,
    { x: number; row: number; pixels: number }
  >();
  constructor() {
    this.canvas.width = WIDTH;
    this.canvas.height = ROWS * CELL[1];
    this.ctx = this.canvas.getContext("2d")!;
  }
  /** A board on a wall, centred on t with its lower edge at y. */
  add(
    text: string,
    wall: Wall,
    t: number,
    y: number,
    room: number,
    lift: number,
    background: string,
    out = 0.14,
    height = 0.46,
    ink?: string,
  ) {
    const { ctx } = this;
    const key = JSON.stringify([text, background, ink]);
    let label = this.labels.get(key);
    if (!label) {
      const font = (px: number) => `bold ${px}px system-ui, sans-serif`;
      ctx.font = font(44);
      const wanted = ctx.measureText(text).width + 36;
      const pixels = Math.min(CELL[0], Math.ceil(wanted));
      const line = this.rows.findIndex((x) => x + pixels <= WIDTH);
      if (line < 0) {
        this.dropped.push(text);
        return;
      }
      const x = this.rows[line],
        row = line * CELL[1];
      this.rows[line] += pixels;
      const light = new THREE.Color(background).getHSL({ h: 0, s: 0, l: 0 }).l;
      ctx.fillStyle = background;
      ctx.fillRect(x, row, pixels, CELL[1]);
      ctx.fillStyle = ink ?? (light > 0.45 ? "#2c2a26" : "#fbf6e6");
      ctx.textBaseline = "middle";
      if (wanted > CELL[0])
        ctx.font = font((44 * (CELL[0] - 36)) / (wanted - 36));
      ctx.fillText(text, x + 18, row + CELL[1] / 2 + 3);
      label = { x, row, pixels };
      this.labels.set(key, label);
    }
    const { x, row, pixels } = label;
    let width = (height * pixels) / CELL[1];
    if (width > room) {
      height *= room / width;
      width = room;
    }
    const [W, H] = [this.canvas.width, this.canvas.height];
    const [u0, u1] = [(x + 1) / W, (x + pixels - 1) / W];
    const [v0, v1] = [1 - (row + CELL[1] - 1) / H, 1 - (row + 1) / H];
    this.mesh.lift = lift;
    this.mesh.quad(
      wall.at(t + width / 2, out, y),
      wall.at(t - width / 2, out, y),
      wall.at(t - width / 2, out, y + height),
      wall.at(t + width / 2, out, y + height),
      "#ffffff",
      [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ],
    );
  }
  build() {
    const map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const mesh = new THREE.Mesh(
      this.mesh.build(),
      new THREE.MeshLambertMaterial({ map }),
    );
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Shop window or workshop door, awning and sign. */
export function addShops(
  fronts: Front[],
  at: (p: Point) => Layers,
  ground: (p: Point) => number,
  signs: Signs,
  nav: Navigation,
) {
  for (const { place, a, b, t, height, half } of fronts) {
    if (RETAIL_BUILDINGS[place.name]) continue;
    const kind = KINDS[place.type];
    const layers = at(a);
    const w = new Wall(a, b, layers);
    // Measured at the door: long façades follow a sloping street.
    const lift = ground(w.point(t, 0.6));
    for (const builder of Object.values(layers)) builder.lift = lift;
    const tall = Math.min(2.5, height - 0.75);
    const post = place.type === "post";
    const coop = place.name === "Coop di Gottolengo";
    const ins = place.name === "IN's Mercato di Gottolengo";
    const retail =
      place.name === "Italmark" || place.name === "Dion" || coop || ins;
    const frame =
      place.name === "Italmark"
        ? "#b83228"
        : coop || ins
          ? "#bd292b"
          : "#343a3b";
    if (post) {
      w.slab(
        [t - half - 0.15, t + half + 0.15, 0, tall + 0.65],
        0.04,
        "#f3efe3",
        "plain",
      );
      w.slab([t - half - 0.15, t + half + 0.15, 0, 0.25], 0.1, "#777e7d");
    }
    if (!post && !retail)
      w.opening(
        kind.garage ? "sectional" : "shop",
        t,
        0,
        half * 2,
        tall,
        [1, 3, 0][Math.round(Math.abs(a[0])) % 3],
        0.07,
      );
    const y = tall + 0.08;
    signs.add(
      post
        ? "Poste Italiane"
        : coop
          ? "coop"
          : ins
            ? "IN'S MERCATO"
            : place.name === "Dion"
              ? "DION"
              : place.name,
      w,
      t,
      y,
      Math.min(w.length - 0.2, retail ? half * 2 : 4.4),
      lift,
      coop ? "#f5f3ec" : retail ? frame : kind.sign!,
      undefined,
      undefined,
      post ? "#1c3f94" : coop ? frame : undefined,
    );
    if (retail) {
      w.slab([t - half, t + half, 0, tall], 0.08, frame);
      for (let k = 0; k < 6; k++) {
        const left = t - half + (k * half) / 3 + 0.06;
        const right = t - half + ((k + 1) * half) / 3 - 0.06;
        w.panel("detail", [left, right, 0.12, tall - 0.08], 0.12, "#90afb6");
        w.panel("detail", [left, right, 0.65, 0.71], 0.14, "#dce2df");
      }
      for (const k of [-1, 1])
        w.slab(
          [t + k * 0.16 - 0.025, t + k * 0.16 + 0.025, 0.9, 1.3],
          0.18,
          "#e4e6df",
        );
      w.slab([t - half, t + half, y + 0.48, y + 0.62], 0.75, frame);
      continue;
    }
    if (post) {
      for (const [left, right] of [
        [t - half + 0.1, t - 0.65],
        [t + 0.65, t + half - 0.1],
      ]) {
        w.slab([left - 0.04, right + 0.04, 0.8, tall], 0.12, "#1c3f94");
        w.panel("detail", [left, right, 0.9, tall - 0.1], 0.14, "#9fc0c9");
      }
      // The central glazed door is framed in postal blue, not a random shop.
      w.panel("detail", [t - 0.5, t + 0.5, 0.05, tall - 0.12], 0.14, "#9fc0c9");
      for (const u of [t - 0.54, t, t + 0.54])
        w.slab([u - 0.035, u + 0.035, 0, tall], 0.18, "#1c3f94");
      w.slab([t - 0.57, t + 0.57, tall - 0.1, tall], 0.18, "#1c3f94");
      w.slab([t + 0.12, t + 0.15, 0.85, 1.2], 0.22, "#dce1df");
      // Letterbox by the door.
      const k = t + half + 0.5 < w.length ? 1 : -1;
      const u = t + k * (half + 0.25);
      w.slab([u - 0.2, u + 0.2, 0.75, 1.4], 0.26, "#c8281e");
      w.slab([u - 0.23, u + 0.23, 1.4, 1.47], 0.3, "#a81f17");
      w.slab([u - 0.14, u + 0.14, 1.24, 1.28], 0.27, "#2a2624");
    }
    // The green cross is reserved for pharmacies proper.
    if (place.type === "pharmacy" && !/parafarmacia/i.test(place.name))
      pharmacyCross(
        w,
        Math.min(t + half + 0.4, w.length - 0.2),
        Math.min(3.3, height - 1.2),
      );
    if (place.type === "computer")
      w.slab([t - half, t + half, y + 0.5, y + 0.62], 1.5, "#e8e4d8");
    if (place.type === "greengrocer") {
      const m = new Prop(
        layers,
        w.point(t, 0),
        Math.atan2(w.dir[1], -w.dir[0]),
        "detail",
      );
      for (const side of [-1, 1]) {
        const x = side * (half - 0.4);
        m.box(x, 0, 0.65, 0.7, 0.65, 0.65, "#745139");
        m.box(x, 0.65, 0.65, 0.75, 0.1, 0.7, "#b08a54");
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++)
            m.ball(
              x + (i - 1) * 0.2,
              0.8,
              0.65 + (j - 1) * 0.2,
              0.11,
              side < 0 ? ["#d95132", "#e8b63b", "#d95132"][i] : "#6f9f3d",
            );
        nav.addObstacle(m.spot(x, 0.65), 0.4);
      }
    }
    if (!kind.awning) continue;
    const [near, far] = [tall + 0.02, tall - 0.42];
    for (const [i, stripe] of [kind.awning, "#efe8d6"].entries())
      for (let k = i; k < 8; k += 2) {
        const [t0, t1] = [
          t - half + (k * half) / 4,
          t - half + ((k + 1) * half) / 4,
        ];
        const q = [
          w.at(t1, 1.05, far),
          w.at(t0, 1.05, far),
          w.at(t0, 0.08, near),
          w.at(t1, 0.08, near),
        ] as const;
        layers.detail.quad(q[0], q[1], q[2], q[3], stripe);
        layers.detail.quad(q[3], q[2], q[1], q[0], stripe);
        w.panel("detail", [t0, t1, far - 0.18, far], 1.05, stripe);
      }
  }
}
