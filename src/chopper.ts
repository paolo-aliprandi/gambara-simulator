import * as THREE from "three";
import { angleDelta, direction } from "./driving";
import type { Point } from "./geo";
import { Helicopter } from "./helicopter";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";
import type { Threat } from "./traffic";

/** Metres it keeps from the player: around, above, and before it is gone. */
const ORBIT = 26,
  ABOVE = 22,
  GONE = 260;
/** In metres per second. */
const PACE = 44,
  RISE = 13;

/** The helicopter of the carabinieri, circling around the player. */
export class Chopper {
  readonly heli = new Helicopter({ position: [0, 0], heading: 0 }, 0, {
    hull: "#1c2c52",
    trim: "#eeeae0",
  });
  /** Before the next burst, and what is left of this one. */
  trigger = 2;
  rounds = 0;
  active = false;
  private velocity: Point = [0, 0];
  constructor(
    private scene: THREE.Scene,
    private nav: Navigation,
  ) {}
  get muzzle() {
    const { position: p, heading, y } = this.heli.flight;
    const [x, z] = direction(heading);
    return new THREE.Vector3(p[0] + x * 2.4, y + 0.6, p[1] + z * 2.4);
  }
  /** Arrives from the side of `from`, already in the air. */
  call(player: Point, from: Point) {
    const angle = Math.atan2(from[0] - player[0], from[1] - player[1]);
    const [x, z] = direction(angle);
    const p: Point = [player[0] + x * 220, player[1] + z * 220];
    Object.assign(this.heli.flight, {
      position: p,
      y: this.clearance(p) + 25,
      heading: angle + Math.PI,
      rotor: 1,
    });
    this.velocity = [0, 0];
    this.trigger = 2;
    this.rounds = 0;
    this.active = true;
    this.scene.add(this.heli.group);
  }
  clear() {
    this.active = false;
    this.scene.remove(this.heli.group);
  }
  private clearance(p: Point) {
    return elevation(p) + this.nav.heightAt(p);
  }
  update(dt: number, player: Threat, leaving: boolean) {
    const f = this.heli.flight;
    const [px, pz] = player.position;
    const dx = f.position[0] - px,
      dz = f.position[1] - pz;
    const away = Math.hypot(dx, dz);
    if (leaving && away > GONE) return this.clear();
    const bearing = Math.atan2(dx, dz) + (leaving ? 0 : 0.4);
    const reach = leaving ? GONE + 60 : ORBIT;
    const [ox, oz] = direction(bearing);
    let vx = px + ox * reach - f.position[0],
      vz = pz + oz * reach - f.position[1];
    const pace = Math.min(PACE, Math.hypot(vx, vz) * 1.2);
    const scale = pace / (Math.hypot(vx, vz) || 1);
    const ease = 1 - Math.exp(-1.8 * dt);
    vx = this.velocity[0] += (vx * scale - this.velocity[0]) * ease;
    vz = this.velocity[1] += (vz * scale - this.velocity[1]) * ease;
    f.position = [f.position[0] + vx * dt, f.position[1] + vz * dt];

    // High enough for whatever it is about to fly over.
    let roof = -Infinity;
    for (let t = 0; t <= 2; t += 0.1)
      roof = Math.max(
        roof,
        this.clearance([f.position[0] + vx * t, f.position[1] + vz * t]),
      );
    const level = Math.max(
      roof + 8,
      elevation(player.position) + ABOVE,
      player.aim ? player.aim.y + 5 : 0,
    );
    f.climb = THREE.MathUtils.clamp((level - f.y) * 1.5, -RISE, RISE);
    f.y = Math.max(this.clearance(f.position) + 1, f.y + f.climb * dt);

    const to = leaving || away > 90 ? Math.atan2(vx, vz) : Math.atan2(-dx, -dz);
    const turn = angleDelta(f.heading, to) * (1 - Math.exp(-3 * dt));
    f.heading += turn;
    const [hx, hz] = direction(f.heading);
    f.speed = vx * hx + vz * hz;
    f.turn = dt ? THREE.MathUtils.clamp(-turn / dt, -1.2, 1.2) : 0;
    this.heli.sync(dt);
  }
}
