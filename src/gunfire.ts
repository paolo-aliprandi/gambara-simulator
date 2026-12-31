import * as THREE from "three";
import type { Point } from "./geo";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";

/** Slow enough to be seen, and dodged. */
export const BULLET = 62;
const LIFE = 1.5;
const NOSE = new THREE.Vector3(0, 0, 1);

/** Nothing but air between two points: no house, no rise in the ground. */
export function clearShot(
  nav: Navigation,
  from: THREE.Vector3,
  to: THREE.Vector3,
): boolean {
  const steps = Math.ceil(from.distanceTo(to) / 1.5);
  for (let k = 1; k < steps; k++) {
    const at = from.clone().lerp(to, k / steps);
    const p: Point = [at.x, at.z];
    if (at.y < elevation(p, at.y) + nav.heightAt(p)) return false;
  }
  return true;
}

/** Tracers in the air. */
export class Gunfire {
  fired = 0;
  hits = 0;
  private flying: { mesh: THREE.Mesh; way: THREE.Vector3; age: number }[] = [];
  private geometry = new THREE.BoxGeometry(0.07, 0.07, 0.9);
  private material = new THREE.MeshBasicMaterial({ color: "#ffe08a" });
  constructor(
    private scene: THREE.Scene,
    private nav: Navigation,
    /** `hit` when it got the player, rather than something in the way. */
    private onImpact: (
      at: THREE.Vector3,
      way: THREE.Vector3,
      hit: boolean,
    ) => void,
    private speed = BULLET,
  ) {}
  clear() {
    for (const { mesh } of this.flying) this.scene.remove(mesh);
    this.flying = [];
  }
  shoot(from: THREE.Vector3, way: THREE.Vector3) {
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(NOSE, way);
    this.scene.add(mesh);
    this.flying.push({ mesh, way: way.clone(), age: 0 });
    this.fired++;
  }
  update(
    dt: number,
    touches: (at: THREE.Vector3, way: THREE.Vector3) => boolean,
  ) {
    const steps = Math.max(1, Math.ceil((this.speed * dt) / 0.4));
    const over: { at: THREE.Vector3; way: THREE.Vector3; hit: boolean }[] = [];
    this.flying = this.flying.filter((b) => {
      b.age += dt;
      const at = b.mesh.position;
      for (let k = 0; k < steps; k++) {
        at.addScaledVector(b.way, (this.speed * dt) / steps);
        const p: Point = [at.x, at.z];
        const hit = touches(at, b.way);
        if (!hit && at.y > elevation(p, at.y) + this.nav.heightAt(p)) continue;
        if (hit) this.hits++;
        over.push({ at, way: b.way, hit });
        this.scene.remove(b.mesh);
        return false;
      }
      if (b.age < LIFE) return true;
      this.scene.remove(b.mesh);
      return false;
    });
    // Afterwards, as a hit may well clear all the others.
    for (const { at, way, hit } of over) this.onImpact(at, way, hit);
  }
}
