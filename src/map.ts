import type { Point } from "./geo";
import { roadWidth } from "./roads";
import type { Feature, WorldData } from "./types";

type Item = {
  lines: Point[][];
  /** Made when first drawn: most of the towns never are. */
  path?: Path2D;
  color: string;
  width: number;
  order: number;
};
export type Marks = {
  player: Point;
  heading: number;
  route: Point[];
  goal: Point | null;
  parked: Point | null;
  aircraft: Point[];
  fuel: Point[];
  /** Carabinieri after the player, and missiles. */
  dangers: { point: Point; color: string }[];
};
export type View = { center: Point; scale: number; rotation: number };

function trace(path: Path2D | CanvasRenderingContext2D, line: Point[]) {
  line.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z)));
}
const STYLE: Record<Feature["kind"], [string, number]> = {
  land: ["#6f8458", 0],
  waterway: ["#4f8792", 1],
  water: ["#4f8792", 1],
  surface: ["#d9d2c0", 1.5],
  wall: ["", 0],
  building: ["#c9b797", 2],
  road: ["#f3eee0", 3],
  railway: ["#5d574f", 4],
};

/** Buildings by surveyed use: public, worship, shops, industry, farms. */
const USE: Record<string, string> = {
  "02": "#7fa3c7",
  "03": "#7fa3c7",
  "05": "#b58ac2",
  "07": "#dd9a55",
  "08": "#a3a5a8",
  "09": "#b0976a",
};

export class MapPainter {
  private items: Item[] = [];
  /** West, north, east and south of each item. */
  private boxes: Float32Array;
  private border = new Path2D();
  constructor(private data: WorldData) {
    for (const polygon of data.boundary)
      for (const ring of polygon) trace(this.border, ring);
    for (const f of data.features) {
      if (f.kind === "wall" || f.tags.surface === "verge") continue;
      const [base, order] = STYLE[f.kind];
      const color =
        (f.kind === "building" && USE[(f.tags.use ?? "").slice(0, 2)]) || base;
      const minor = ["track", "path", "footway", "cycleway"].includes(
        f.tags.highway,
      );
      this.items.push({
        lines: f.lines ?? f.polygons?.flat() ?? [],
        order: order - (minor ? 0.5 : 0),
        color: minor ? "#c5b487" : color,
        width: f.lines
          ? f.kind === "road"
            ? roadWidth(f.tags.highway)
            : f.tags.waterway === "roadside"
              ? 1.5
              : 3
          : 0,
      });
    }
    this.items.sort((a, b) => a.order - b.order);
    this.boxes = new Float32Array(this.items.length * 4);
    for (const [i, { lines }] of this.items.entries()) {
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const line of lines)
        for (const [x, z] of line) {
          if (x < box[0]) box[0] = x;
          if (z < box[1]) box[1] = z;
          if (x > box[2]) box[2] = x;
          if (z > box[3]) box[3] = z;
        }
      this.boxes.set(box, i * 4);
    }
  }
  draw(ctx: CanvasRenderingContext2D, view: View, marks: Marks, names = false) {
    const { width: w, height: h } = ctx.canvas;
    const cos = Math.cos(view.rotation),
      sin = Math.sin(view.rotation);
    const screen = (p: Point): Point => {
      const x = (p[0] - view.center[0]) * view.scale,
        z = (p[1] - view.center[1]) * view.scale;
      return [w / 2 + x * cos - z * sin, h / 2 + x * sin + z * cos];
    };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#39453c";
    ctx.fillRect(0, 0, w, h);
    const s = view.scale;
    const [ox, oz] = screen([0, 0]);
    ctx.setTransform(cos * s, sin * s, -sin * s, cos * s, ox, oz);
    ctx.fillStyle = "#7f9361";
    ctx.fill(this.border, "evenodd");
    const reach = Math.hypot(w, h) / 2 / s;
    const [cx, cz] = view.center;
    ctx.lineCap = ctx.lineJoin = "round";
    const { boxes } = this;
    for (const [i, item] of this.items.entries()) {
      if (
        boxes[i * 4 + 2] < cx - reach ||
        boxes[i * 4] > cx + reach ||
        boxes[i * 4 + 3] < cz - reach ||
        boxes[i * 4 + 1] > cz + reach
      )
        continue;
      const { color, width } = item;
      let { path } = item;
      if (!path) {
        path = item.path = new Path2D();
        for (const line of item.lines) trace(path, line);
      }
      if (width) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(width, (width > 6 ? 2 : 1) / s);
        ctx.stroke(path);
      } else {
        ctx.fillStyle = color;
        ctx.fill(path, "evenodd");
      }
    }
    ctx.strokeStyle = "#e2574a";
    ctx.lineWidth = 2 / s;
    ctx.stroke(this.border);
    if (marks.route.length > 1) {
      ctx.strokeStyle = "#8a3fd1";
      ctx.lineWidth = Math.max(5, 4.5 / s);
      ctx.beginPath();
      trace(ctx, marks.route);
      ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const unit = w / (ctx.canvas.clientWidth || w);
    const blip = (p: Point, color: string, clamp: boolean) => {
      let [x, y] = screen(p);
      if (clamp) {
        const dx = x - w / 2,
          dy = y - h / 2,
          limit = 12 * unit;
        const k = Math.min(
          1,
          (w / 2 - limit) / (Math.abs(dx) || 1),
          (h / 2 - limit) / (Math.abs(dy) || 1),
        );
        x = w / 2 + dx * k;
        y = h / 2 + dy * k;
      }
      ctx.beginPath();
      ctx.arc(x, y, 6 * unit, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "#1d2420";
      ctx.lineWidth = 2 * unit;
      ctx.stroke();
    };
    if (names) {
      ctx.textAlign = "center";
      ctx.lineWidth = 4 * unit;
      ctx.strokeStyle = "#26302b";
      ctx.fillStyle = "#fff";
      for (const place of this.data.places) {
        const major = ["village", "hamlet"].includes(place.type);
        if (!major && s / unit < 0.45) continue;
        ctx.font = `${major ? "bold 15" : "12"}px system-ui`.replace(
          /(\d+)px/,
          (_, n) => `${n * unit}px`,
        );
        const [x, y] = screen(place.point);
        ctx.strokeText(place.name, x, y - 7 * unit);
        ctx.fillText(place.name, x, y - 7 * unit);
      }
    }
    if (marks.parked) blip(marks.parked, "#4aa3df", false);
    for (const p of marks.fuel) blip(p, "#58b7e8", false);
    for (const p of marks.aircraft) blip(p, "#e8743b", false);
    for (const { point, color } of marks.dangers) blip(point, color, false);
    if (marks.goal) blip(marks.goal, "#f3c53c", true);
    const [x, y] = screen(marks.player);
    ctx.translate(x, y);
    // Heading 0 is south (+Z), which is down on a north-up map.
    ctx.rotate(Math.PI - marks.heading + view.rotation);
    ctx.beginPath();
    for (const [px, py] of [
      [0, -10],
      [7, 8],
      [0, 4],
      [-7, 8],
    ])
      ctx.lineTo(px * unit, py * unit);
    ctx.closePath();
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#1d2420";
    ctx.lineWidth = 2 * unit;
    ctx.stroke();
    ctx.fill();
  }
}
