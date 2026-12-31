import * as THREE from "three";
import { airmanLook, say, sentryLook } from "./actors";
import { clearLine, spotsAround, type Gathering } from "./crowd";
import type { Point } from "./geo";
import { BASE, inBase } from "./ghedi-airbase-plan";
import { LANES, POST, SHOWN, type Lane } from "./ghedi-airbase-ground";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Layers } from "./buildings";
import type { Navigation } from "./navigation";
import { MODELS, Plane } from "./plane";
import { elevation } from "./terrain";

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const meshOf = (draw: (m: Prop) => void) => {
  const b = new MeshBuilder();
  draw(new Prop({ plain: b } as Layers, [0, 0], 0));
  const mesh = new THREE.Mesh(b.build(), paint);
  mesh.castShadow = true;
  return mesh;
};
const REACH = POST * 2 - 0.3;
/** Metres from the bar at which somebody is noticed, and let go. */
const NEAR = 10,
  GONE = 16,
  /** Seconds the papers take. */
  CHECK = 2,
  /** Seconds a bar takes to rise. */
  RISE = 1.4;

type Bar = Lane & {
  /** 1 across the lane, 0 upright. */
  lowered: number;
  cleared: boolean;
  papers: number;
  warned: boolean;
  arm: THREE.Object3D;
  group: THREE.Group;
};
export type Visitor = {
  position: Point;
  speed: number;
  grounded: boolean;
  /** Sought by the carabinieri. */
  wanted: boolean;
};

/** Bars at the entrances of the air base, and the sentries' checks. */
export class Checkpoints {
  readonly bars: Bar[];
  private shown: Plane[] = [];
  constructor(
    private scene: THREE.Scene,
    nav: Navigation,
    private speak = say,
  ) {
    this.bars = LANES.map((lane) => {
      const group = new THREE.Group();
      group.position.set(lane.at[0], elevation(lane.at), lane.at[1]);
      group.rotation.y = lane.heading;
      const post = meshOf((m) => {
        m.box(POST, 0, 0, 0.42, 1.15, 0.42, "#e0b52e");
        m.box(-POST + 0.2, 0, 0, 0.14, 0.95, 0.14, "#e4e2da");
      });
      const arm = meshOf((m) => {
        for (let k = 0; k < 7; k++)
          m.box(
            (-(k + 0.5) / 7) * REACH,
            -0.07,
            0,
            REACH / 7,
            0.14,
            0.09,
            k % 2 ? "#f3f1ea" : "#c4302b",
          );
        m.box(0.35, -0.16, 0, 0.6, 0.32, 0.25, "#5d676b");
      });
      arm.position.set(POST, 1.05, 0);
      group.add(post, arm);
      scene.add(group);
      const bar: Bar = {
        ...lane,
        lowered: 1,
        cleared: false,
        papers: 0,
        warned: false,
        arm,
        group,
      };
      const m = new Prop({} as Layers, lane.at, lane.heading);
      const ring = [
        m.spot(-POST, -0.1),
        m.spot(POST, -0.1),
        m.spot(POST, 0.1),
        m.spot(-POST, 0.1),
      ];
      nav.addStand([...ring, ring[0]], () => bar.lowered > 0.35);
      nav.addObstacle(m.spot(POST, 0), 0.3);
      return bar;
    });
  }
  /** Moves every bar; `cars` are those nobody asks for papers. */
  update(dt: number, visitor: Visitor, cars: Point[]) {
    const { position: p, speed, grounded, wanted } = visitor;
    this.shown.forEach((plane, i) => {
      plane.group.visible = gap(SHOWN[i].p, p) < 700;
    });
    const close = this.bars.some((b) => gap(b.at, p) < 700);
    if (!close) {
      for (const bar of this.bars) {
        bar.cleared = bar.warned = false;
        bar.lowered = 1;
      }
      return;
    }
    if (!this.shown.length)
      this.shown = SHOWN.map(({ p: at, heading, model }) => {
        const plane = new Plane(
          MODELS[model],
          { position: at, heading },
          elevation(at) + 0.35,
        );
        this.scene.add(plane.group);
        return plane;
      });
    for (const bar of this.bars) {
      const away = gap(bar.at, p);
      const here = grounded && away < NEAR;
      const outside =
        (p[0] - bar.at[0]) * Math.sin(bar.heading) +
          (p[1] - bar.at[1]) * Math.cos(bar.heading) >
        0;
      if (away > GONE) {
        bar.cleared = bar.warned = false;
        bar.papers = 0;
      } else if (here && !bar.cleared) {
        if (!bar.checked || !outside) bar.cleared = true;
        else {
          if (!bar.warned) {
            bar.warned = true;
            this.speak(
              bar.group,
              wanted ? "Altolà! È ricercato!" : "Alt! Documenti, prego.",
              2600,
            );
          }
          bar.papers = !wanted && Math.abs(speed) < 1 ? bar.papers + dt : 0;
          if (bar.papers > CHECK) {
            bar.cleared = true;
            this.speak(bar.group, "Può andare, buona giornata.", 2600);
          }
        }
      }
      const open =
        bar.cleared || cars.some((c) => gap(c, bar.at) < NEAR) ? 0 : 1;
      // It never comes down on whoever stands under it.
      const goal = grounded && away < 3.5 && bar.lowered < 0.35 ? 0 : open;
      const step = dt / RISE;
      bar.lowered += Math.max(-step, Math.min(step, goal - bar.lowered));
      bar.arm.rotation.z = -(1 - bar.lowered) * 1.45;
    }
  }
}

