import * as THREE from "three";
import { angleDelta, direction, SCALE } from "./driving";
import type { Point } from "./geo";
import { MeshBuilder } from "./mesh";

export type Flight = {
  position: Point;
  /** Height of the skids, on the scale of `elevation`. */
  y: number;
  heading: number;
  speed: number;
  climb: number;
  turn: number;
  /** 0 still, 1 fast enough to fly. */
  rotor: number;
};
export type Stick = {
  throttle: number;
  steer: number;
  lift: number;
  /** Shot down: nothing holds it up any more. */
  falling?: boolean;
};
/** Metres per second squared, a little more than gravity, and the limit. */
const PLUNGE = 17,
  TERMINAL = 65;
/** Metres above the level of the town. */
const CEILING = 160;
/** 170 km/h. */
export const TOP = 170 / 3.6;

/**
 * Advances the helicopter over `floor`, the height it can rest on at a point,
 * infinite where it may not go. Returns the speed of a crash, or 0.
 */
export function fly(
  f: Flight,
  stick: Stick,
  dt: number,
  floor: (p: Point) => number,
): number {
  f.rotor = Math.min(1, f.rotor + dt / 1.6);
  const lift = f.rotor < 1 ? 0 : stick.lift;
  if (stick.falling)
    f.climb = Math.max(-TERMINAL, Math.min(0, f.climb) - PLUNGE * dt);
  else
    f.climb += (lift * (lift > 0 ? 9 : 7) - f.climb) * (1 - Math.exp(-3 * dt));
  const landed = f.y <= floor(f.position) + 0.02 && lift <= 0;
  if (landed) f.speed = f.turn = f.climb = 0;
  else {
    const top = stick.throttle > 0 ? TOP : 9;
    f.speed +=
      (stick.throttle * top - f.speed) *
      (1 - Math.exp(-(stick.throttle ? 0.8 : 1.3) * dt));
    f.turn += (stick.steer * 1.25 - f.turn) * (1 - Math.exp(-4 * dt));
    f.heading -= f.turn * dt;
  }
  let impact = 0;
  const [dx, dz] = direction(f.heading);
  const steps = Math.max(1, Math.ceil((Math.abs(f.speed) * dt) / 0.4));
  for (let i = 0; i < steps; i++) {
    const step = (f.speed * dt) / steps;
    const next: Point = [f.position[0] + dx * step, f.position[1] + dz * step];
    // Skimming over uneven ground lifts it, anything taller stops it.
    if (floor(next) > f.y + 0.3) {
      impact = Math.abs(f.speed);
      f.speed *= -0.25;
      break;
    }
    f.position = next;
  }
  f.y = Math.max(floor(f.position), Math.min(CEILING, f.y + f.climb * dt));
  return impact;
}

const GLASS = "#33505c",
  DARK = "#2c3030";
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
function mesh(build: (b: MeshBuilder) => void) {
  const b = new MeshBuilder();
  build(b);
  const result = new THREE.Mesh(b.build(), material);
  result.castShadow = result.receiveShadow = true;
  return result;
}

