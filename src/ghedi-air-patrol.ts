import type * as THREE from "three";
import { angleDelta, direction } from "./driving";
import { nearestOnLine, type Point } from "./geo";
import { RUNWAYS } from "./ghedi-airbase";
import { MODELS, Plane } from "./plane";
import { elevation } from "./terrain";

/** Over the middle of Ghedi. */
const TOWN: Point = [-500, -16700];
/** Farther than this from the base nobody could see them. */
const AWAKE = 9000;
/** Metres per second. */
const LIFTOFF = 74,
  CRUISE = 135,
  LANDING = 68;
/** Radians per second. */
const TURN = 0.17;
/** Metres kept from the end of the runway. */
const MARGIN = 60;
/** Metres within which a jet is as loud as it gets, and where it fades out. */
const LOUD = 750,
  HEARD = 5000;
/** Metres of descent for each metre flown to the threshold. */
const GLIDE = 0.06;

type Phase = "wait" | "roll" | "air" | "final" | "brake" | "turn";
type Fix = { p: Point; height: number };

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const toward = (v: number, goal: number, step: number) =>
  v + Math.max(-step, Math.min(step, goal - v));

/** A jet that takes off, patrols and lands without a pilot, over and over. */
export class Sortie {
  phase: Phase = "wait";
  readonly plane: Plane;
  private from: Point;
  private to: Point;
  private heading = 0;
  private length: number;
  private fixes: Fix[] = [];
  constructor(
    model: keyof typeof MODELS,
    [a, b]: [Point, Point],
    private timer: number,
    private height: number,
  ) {
    this.from = a;
    this.to = b;
    this.length = gap(a, b);
    this.heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const position = this.at(MARGIN);
    this.plane = new Plane(
      MODELS[model],
      { position, heading: this.heading },
      elevation(position),
    );
  }
  /** Point of the runway's axis, from the end it takes off from. */
  private at(along: number): Point {
    const [dx, dz] = direction(this.heading);
    return [this.from[0] + dx * along, this.from[1] + dz * along];
  }
  private plan() {
    const end = this.at(this.length + 1800);
    const h = this.height;
    // Wide enough aside for the last bend to end on the axis.
    const back = this.at(-6500);
    const [dx, dz] = direction(this.heading);
    const side =
      (TOWN[0] - this.from[0]) * -dz + (TOWN[1] - this.from[1]) * dx > 0
        ? 1
        : -1;
    const aside = (p: Point, d: number): Point => [
      p[0] - dz * side * d,
      p[1] + dx * side * d,
    ];
    this.fixes = [
      { p: end, height: h * 0.7 },
      { p: TOWN, height: h },
      { p: aside(this.at(this.length / 2), 1900), height: h },
      { p: aside(back, 1500), height: 300 },
    ];
  }
  /** How loud it is, from 0 to 1, for an ear at that height. */
  loudness(ear: Point, height: number): number {
    const f = this.plane.flight;
    const d = Math.hypot(gap(f.position, ear), f.y - height);
    if (d > HEARD) return 0;
    const thrust = this.plane.lit
      ? 1
      : this.phase === "air"
        ? 0.8
        : this.phase === "final" || this.phase === "roll"
          ? 0.5
          : 0.15 * f.rotor;
    return thrust * Math.min(1, LOUD / d) ** 1.3 * (1 - (d / HEARD) ** 2);
  }
  update(dt: number, player: Point, grounded: boolean) {
    const f = this.plane.flight;
    const [dx, dz] = direction(this.heading);
    const x = f.position[0] - this.from[0],
      z = f.position[1] - this.from[1];
    const along = x * dx + z * dz,
      off = x * dz - z * dx;
    const busy = () =>
      grounded && nearestOnLine(player, [this.from, this.to]).distance < 35;
    this.plane.burning = false;
    let goal = this.heading,
      climb = 0;
    if (this.phase === "wait") {
      f.speed = f.turn = 0;
      this.timer -= dt;
      f.rotor = Math.max(0, Math.min(1, 1 - this.timer / 5));
      if (this.timer < 0 && !busy()) this.phase = "roll";
    } else if (this.phase === "roll") {
      this.plane.burning = true;
      f.speed += 7 * dt;
      if (f.speed > LIFTOFF) {
        this.plan();
        this.phase = "air";
      }
    } else if (this.phase === "air") {
      const fix = this.fixes[0];
      const low = f.y - elevation(f.position) < 120;
      this.plane.burning = low || f.speed < CRUISE - 15;
      f.speed = toward(f.speed, CRUISE, 5 * dt);
      if (!low)
        goal = Math.atan2(fix.p[0] - f.position[0], fix.p[1] - f.position[1]);
      climb = Math.max(-9, Math.min(16, (fix.height - f.y) * 0.25));
      // More than the radius of the bend, or it could circle a fix for ever.
      if (gap(fix.p, f.position) < 900) {
        this.fixes.shift();
        if (!this.fixes.length) this.phase = "final";
      }
    } else if (this.phase === "final") {
      f.speed = toward(f.speed, along > -4200 ? LANDING : 100, 4 * dt);
      const aim = this.at(along + 700);
      goal = Math.atan2(aim[0] - f.position[0], aim[1] - f.position[1]);
      const floor = elevation(this.at(0));
      const wanted = floor + Math.max(0, 160 - along) * GLIDE;
      climb = Math.max(-7, Math.min(3, (wanted - f.y) * 0.5));
      const above = f.y - elevation(f.position);
      if (along > -500 && (Math.abs(off) > 14 || above > 60 || busy())) {
        this.plan();
        this.phase = "air";
      } else if (along > 0 && above < 4) {
        climb = -1.2;
        if (above < 0.1) this.phase = "brake";
      }
    } else if (this.phase === "brake") {
      const left = this.length - MARGIN - along;
      // Down to a taxi, then to a halt at the other end.
      f.speed = Math.max(
        Math.min(left > 40 ? 16 : Math.max(1.5, left * 0.4), f.speed),
        f.speed - 5 * dt,
      );
      const aim = this.at(along + 60);
      goal = Math.atan2(aim[0] - f.position[0], aim[1] - f.position[1]);
      if (left < 1) {
        f.speed = 0;
        [this.from, this.to] = [this.to, this.from];
        this.heading += Math.PI;
        this.phase = "turn";
      }
    } else {
      const left = angleDelta(f.heading, this.heading);
      f.heading += toward(0, left, 0.25 * dt);
      if (Math.abs(left) < 0.005) {
        f.heading = this.heading;
        this.timer = 40;
        this.phase = "wait";
      }
    }

    const flying = this.phase === "air" || this.phase === "final";
    if (flying || this.phase === "brake") {
      const bend = Math.max(
        -TURN,
        Math.min(TURN, angleDelta(f.heading, goal) * 0.8),
      );
      f.turn += (-bend - f.turn) * (1 - Math.exp(-2 * dt));
      f.heading -= f.turn * dt;
    }
    const [hx, hz] = direction(f.heading);
    f.position = [
      f.position[0] + hx * f.speed * dt,
      f.position[1] + hz * f.speed * dt,
    ];
    const ground = elevation(f.position);
    if (flying) {
      f.climb += (climb - f.climb) * (1 - Math.exp(-1.5 * dt));
      f.y = Math.max(ground, f.y + f.climb * dt);
    } else {
      f.climb = 0;
      f.y = ground;
    }
    this.plane.settle(f.y - ground, player, dt);
    this.plane.sync(dt);
  }
}

/** The jets of the base that patrol the sky by themselves. */
export class AirPatrol {
  private sorties: Sortie[] = [];
  /** Roar that reaches the player, from 0 to 1. */
  roar = 0;
  /** Metres of the loudest jet above the player. */
  above = 0;
  constructor(private scene: THREE.Scene) {}
  update(dt: number, player: Point, grounded: boolean, height: number) {
    const near = gap(player, RUNWAYS[1].ends[1]) < AWAKE;
    if (near && !this.sorties.length) {
      this.sorties = [
        new Sortie("tornado", RUNWAYS[1].ends, 12, 330),
        new Sortie("f35", RUNWAYS[0].ends, 50, 420),
      ];
      this.scene.add(...this.sorties.map((s) => s.plane.group));
    }
    for (const { plane } of this.sorties)
      if (!near) plane.group.visible = false;
    this.roar = 0;
    if (!near) return;
    for (const s of this.sorties) {
      s.update(dt, player, grounded);
      const loud = s.loudness(player, height);
      if (loud <= this.roar) continue;
      this.roar = loud;
      this.above = s.plane.flight.y - height;
    }
  }
}
