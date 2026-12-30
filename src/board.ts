import * as THREE from "three";
import type { Layers } from "./buildings";
import type { Point } from "./geo";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";
import type { Departure } from "./timetable";

/** On the platform of each station and in front of it. */
const STANDS: { p: Point; heading: number }[] = [
  { p: [8545.2, 3880], heading: 0 },
  { p: [8561.5, 3861], heading: Math.PI / 2 },
  { p: [6719.4, -2570.5], heading: 0.3 },
  { p: [6700.5, -2570], heading: 0.3 + Math.PI / 2 },
  { p: [7438.6, -233], heading: 0.3 },
  { p: [7424, -231], heading: 0.3 + Math.PI / 2 },
  { p: [-1019, -17164], heading: 0.71 },
];
const WIDTH = 2.7,
  HEIGHT = 1.5,
  BOTTOM = 1.75;
const SEEN = 90;

export type NextTrain = { to: string; seconds: number } | null;

const two = (n: number) => String(n).padStart(2, "0");
/** How long until a train, as the board says it. */
export function countdown(seconds: number): string {
  if (seconds < 1) return "IN STAZIONE";
  const s = Math.round(seconds);
  if (s < 600) return `tra ${Math.floor(s / 60)}:${two(s % 60)}`;
  const minutes = Math.round(s / 60);
  return minutes < 60
    ? `tra ${minutes} min`
    : `tra ${Math.floor(minutes / 60)} h ${two(minutes % 60)}`;
}

/** Departure boards, all showing the station closest to the player. */
export class DepartureBoard {
  /** What is written, line by line. */
  lines: string[] = [];
  private readonly canvas = document.createElement("canvas");
  private readonly map: THREE.CanvasTexture;

  constructor(scene: THREE.Scene, nav: Navigation) {
    this.canvas.width = 1024;
    this.canvas.height = Math.round((1024 * HEIGHT) / WIDTH);
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    const screen = new THREE.MeshBasicMaterial({ map: this.map });
    const frame = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const { p, heading } of STANDS) {
      const mesh = new MeshBuilder();
      const m = new Prop({ plain: mesh } as unknown as Layers, [0, 0], 0);
      for (const x of [-1, 1])
        m.bar([x, 0, 0], [x, BOTTOM, 0], 0.06, 0.06, "#5d6467", 8);
      m.box(0, BOTTOM - 0.06, 0, WIDTH + 0.12, HEIGHT + 0.12, 0.2, "#23282b");
      const group = new THREE.Group();
      group.position.set(p[0], elevation(p), p[1]);
      group.rotation.y = heading;
      group.add(new THREE.Mesh(mesh.build(), frame));
      for (const side of [0, Math.PI]) {
        const face = new THREE.Mesh(
          new THREE.PlaneGeometry(WIDTH, HEIGHT),
          screen,
        );
        face.position.set(0, BOTTOM + HEIGHT / 2, side ? -0.11 : 0.11);
        face.rotation.y = side;
        group.add(face);
      }
      scene.add(group);
      for (const x of [-1, 1])
        nav.addObstacle(
          [p[0] + x * Math.cos(heading), p[1] - x * Math.sin(heading)],
          0.15,
        );
    }
  }

  inSight(p: Point) {
    return STANDS.some((s) => Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) < SEEN);
  }

  /** `timetable` is null while it is not known. */
  show(
    station: string,
    now: Date,
    next: NextTrain,
    timetable: Departure[] | null,
  ) {
    const rows = (timetable ?? [])
      .filter((d) => d.at > now.getTime())
      .slice(0, 3)
      .map((d) => {
        const at = new Date(d.at);
        return [
          `${two(at.getHours())}:${two(at.getMinutes())}`,
          d.to,
          countdown((d.at - now.getTime()) / 1000),
        ];
      });
    const time = `${two(now.getHours())}:${two(now.getMinutes())}`;
    const first = next ? [next.to, countdown(next.seconds)] : ["—", ""];
    const title = `${station.toUpperCase()} · PARTENZE`;
    const lines = [
      title,
      time,
      first.join(" "),
      ...rows.map((r) => r.join(" ")),
    ];
    if (!rows.length) lines.push("Orario non disponibile");
    if (lines.join("\n") === this.lines.join("\n")) return;
    this.lines = lines;

    const c = this.canvas.getContext("2d")!;
    const { width: w, height: h } = this.canvas;
    const write = (
      text: string,
      x: number,
      y: number,
      size: number,
      color: string,
      align: CanvasTextAlign = "left",
      room = w,
    ) => {
      c.font = `700 ${size}px "Arial Narrow", Arial, sans-serif`;
      c.fillStyle = color;
      c.textAlign = align;
      c.fillText(text, x, y, room);
    };
    c.textBaseline = "alphabetic";
    c.fillStyle = "#0b1626";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#1b4b9b";
    c.fillRect(0, 0, w, 82);
    write(title, 32, 60, 52, "#ffffff", "left", w - 230);
    write(time, w - 32, 60, 56, "#ffffff", "right");
    write("PROSSIMO TRENO", 32, 126, 32, "#8fb4e8");
    write(first[0], 32, 208, 80, "#ffd23f", "left", 440);
    write(first[1], w - 32, 208, 80, "#ffd23f", "right", 500);
    c.fillStyle = "#2b4569";
    c.fillRect(32, 238, w - 64, 3);
    write("ORARIO VERO TRENORD", 32, 286, 32, "#8fb4e8");
    rows.forEach(([at, to, left], i) => {
      const y = 356 + i * 80;
      write(at, 32, y, 60, "#ffffff");
      write(to, 220, y, 60, "#ffffff", "left", 380);
      write(left, w - 32, y, 60, "#9be28a", "right", 370);
    });
    if (!rows.length) write("Orario non disponibile", 32, 372, 56, "#c9d3e0");
    this.map.needsUpdate = true;
  }
}
