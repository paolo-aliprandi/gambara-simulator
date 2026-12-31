import * as THREE from "three";
import { Craft, type Flight, type Stick } from "./craft";
import { direction, SCALE } from "./driving";
import type { Point } from "./geo";
import { f35, tornado, type Airframe, type Panel } from "./plane-models";

type Limits = {
  /** Metres per second with the afterburner on. */
  top: number;
};
/** 220 km/h: slower than this the wheels do not leave the runway. */
export const ROTATE = 220 / 3.6;
/** 200 km/h: slower than this the afterburner stays off. */
export const AFTERBURNER = 200 / 3.6;
/** Below this, in the air, the wings hold nothing up. */
export const STALL = 52;
/** Same with the flaps wide open. */
export const FLAPS_STALL = 36;
/** What it slows down to when coming in to land. */
const APPROACH = 58;
const FLAPS_APPROACH = 41;
/** Metres per second, every second, with the brakes on. */
const AIRBRAKE = 18;
const WHEEL_BRAKE = 24;
/** 80 km/h: no faster than this on wheels, away from the runways. */
export const TAXI = 80 / 3.6;
/** Metres per second: touching down any harder breaks it. */
export const HARD = 8;
const CEILING = 650;

/**
 * Advances a jet over `floor`, the height its wheels can rest on at a point.
 * It leaves the ground only where `runway` says so.
 * Returns the speed of a crash, or 0.
 */
export function flyJet(
  f: Flight,
  stick: Stick,
  dt: number,
  floor: (p: Point) => number,
  { top }: Limits,
  runway: (p: Point) => boolean = () => true,
): number {
  const power = stick.dry || stick.falling ? 0 : 1;
  f.rotor += Math.max(-dt / 5, Math.min(dt / 2.5, power - f.rotor));
  const { throttle, steer } = stick;
  let above = f.y - floor(f.position);
  let grounded = above <= 0.02 && f.climb <= 0;
  if (
    grounded &&
    stick.lift > 0 &&
    !stick.brake &&
    f.speed >= ROTATE &&
    f.rotor > 0.5 &&
    runway(f.position)
  ) {
    grounded = false;
    f.free = true;
    f.climb = 2;
  }
  const v = Math.abs(f.speed);
  const brake = !!stick.brake && !stick.falling;
  // Closed too early, in flight, the flaps would drop it out of the sky.
  const open = brake || (!grounded && !!f.flaps && v < STALL + 6);
  f.flaps = Math.max(
    0,
    Math.min(1, (f.flaps ?? 0) + (open ? dt / 0.7 : -dt / 1.2)),
  );
  const stall = STALL + (FLAPS_STALL - STALL) * f.flaps;
  const smooth = (rate: number) => 1 - Math.exp(-rate * dt);
  if (grounded) {
    f.free = false;
    f.climb = 0;
    const top = runway(f.position) ? 95 : TAXI;
    if (v > top)
      // Soft ground holds the wheels back.
      f.speed = Math.sign(f.speed) * Math.max(top, v - 25 * dt);
    else if (brake)
      f.speed -= Math.sign(f.speed) * Math.min(v, WHEEL_BRAKE * dt);
    else if (throttle > 0 && power)
      f.speed = Math.min(top, f.speed + 8 * f.rotor * dt);
    else if (throttle < 0 && f.speed <= 0 && power)
      // Pushed back by the tug, so that nobody stays stuck against a wall.
      f.speed = Math.max(-2.5, f.speed - 2 * dt);
    else {
      const drag = (throttle < 0 ? 9 : 2) * dt;
      f.speed -= Math.sign(f.speed) * Math.min(v, drag);
    }
    const wheel =
      (steer * Math.sign(f.speed) * Math.min(1, v / 4) * 0.9) / (1 + v / 25);
    f.turn += (wheel - f.turn) * smooth(6);
  } else if (stick.falling) {
    f.climb = Math.max(-75, Math.min(0, f.climb) - 17 * dt);
    f.turn += (steer - f.turn) * smooth(1);
  } else {
    const wanted = !power
      ? APPROACH + 4
      : throttle > 0
        ? top
        : throttle < 0
          ? APPROACH
          : top * 0.5;
    if (brake)
      f.speed +=
        Math.max(-AIRBRAKE * f.flaps, Math.min(4, FLAPS_APPROACH - f.speed)) *
        dt;
    else f.speed += (wanted - f.speed) * smooth(wanted > f.speed ? 0.13 : 0.28);
    f.turn +=
      (steer * Math.min(0.75, 90 / Math.max(1, v)) - f.turn) * smooth(3);
    let climb: number;
    if (f.speed < stall) {
      climb = -14;
      f.speed += 5 * dt;
    } else {
      // Thrown up by a bump, it has not taken off.
      climb = (f.free ? stick.lift : -1) * Math.min(60, f.speed * 0.4);
      if (!power) climb = Math.min(climb, -6);
      climb = Math.min(climb, Math.max(0, CEILING - f.y));
      // Levels out by itself close to the ground.
      if (climb < 0) climb = Math.max(climb, -1.5 - above * 0.6);
    }
    f.climb += (climb - f.climb) * smooth(climb > f.climb ? 3.5 : 2);
  }
  f.heading -= f.turn * dt;

  const [dx, dz] = direction(f.heading);
  const steps = Math.max(1, Math.ceil((Math.abs(f.speed) * dt) / 0.8));
  let below = f.y - above;
  for (let i = 0; i < steps; i++) {
    const step = (f.speed * dt) / steps;
    const next: Point = [f.position[0] + dx * step, f.position[1] + dz * step];
    const under = floor(next);
    if (under > f.y + 0.35) {
      const impact = Math.abs(f.speed);
      f.speed = 0;
      return impact;
    }
    // Wheels follow the ground up and down, but not off a ledge.
    if (grounded && f.y - under < 0.5) f.y = under;
    else f.y = Math.max(f.y, under);
    f.position = next;
    below = under;
  }
  f.y += f.climb * dt;
  above = f.y - below;
  if (above > 0 || grounded) return 0;
  const hit = -f.climb;
  f.y = below;
  f.climb = 0;
  return hit > HARD ? hit : 0;
}