const GUARD = [
  "Zona militare, circolare!",
  "Alt! Chi va là?",
  "Niente fotografie, prego.",
  "Documenti alla mano.",
  "Buongiorno. Si fermi alla sbarra.",
];
const CREW = [
  "Stasera si vola.",
  "Occhio alle eliche… ah no, qui non ce n'è.",
  "Il caffè della mensa? Lasa sta!",
  "Cuffie, che accendono!",
  "Licenza sabato: si va a Ghedi in piazza.",
];
/** Metres walked by a patrol before turning back. */
const BEAT = 130;
/** The longest clear part of a line, cut in stretches of a few metres. */
function walkable(nav: Navigation, line: Point[]): Point[] {
  let best: Point[] = [],
    run: Point[] = [];
  for (const p of line) {
    if (!nav.isFree(p, 0.7)) run = [];
    else if (run.length && !clearLine(nav, run[run.length - 1], p)) run = [p];
    else run.push(p);
    if (run.length > best.length) best = [...run];
  }
  return best;
}
/** Beats inside the fence and along the streets of the base. */
export function beats(nav: Navigation): Point[][] {
  const STEP = 6;
  const out: Point[][] = [];
  const add = (line: Point[], apart: number) => {
    const n = Math.round(BEAT / STEP);
    for (let i = 0; i + 8 < line.length; i += n) {
      const beat = walkable(nav, line.slice(i, i + n));
      const middle = beat[beat.length >> 1];
      if (beat.length < 8) continue;
      if (out.some((b) => gap(b[b.length >> 1], middle) < apart)) continue;
      out.push(beat);
      i += Math.round(apart / STEP / 3);
    }
  };
  /** Points along a line, moved to its right. */
  const beside = (line: Point[], aside: number) =>
    line.slice(1).flatMap((b, i) => {
      const a = line[i],
        l = gap(a, b) || 1;
      const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      return Array.from({ length: Math.ceil(l / STEP) }, (_, k): Point => [
        a[0] + dx * k * STEP - dz * aside,
        a[1] + dz * k * STEP + dx * aside,
      ]);
    });
  // The ring runs clockwise and a few metres outside the fence.
  add(beside([...BASE, BASE[0]], 21).filter(inBase), 170);
  for (const road of nav.roads)
    if (road.every(inBase)) add(beside(road, 3), 170);
  return out;
}

/** Airmen of the base: sentries at their posts, others at work. */
export function garrison(nav: Navigation): Gathering[] {
  const free = (list: { p: Point; heading: number }[]) =>
    list.filter(({ p }) => nav.isFree(p, 0.35));
  const beside = ({ at, heading }: Lane, x: number, z: number) => ({
    p: new Prop({} as Layers, at, heading).spot(x, z),
    heading,
  });
  const always = () => true;
  const guards = (
    lanes: Lane[],
    more: { p: Point; heading: number }[] = [],
  ): Gathering => ({
    centre: lanes[0].at,
    spots: [],
    size: 0,
    fixed: free([
      ...lanes.map((l) => beside(l, POST + 0.9, 1.6)),
      ...lanes.slice(0, 1).map((l) => beside(l, POST + 1.1, -4)),
      ...more,
    ]),
    looks: sentryLook,
    open: always,
    lines: () => GUARD,
  });
  const airmen = (centre: Point, radius: number, size: number): Gathering => ({
    centre,
    spots: spotsAround(nav, centre, radius),
    size,
    looks: airmanLook,
    open: always,
    lines: () => CREW,
  });
  return [
    guards(LANES.slice(0, 2), [
      { p: [-905, -20308], heading: 0.8 },
      { p: [-872.5, -20334], heading: 0.8 },
    ]),
    guards(LANES.slice(2, 4)),
    guards(LANES.slice(5)),
    guards(LANES.slice(4, 5), [
      { p: [-1512, -21070], heading: -1.4 },
      { p: [-1443, -21032], heading: -1.4 },
    ]),
    airmen([-1452, -20312], 9, 7),
    airmen([-1190, -20110], 9, 5),
    airmen([-1150, -19600], 10, 8),
    ...beats(nav).map((route): Gathering => ({
      centre: route[route.length >> 1],
      route,
      spots: [],
      size: 2,
      looks: sentryLook,
      open: always,
      lines: () => GUARD,
    })),
  ];
}
