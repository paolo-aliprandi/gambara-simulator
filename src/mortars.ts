import * as THREE from "three";
import type { Effects } from "./damage";
import type { Point } from "./geo";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { At } from "./street";
import { elevation } from "./terrain";

/** In the yard of the carabinieri station. */
export const MORTARS: Point[] = [
  [-145.2, 227.6],
  [-141.6, 227.4],
];
/** How far from the station a helicopter is shot at. */
export const RANGE = 650;
const HEADING = Math.PI;
const SPEED = 54,
  /** Radians per second: tight turns shake them off. */
  AGILITY = 1,
  LIFE = 14,
  /** Straight up at first, clear of the roofs. */
  CLIMB = 0.9,
  FUSE = 2.8;
/** From the shoulder: faster, but it only goes straight. */
export const ROCKET = 100;
const STEEL = "#46524a",
  DARK = "#2c3030";

/** Part of the scenery: nobody but the carabinieri can use them. */
export function addMortars(at: At, nav: Navigation) {
  for (const p of MORTARS) {
    const m = new Prop(at(p), p, HEADING);
    m.bar([0, 0, -0.35], [0, 0.12, -0.35], 0.6, 0.6, DARK, 10);
    m.bar([0, 0.12, -0.35], [0, 1.75, 0.2], 0.2, 0.2, STEEL, 10);
    m.bar([0, 1.6, 0.15], [0, 1.78, 0.21], 0.25, 0.25, DARK, 10);
    for (const x of [-0.5, 0.5])
      m.bar([x, 0, 0.75], [0, 1.2, 0.05], 0.05, 0.05, DARK, 6);
    m.box(0.95, 0, -0.3, 0.6, 0.4, 0.9, "#5b6b4c");
    nav.addObstacle(p, 0.7);
  }
}

type Missile = {
  mesh: THREE.Mesh;
  way: THREE.Vector3;
  age: number;
  trail: number;
  guided: boolean;
};
const NOSE = new THREE.Vector3(0, 0, 1);

/** What the mortars shoot at the helicopter. */
export class Missiles {
  fired = 0;
  hits = 0;
  private flying: Missile[] = [];
  private clock = 2;
  private geometry: THREE.BufferGeometry;
  private material = new THREE.MeshLambertMaterial({ vertexColors: true });
  constructor(
    private scene: THREE.Scene,
    private nav: Navigation,
    private effects: Effects,
    private onLaunch: (at: THREE.Vector3, guided: boolean) => void,
    /** `hit` when it was the helicopter, rather than something in the way. */
    private onBurst: (at: THREE.Vector3, hit: boolean) => void,
  ) {
    const b = new MeshBuilder();
    b.box(0.3, 0.3, 1.3, 0, -0.15, 0, "#e9e6dd");
    b.box(0.32, 0.32, 0.3, 0, -0.16, 0.65, "#c23b2b");
    b.box(1, 0.05, 0.3, 0, -0.02, -0.5, "#c23b2b");
    b.box(0.05, 1, 0.3, 0, -0.5, -0.5, "#c23b2b");
    this.geometry = b.build();
  }
  /** Where each one is, and which way it goes. */
  get tracks() {
    return this.flying.map(({ mesh, way }) => ({ at: mesh.position, way }));
  }
  get count() {
    return this.flying.length;
  }
  clear() {
    for (const { mesh } of this.flying) this.scene.remove(mesh);
    this.flying = [];
    this.clock = 2;
  }
  private launch() {
    const p = MORTARS[this.fired % MORTARS.length];
    this.start(
      new THREE.Vector3(p[0], elevation(p) + 1.8, p[1]),
      new THREE.Vector3(0, 1, 0),
      true,
    );
  }
  /** Straight along `way`, whatever the helicopter does. */
  rocket(from: THREE.Vector3, way: THREE.Vector3) {
    this.start(from, way.clone(), false);
  }
  private start(from: THREE.Vector3, way: THREE.Vector3, guided: boolean) {
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.position.copy(from);
    if (!guided) mesh.scale.setScalar(0.6);
    this.scene.add(mesh);
    mesh.quaternion.setFromUnitVectors(NOSE, way);
    this.flying.push({ mesh, way, age: 0, trail: 0, guided });
    this.fired++;
    this.effects.smoke(mesh.position, 8, 0.7, ["#ffcf6b", "#d2cfc6"]);
    this.onLaunch(mesh.position, guided);
  }
  /** `target` is the helicopter in flight; `stars` how badly it is wanted. */
  update(dt: number, target: THREE.Vector3 | null, stars: number) {
    const [x, z] = MORTARS[0];
    const seen =
      target && stars && Math.hypot(target.x - x, target.z - z) < RANGE;
    this.clock = seen ? this.clock - dt : Math.max(this.clock, 1.5);
    if (this.clock < 0) {
      this.clock = 6 - stars * 0.7;
      this.launch();
    }
    this.flying = this.flying.filter((m) => {
      m.age += dt;
      m.trail -= dt;
      const at = m.mesh.position;
      if (m.trail < 0) {
        m.trail = 0.06;
        this.effects.smoke(at, 1, 0.35, ["#e9e6dd"]);
      }
      let pace = m.guided ? SPEED : ROCKET;
      if (m.guided && target && m.age > CLIMB) {
        const aim = target.clone().sub(at).normalize();
        const off = m.way.angleTo(aim);
        // Slower in a bend, or it would circle a hovering target forever.
        pace *= 0.3 + 0.7 * Math.max(0, Math.cos(off));
        if (off > 1e-3) {
          const axis = m.way.clone().cross(aim);
          if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
          m.way.applyAxisAngle(axis.normalize(), Math.min(off, AGILITY * dt));
        }
        m.mesh.quaternion.setFromUnitVectors(NOSE, m.way);
      }
      const steps = Math.ceil((pace * dt) / 0.6) || 1;
      for (let k = 0; k < steps; k++) {
        at.addScaledVector(m.way, (pace * dt) / steps);
        const hit = !!target && at.distanceTo(target) < FUSE;
        const p: Point = [at.x, at.z];
        const grounded =
          m.age > 0.3 && at.y < elevation(p, at.y) + this.nav.heightAt(p);
        if (!hit && !grounded && m.age < LIFE) continue;
        if (hit) this.hits++;
        this.scene.remove(m.mesh);
        this.onBurst(at, hit);
        return false;
      }
      return true;
    });
  }
}
