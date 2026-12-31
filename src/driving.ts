import type { Point } from "./geo";

/** People and vehicles are smaller than life, so that the town feels bigger. */
export const SCALE = 0.67;

export type VehicleSpec = {
  name: string;
  length: number;
  width: number;
  /** Full size: the handling does not depend on the scale. */
  wheelbase: number;
  /** m/s */
  maxSpeed: number;
  /** m/s² */
  acceleration: number;
  offRoad: boolean;
};
export type VehicleKind =
  | "utilitaria"
  | "berlina"
  | "furgone"
  | "ape"
  | "trattore"
  | "cannone"
  | "autobus"
  | "jeep";
export const FULL_SIZE: Record<VehicleKind, VehicleSpec> = {
  utilitaria: {
    name: "Utilitaria",
    length: 3.6,
    width: 1.6,
    wheelbase: 2.3,
    maxSpeed: 36,
    acceleration: 7,
    offRoad: false,
  },
  berlina: {
    name: "Berlina",
    length: 4.5,
    width: 1.8,
    wheelbase: 2.8,
    maxSpeed: 46,
    acceleration: 9,
    offRoad: false,
  },
  furgone: {
    name: "Furgone",
    length: 5.2,
    width: 2,
    wheelbase: 3.2,
    maxSpeed: 32,
    acceleration: 5.5,
    offRoad: false,
  },
  ape: {
    name: "Ape",
    length: 2.9,
    width: 1.4,
    wheelbase: 1.9,
    maxSpeed: 17,
    acceleration: 4.5,
    offRoad: false,
  },
  trattore: {
    name: "Trattore",
    length: 3.9,
    width: 2,
    wheelbase: 2.4,
    maxSpeed: 13,
    acceleration: 5,
    offRoad: true,
  },
  cannone: {
    name: "Cannone",
    length: 4.4,
    width: 2.1,
    wheelbase: 1.7,
    maxSpeed: 12,
    acceleration: 5,
    offRoad: true,
  },
  autobus: {
    name: "Autobus",
    length: 10.4,
    width: 2.4,
    wheelbase: 5.2,
    maxSpeed: 24,
    acceleration: 3.5,
    offRoad: false,
  },
  jeep: {
    name: "Jeep",
    length: 4,
    width: 1.8,
    wheelbase: 2.4,
    maxSpeed: 34,
    acceleration: 8,
    offRoad: true,
  },
};
export const SPECS = Object.fromEntries(
  Object.entries(FULL_SIZE).map(([kind, spec]) => [
    kind,
    { ...spec, length: spec.length * SCALE, width: spec.width * SCALE },
  ]),
) as Record<VehicleKind, VehicleSpec>;

/** Headings use direction = (sin h, cos h) on the X/Z ground plane. */
export type Motion = {
  position: Point;
  heading: number;
  /** Direction of travel; lags behind heading while drifting. */
  travel: number;
  speed: number;
  steer: number;
};
export type Controls = { throttle: number; steer: number; handbrake: boolean };

export const direction = (heading: number): Point => [
  Math.sin(heading),
  Math.cos(heading),
];
export const angleDelta = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Points along the body used for collision. */
export function bodyPoints(p: Point, heading: number, length: number): Point[] {
  const [dx, dz] = direction(heading);
  const reach = length / 2 - 0.8 * SCALE;
  const gaps = Math.max(2, Math.ceil(reach));
  return Array.from({ length: gaps + 1 }, (_, i): Point => {
    const o = reach * ((2 * i) / gaps - 1);
    return [p[0] + dx * o, p[1] + dz * o];
  });
}

/** Advances the vehicle and returns the impact speed, or 0 without a crash. */
export function drive(
  m: Motion,
  spec: VehicleSpec,
  input: Controls,
  onRoad: boolean,
  dt: number,
  free: (p: Point, heading: number) => boolean,
): number {
  const limit = spec.maxSpeed * (onRoad || spec.offRoad ? 1 : 0.5);
  const forward = Math.sign(m.speed);
  if (input.handbrake)
    m.speed -= forward * Math.min(Math.abs(m.speed), 11 * dt);
  else if (input.throttle && forward && Math.sign(input.throttle) !== forward)
    m.speed -= forward * Math.min(Math.abs(m.speed), 17 * dt);
  else if (input.throttle > 0)
    m.speed += spec.acceleration * Math.max(0, 1 - m.speed / limit) * dt;
  else if (input.throttle < 0)
    m.speed = Math.max(-7, m.speed - spec.acceleration * 0.7 * dt);
  else m.speed -= forward * Math.min(Math.abs(m.speed), 2.2 * dt);
  if (m.speed > limit) m.speed = Math.max(limit, m.speed - 12 * dt);

  m.steer += (input.steer - m.steer) * (1 - Math.exp(-7 * dt));
  const lock = (0.58 * m.steer) / (1 + Math.abs(m.speed) / 11);
  const turn =
    (m.speed / spec.wheelbase) * Math.tan(lock) * (input.handbrake ? 1.5 : 1);
  const wasFree = free(m.position, m.heading);
  const steps = Math.max(1, Math.ceil((Math.abs(m.speed) * dt) / 0.4));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const heading = m.heading - turn * h;
    const travel =
      m.travel +
      angleDelta(m.travel, heading) *
        (1 - Math.exp(-(input.handbrake ? 2 : 9) * h));
    const [dx, dz] = direction(travel);
    const x = dx * m.speed * h,
      z = dz * m.speed * h;
    const next: Point = [m.position[0] + x, m.position[1] + z];
    // A vehicle that starts embedded must still be able to leave.
    if (!wasFree || free(next, heading)) {
      m.position = next;
      m.heading = heading;
      m.travel = travel;
      continue;
    }
    const impact = Math.abs(m.speed);
    const slideX: Point = [m.position[0] + x, m.position[1]];
    const slideZ: Point = [m.position[0], m.position[1] + z];
    const [major, minor] =
      Math.abs(x) > Math.abs(z) ? [slideX, slideZ] : [slideZ, slideX];
    if (free(major, m.heading)) {
      m.position = major;
      // Scraping along is harmless, running into it at an angle is not.
      const blow = Math.min(Math.abs(x), Math.abs(z)) / h;
      m.speed *= blow > 5 ? 0.6 : 1 - 1.5 * h;
      return blow > 5 ? blow : 0;
    }
    if (free(minor, m.heading)) m.position = minor;
    m.speed *= impact > 4 ? -0.2 : 0;
    m.travel = m.heading;
    return impact;
  }
  return 0;
}
