import type { VehicleKind } from "./driving";
import { nearestOnLine, type Point } from "./geo";

/** Euros per litre. */
export const PRICE = 1.85;
/** How many times faster than for real a tank runs down. */
const HURRY = 35;
const tankFor = (litres: number, per100: number) => ({
  litres,
  /** Metres on a full tank. */
  range: ((litres / per100) * 100000) / HURRY,
});
/** Litres on board and litres per 100 km of each model. */
const TANKS: Partial<Record<VehicleKind, ReturnType<typeof tankFor>>> = {
  utilitaria: tankFor(38, 5.2),
  berlina: tankFor(55, 7),
  furgone: tankFor(70, 10.5),
  ape: tankFor(11, 4),
  trattore: tankFor(80, 32),
  autobus: tankFor(200, 34),
  jeep: tankFor(75, 13),
};
export const tankOf = (kind: VehicleKind) => TANKS[kind] ?? null;
/** The helicopter burns by the second, even when it hovers. */
export const HELI_TANK = { litres: 120, seconds: 420 };

/** Share of the tank burnt by a car. */
export function burnt(
  tank: { range: number },
  metres: number,
  throttle: boolean,
  dt: number,
): number {
  // Standing still with the engine on counts as 5 m/s.
  return (metres * (throttle ? 1 : 0.5) + 5 * dt) / tank.range;
}
/** Share of the tank burnt by whatever flies. */
export function burntFlying(
  tank: { seconds: number },
  airborne: boolean,
  effort: number,
  dt: number,
) {
  return (
    ((airborne ? 0.6 + 0.4 * Math.min(1, effort) : 0.15) * dt) / tank.seconds
  );
}
/** What the money at hand buys, in whole euros; null when it is full. */
export function quote(litres: number, share: number, money: number) {
  const full = Math.floor((1 - share) * litres * PRICE);
  if (full < 1) return null;
  const cost = Math.min(full, Math.floor(money));
  return {
    cost,
    full: cost === full,
    share: cost === full ? 1 : share + cost / PRICE / litres,
  };
}

/** Fuel left in the pumps; a spent pump cannot explode again before reload. */
export class FuelPumps {
  private pumps: { point: Point; spent: boolean }[] = [];

  add(point: Point) {
    this.pumps.push({ point, spent: false });
  }

  /** Metres to the closest pump still in one piece. */
  nearest(distance: (p: Point) => number): number {
    let best = Infinity;
    for (const { point, spent } of this.pumps)
      if (!spent) best = Math.min(best, distance(point));
    return best;
  }
  /** One point for each filling station. */
  stations(): Point[] {
    const found: Point[] = [];
    for (const { point: p, spent } of this.pumps)
      if (
        !spent &&
        found.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 30)
      )
        found.push(p);
    return found;
  }

  strike(body: Point[], width: number, impact: number): Point[] {
    if (impact < 7) return [];
    const hit: Point[] = [];
    for (const pump of this.pumps) {
      if (
        pump.spent ||
        nearestOnLine(pump.point, body).distance > width / 2 + 0.55 + 0.12
      )
        continue;
      pump.spent = true;
      hit.push(pump.point);
    }
    return hit;
  }
}
