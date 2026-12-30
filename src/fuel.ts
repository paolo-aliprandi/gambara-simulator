import type { VehicleKind } from "./driving";
import { nearestOnLine, type Point } from "./geo";

/** Euros per litre. */
export const PRICE = 1.85;
/** Litres on board and metres they last, much fewer than for real. */
const TANKS: Partial<Record<VehicleKind, { litres: number; range: number }>> = {
  utilitaria: { litres: 40, range: 18000 },
  berlina: { litres: 55, range: 18000 },
  furgone: { litres: 70, range: 16000 },
  ape: { litres: 12, range: 12000 },
  trattore: { litres: 80, range: 12000 },
  autobus: { litres: 200, range: 20000 },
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
  return (metres / tank.range) * (throttle ? 1 : 0.5) + dt / 3600;
}
/** Share of the tank burnt by the helicopter. */
export function burntFlying(airborne: boolean, effort: number, dt: number) {
  return (
    ((airborne ? 0.6 + 0.4 * Math.min(1, effort) : 0.15) * dt) /
    HELI_TANK.seconds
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
