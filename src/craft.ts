import * as THREE from "three";
import { direction } from "./driving";
import type { Point } from "./geo";

export type Flight = {
  position: Point;
  /** Height of the skids or of the wheels, on the scale of `elevation`. */
  y: number;
  heading: number;
  speed: number;
  climb: number;
  turn: number;
  /** Rotor or engines: 0 still, 1 fast enough to fly. */
  rotor: number;
  /** Jets: it took off by itself and has not landed yet. */
  free?: boolean;
  /** Jets: flaps and airbrakes, from 0, closed, to 1, wide open. */
  flaps?: number;
};
export type Stick = {
  throttle: number;
  steer: number;
  lift: number;
  /** Jets: airbrakes, flaps and all the wheel brakes. */
  brake?: boolean;
  /** Shot down: nothing holds it up any more. */
  falling?: boolean;
  /** Tank empty: a jet can only glide. */
  dry?: boolean;
};
type Home = { position: Point; heading: number };

/** Whatever flies with the player on board. */
export abstract class Craft {
  abstract readonly name: string;
  abstract readonly tank: { litres: number; seconds: number };
  /** Half width and ends of what people bump into, in metres. */
  protected abstract readonly hull: [side: number, front: number, back: number];
  readonly group = new THREE.Group();
  readonly flight: Flight;
  /** From 0, intact, to 1, falling out of the sky. */
  damage = 0;
  /** Share of the tank left. */
  fuel = 1;
  /** Left in flight by its pilot. */
  adrift = false;
  /** Going to the bottom, with nobody on board. */
  sinking = false;
  constructor(
    readonly home: Home,
    ground: number,
  ) {
    this.flight = {
      ...home,
      position: [...home.position],
      y: ground,
      speed: 0,
      climb: 0,
      turn: 0,
      rotor: 0,
    };
  }
  abstract sync(dt: number): void;
  distance(p: Point): number {
    if (this.sinking || this.adrift) return Infinity;
    const { position: q, heading } = this.flight;
    const [dx, dz] = direction(heading);
    const x = p[0] - q[0],
      z = p[1] - q[1];
    const along = dx * x + dz * z,
      side = Math.abs(dx * z - dz * x);
    const [half, front, back] = this.hull;
    return Math.hypot(
      Math.max(0, side - half),
      Math.max(0, along - front, -back - along),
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
    this.sinking = this.adrift = false;
    Object.assign(this.flight, this.home, {
      position: [...this.home.position],
      y: ground,
      speed: 0,
      climb: 0,
      turn: 0,
      rotor: 0,
      flaps: 0,
    });
    this.sync(0);
  }
}
