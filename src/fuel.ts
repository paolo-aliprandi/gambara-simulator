import { nearestOnLine, type Point } from "./geo";

/** Fuel left in the pumps; a spent pump cannot explode again before reload. */
export class FuelPumps {
  private pumps: { point: Point; spent: boolean }[] = [];

  add(point: Point) {
    this.pumps.push({ point, spent: false });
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