type Model = Limits & {
  name: string;
  tank: { litres: number; seconds: number };
  build: () => Airframe;
  /** Main wheels: how far sideways and forwards. */
  wheels: [side: number, along: number];
};
export const MODELS = {
  tornado: {
    name: "Tornado",
    top: 800 / 3.6,
    tank: { litres: 5800, seconds: 480 },
    build: () => tornado(),
    wheels: [1.4, -1.3],
  },
  devils: {
    name: "Tornado dei Diavoli Rossi",
    top: 800 / 3.6,
    tank: { litres: 5800, seconds: 480 },
    build: () => tornado(true),
    wheels: [1.4, -1.3],
  },
  f35: {
    name: "F-35A",
    top: 950 / 3.6,
    tank: { litres: 8300, seconds: 540 },
    build: f35,
    wheels: [1.65, -0.9],
  },
} satisfies Record<string, Model>;
const frames = new Map<Model, Airframe>();

/** Height of the axis it rolls around, before scaling. */
const AXIS = 2.2;
/** Metres beyond which it is a dot not worth drawing. */
const VISIBLE = 2500;

export class Plane extends Craft {
  readonly name: string;
  readonly tank: Model["tank"];
  protected readonly hull: [number, number, number] = [0.75, 5.3, 4.9];
  private body = new THREE.Group();
  private gear: THREE.Object3D;
  private wings: THREE.Object3D[];
  private flame: THREE.Object3D;
  private glow: THREE.Object3D;
  private panels: { mesh: THREE.Object3D; panel: Panel }[];
  /** 0 on its wheels, 1 with the undercarriage away. */
  private tucked = 0;
  /** Set by the pilot: full throttle. */
  burning = false;
  constructor(
    readonly model: Model,
    home: { position: Point; heading: number },
    ground: number,
  ) {
    super(home, ground);
    this.name = model.name;
    this.tank = model.tank;
    let frame = frames.get(model);
    if (!frame) frames.set(model, (frame = model.build()));
    const part = (g: THREE.BufferGeometry, m: THREE.Material, solid = true) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = mesh.receiveShadow = solid;
      return mesh;
    };
    const inner = new THREE.Group();
    inner.position.y = -AXIS;
    this.gear = part(frame.gear, frame.skin);
    this.flame = part(frame.flame, frame.fire, false);
    this.flame.visible = false;
    this.glow = part(frame.glow, frame.ember, false);
    this.glow.visible = false;
    this.wings = (frame.wings ?? []).map(({ geometry, pivot }) => {
      const wing = part(geometry, frame.skin);
      wing.position.set(...pivot);
      return wing;
    });
    this.panels = frame.panels.map((panel) => {
      const mesh = part(panel.geometry, frame.skin);
      mesh.visible = false;
      (panel.wing === undefined ? inner : this.wings[panel.wing]).add(mesh);
      return { mesh, panel };
    });
    inner.add(
      part(frame.body, frame.skin),
      this.gear,
      this.flame,
      this.glow,
      ...(frame.tail
        ? [part(frame.tail.geometry, frame.tail.material, false)]
        : []),
      ...this.wings,
    );
    this.body.position.y = AXIS;
    this.body.add(inner);
    this.group.add(this.body);
    this.group.scale.setScalar(SCALE);
    this.body.rotation.order = "XZY";
    this.sync(0);
  }
  /** Whether the afterburner is on. */
  get lit() {
    const { speed, rotor } = this.flight;
    return this.burning && speed > AFTERBURNER && rotor > 0.8;
  }
  /** Where the main wheels touch the ground. */
  get wheels(): Point[] {
    const { position, heading } = this.flight;
    const [dx, dz] = direction(heading);
    const [side, along] = this.model.wheels.map((v) => v * SCALE);
    return [side, -side].map((s) => [
      position[0] + dx * along + dz * s,
      position[1] + dz * along - dx * s,
    ]);
  }
  /** Radians, nose up. */
  get pitch() {
    const { climb, speed, rotor } = this.flight;
    if (!this.tucked && !climb) return 0;
    const slow = Math.max(0, 1 - (speed - STALL) / 60) * 0.12 * rotor;
    return Math.atan2(climb, Math.max(40, speed)) * 0.9 + slow;
  }
  /** Radians, right wing down. */
  get bank() {
    const { turn, speed } = this.flight;
    if (!this.tucked) return 0;
    return (turn / Math.min(0.75, 90 / Math.max(1, speed))) * 1.15;
  }
  /** Tells how far the wheels are from the ground, and what can be seen. */
  settle(above: number, eye: Point, dt: number) {
    const f = this.flight;
    const up = above > 14 && f.speed > ROTATE + 8 ? 1 : 0;
    this.tucked =
      above < 0.1 ? 0 : Math.max(0.01, this.tucked + (up ? dt : -dt));
    this.tucked = Math.min(1, this.tucked);
    this.group.visible =
      Math.hypot(f.position[0] - eye[0], f.position[1] - eye[1]) < VISIBLE;
  }
  sync(dt: number) {
    const f = this.flight;
    this.group.position.set(f.position[0], f.y, f.position[1]);
    this.group.rotation.y = f.heading;
    const ease = dt ? 1 - Math.exp(-5 * dt) : 1;
    this.body.rotation.x += (-this.pitch - this.body.rotation.x) * ease;
    this.body.rotation.z += (this.bank - this.body.rotation.z) * ease;
    this.gear.visible = this.tucked < 1;
    this.gear.scale.y = 1 - this.tucked * 0.7;
    this.gear.position.y = this.tucked * 1.4;
    // Swept back as it gets faster: 25 degrees to 67.
    const sweep = Math.max(0, Math.min(1, (f.speed - 110) / 90)) * 0.73;
    this.wings.forEach((w, i) => (w.rotation.y = i ? -sweep : sweep));
    const flaps = f.flaps ?? 0;
    for (const { mesh, panel } of this.panels) {
      mesh.visible = flaps > 0;
      mesh.position.set(...panel.hinge);
      mesh.position.z -= panel.slide * flaps;
      mesh.quaternion.setFromAxisAngle(panel.axis, panel.angle * flaps);
    }
    this.glow.visible = this.tucked > 0 && f.rotor > 0.3;
    this.flame.visible = this.lit;
    if (this.flame.visible)
      this.flame.scale.setScalar(0.9 + Math.random() * 0.2);
  }
}
