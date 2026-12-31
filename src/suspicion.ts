/** Seconds in the air base before the alarm: watched by a soldier, or not. */
const WATCHED = 40,
  ALONE = 150,
  /** Seconds after which they have forgotten whoever left. */
  FORGET = 60;
/** How much sooner it comes for whoever walks about with a weapon. */
const ARMED = 6;
const WARNING = 0.55;

/** What the soldiers make of somebody who hangs about in their base. */
export class Suspicion {
  level = 0;
  update(
    dt: number,
    { inside, seen, armed }: { inside: boolean; seen: boolean; armed: boolean },
  ): "warning" | "alarm" | null {
    const was = this.level;
    if (!inside) this.level = Math.max(0, was - dt / FORGET);
    else
      this.level +=
        (dt / (seen ? WATCHED : ALONE)) * (seen && armed ? ARMED : 1);
    if (this.level >= 1) {
      this.level = 0;
      return "alarm";
    }
    return was < WARNING && this.level >= WARNING ? "warning" : null;
  }
}