/** Light helicopter, about nine metres long before it is scaled. */
export class Helicopter {
  readonly group = new THREE.Group();
  readonly flight: Flight;
  private body: THREE.Group;
  private mast: THREE.Object3D;
  private tail: THREE.Object3D;
  private lean = 0;
  /** From 0, intact, to 1, falling out of the sky. */
  damage = 0;
  /** Share of the tank left. */
  fuel = 1;
  /** Going to the bottom, with nobody on board. */
  sinking = false;
  constructor(
    readonly home: { position: Point; heading: number },
    ground: number,
    paint = { hull: "#b8322a", trim: "#eeeae0" },
  ) {
    const RED = paint.hull,
      WHITE = paint.trim;
    this.flight = {
      ...home,
      position: [...home.position],
      y: ground,
      speed: 0,
      climb: 0,
      turn: 0,
      rotor: 0,
    };
    const hull = mesh((b) => {
      b.box(1.7, 0.75, 3.2, 0, 0.62, 0.35, RED, 0.12);
      b.box(1.72, 0.16, 3.0, 0, 0.98, 0.35, WHITE, 0.02);
      b.box(1.6, 0.85, 1.75, 0, 1.35, 1.05, GLASS, 0.5);
      b.box(1.5, 0.95, 1.5, 0, 1.35, -0.5, RED, 0.3);
      b.box(1.1, 0.1, 1.5, 0, 2.18, 0.95, RED);
      b.box(1.3, 0.4, 0.7, 0, 0.66, 2.1, GLASS, 0.22);
      for (const x of [-0.74, 0.74])
        b.box(0.07, 0.85, 0.12, x * 0.97, 1.35, 0.95, RED, 0.02);
      b.box(0.75, 0.45, 1.5, 0, 2.2, -0.35, WHITE, 0.2);
      b.box(0.16, 0.5, 0.16, 0, 2.6, -0.1, DARK);
      // Tail boom in three lengths, thinning out.
      b.box(0.62, 0.55, 1.6, 0, 1.42, -1.9, RED);
      b.box(0.46, 0.42, 1.6, 0, 1.52, -3.4, WHITE);
      b.box(0.32, 0.32, 1.4, 0, 1.6, -4.8, RED);
      b.box(0.1, 1.25, 0.65, 0, 1.45, -5.35, RED, 0, 0.3);
      b.box(1.7, 0.07, 0.42, 0, 1.7, -4.5, WHITE);
      for (const s of [-1, 1]) {
        b.box(0.11, 0.11, 3.5, s * 0.95, 0, 0.3, DARK);
        for (const z of [-0.6, 1.2])
          b.box(0.09, 0.62, 0.09, s * 0.82, 0.08, z, DARK);
      }
      b.box(0.24, 0.12, 0.1, 0, 0.62, 2.02, "#fff3cc");
    });
    this.mast = mesh((b) => {
      b.box(0.34, 0.16, 0.34, 0, 0, 0, DARK);
      b.box(0.24, 0.05, 8.6, 0, 0.12, 0, "#3a3f3e");
      b.box(8.6, 0.05, 0.24, 0, 0.12, 0, "#3a3f3e");
    });
    this.mast.position.set(0, 3.05, -0.1);
    this.tail = mesh((b) => {
      b.box(0.05, 1.5, 0.13, 0, -0.75, 0, DARK);
      b.box(0.05, 0.13, 1.5, 0, -0.065, 0, DARK);
    });
    this.tail.position.set(0.24, 1.85, -5.45);
    this.body = new THREE.Group();
    this.body.add(hull, this.mast, this.tail);
    this.group.add(this.body);
    this.group.scale.setScalar(SCALE);
    this.group.rotation.order = "YXZ";
    this.sync(0);
  }
  distance(p: Point): number {
    if (this.sinking) return Infinity;
    const { position: q, heading } = this.flight;
    const [dx, dz] = direction(heading);
    const x = p[0] - q[0],
      z = p[1] - q[1];
    const along = dx * x + dz * z,
      side = Math.abs(dx * z - dz * x);
    // Cabin and skids; people walk under the tail boom.
    return Math.hypot(
      Math.max(0, side - 0.7),
      Math.max(0, along - 1.4, -1.1 - along),
    );
  }
  /** Hit by a missile: it lurches and loses height. */
  jolt() {
    this.damage = Math.min(1, this.damage + 0.34);
    this.flight.speed *= 0.5;
    this.flight.climb -= 5;
    this.flight.turn += Math.random() < 0.5 ? 2 : -2;
  }
  get failed() {
    return this.damage >= 1;
  }
  reset(ground: number) {
    this.damage = 0;
    this.fuel = 1;
    this.sinking = false;
    Object.assign(this.flight, this.home, {
      position: [...this.home.position],
      y: ground,
      speed: 0,
      climb: 0,
      turn: 0,
      rotor: 0,
    });
    this.sync(0);
  }
  sync(dt: number) {
    const f = this.flight;
    this.group.position.set(f.position[0], f.y, f.position[1]);
    this.group.rotation.y = f.heading;
    const ease = 1 - Math.exp(-4 * dt);
    this.lean += angleDelta(this.lean, f.speed * 0.009) * ease;
    this.body.rotation.x = this.lean;
    this.body.rotation.z = f.turn * Math.min(1, Math.abs(f.speed) / 20) * 0.22;
    this.mast.rotation.y += f.rotor ** 2 * dt * 31;
    this.tail.rotation.x += f.rotor ** 2 * dt * 47;
  }
}
