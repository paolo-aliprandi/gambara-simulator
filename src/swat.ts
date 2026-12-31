import * as THREE from "three";
import { createPerson, say, sentryLook, swatLook, tumble } from "./actors";
import type { Fall, Person } from "./actors";
import { direction } from "./driving";
import type { Point } from "./geo";
import { MeshBuilder } from "./mesh";
import type { Navigation } from "./navigation";
import type { RoadGraph } from "./roads";
import { elevation } from "./terrain";
import type { Threat, Traffic } from "./traffic";
import type { Vehicle } from "./vehicles";

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Just slower than somebody running for their life. */
const RUN = 6.2;
export const CREW = 4;
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const kits = new Map<boolean, THREE.BufferGeometry>();
/** Helmet with a visor, vest, and a rifle held in front. */
function gear(army: boolean) {
  let kit = kits.get(army);
  if (!kit) {
    const b = new MeshBuilder();
    b.box(0.37, 0.24, 0.39, 0, 1.69, 0, army ? "#4a5438" : "#20262b", 0.06);
    if (!army) b.box(0.31, 0.11, 0.05, 0, 1.63, 0.17, "#7fb6d6");
    b.box(0.55, 0.42, 0.36, 0, 1, 0, army ? "#434c30" : "#2b3238", 0.03);
    if (!army) b.box(0.34, 0.1, 0.02, 0, 1.24, 0.18, "#eef1f2");
    b.box(0.07, 0.1, 0.8, 0.12, 1.3, 0.62, "#15181a");
    kit = b.build();
    kits.set(army, kit);
  }
  return new THREE.Mesh(kit, material);
}
let tube: THREE.BufferGeometry | null = null;
/** On the right shoulder, pointing up a little. */
function bazooka() {
  if (!tube) {
    const b = new MeshBuilder();
    b.box(0.17, 0.17, 1.5, 0, 0, 0, "#55633f");
    b.box(0.23, 0.23, 0.22, 0, -0.03, 0.75, "#3b4630");
    b.box(0.23, 0.23, 0.16, 0, -0.03, -0.75, "#3b4630");
    tube = b.build();
  }
  const mesh = new THREE.Mesh(tube, material);
  mesh.position.set(-0.33, 1.52, 0.1);
  mesh.rotation.x = -0.45;
  return mesh;
}
export type Trooper = {
  person: Person;
  position: Point;
  heading: number;
  van: Vehicle;
  fall: Fall | null;
  /** Out of the fight: gone once on the ground. */
  shot: boolean;
  /** Before the next burst, and what is left of this one. */
  trigger: number;
  rounds: number;
  /** One in each crew has a bazooka, for the helicopter. */
  bazooka: boolean;
  path: Point[];
  replan: number;
  /** Which side of the player to make for. */
  side: number;
};

/** The special forces on foot, once their vans have dropped them. */
export class Squad {
  readonly troopers: Trooper[] = [];
  /** Told when the player's car runs one over. */
  onKnock: () => void = () => {};
  constructor(
    private traffic: Traffic,
    private graph: RoadGraph,
    private nav: Navigation,
    private army = false,
  ) {}
  /** Everybody out, wherever there is room beside the van. */
  drop(van: Vehicle, flying = false) {
    const w = van.spec.width / 2 + 0.7;
    let armed = false;
    for (const [r, f] of [
      [w, 1],
      [-w, 1],
      [w, -1.4],
      [-w, -1.4],
    ]) {
      const p = van.world(r, f);
      if (!this.nav.isFree(p, 0.32)) continue;
      const person = createPerson(
        this.army ? { ...sentryLook(), armed: false } : swatLook(),
      );
      person.body.add(gear(this.army));
      if (!armed) person.body.add(bazooka());
      person.group.position.y = van.ground;
      this.traffic.scene.add(person.group);
      this.troopers.push({
        person,
        position: p,
        heading: van.motion.heading,
        van,
        fall: null,
        shot: false,
        trigger: 0.6 + Math.random(),
        rounds: 0,
        bazooka: !armed,
        path: [],
        replan: 0,
        side: Math.random() * Math.PI * 2,
      });
      armed = true;
    }
    say(
      van.group,
      `${this.army ? "Aeronautica" : "GIS"}! ${flying ? "Tiratelo giù!" : "A terra!"}`,
      2500,
    );
  }
  dismiss(t: Trooper) {
    this.troopers.splice(this.troopers.indexOf(t), 1);
    this.traffic.scene.remove(t.person.group);
  }
  clear() {
    for (const t of [...this.troopers]) this.dismiss(t);
  }
  /** The one a bullet of the player's gets at some point, if any. */
  shoot(at: THREE.Vector3, way: THREE.Vector3): Trooper | null {
    const t = this.troopers.find(
      (t) =>
        !t.fall &&
        Math.hypot(t.position[0] - at.x, t.position[1] - at.z) < 0.4 &&
        at.y - t.person.group.position.y < 1.35,
    );
    if (!t) return null;
    t.shot = true;
    t.fall = { age: 0, velocity: [way.x * 4, way.z * 4] };
    say(t.person.group, "Uomo a terra!");
    return t;
  }
  /** An explosion at p. */
  blast(p: Point) {
    for (const t of this.troopers) {
      const d = gap(t.position, p) || 1;
      if (d > 6 || t.fall) continue;
      const force = 9 * (1 - d / 8);
      t.shot = d < 3.5;
      t.fall = {
        age: 0,
        velocity: [
          ((t.position[0] - p[0]) / d) * force,
          ((t.position[1] - p[1]) / d) * force,
        ],
      };
    }
  }
  update(dt: number, player: Threat, sees: (t: Trooper) => boolean) {
    for (const t of [...this.troopers]) {
      if (t.fall) {
        if (
          tumble(t.person, t.fall, t.position, dt, (q) =>
            this.nav.isFree(q, 0.32),
          )
        ) {
          t.fall = null;
          if (t.shot) this.dismiss(t);
        }
        continue;
      }
      const car = player.vehicle;
      if (car && Math.abs(car.motion.speed) > 3) {
        if (car.distance(t.position) < 0.45) {
          const [x, z] = direction(car.motion.heading);
          const v = car.motion.speed * 0.6;
          t.fall = { age: 0, velocity: [x * v, z * v] };
          say(t.person.group, "Uomo a terra!");
          this.onKnock();
          continue;
        }
      }
      const d = gap(t.position, player.position);
      t.replan -= dt;
      if (t.replan < 0) {
        t.replan = 1 + Math.random() * 0.5;
        t.path = sees(t)
          ? []
          : this.graph.route(t.position, player.position).slice(1);
      }
      while (t.path.length > 1 && gap(t.path[0], t.position) < 1.5)
        t.path.shift();
      const spread = Math.min(4, d * 0.3);
      const goal: Point =
        d < 5 || !t.path.length
          ? [
              player.position[0] + (d < 5 ? 0 : Math.sin(t.side) * spread),
              player.position[1] + (d < 5 ? 0 : Math.cos(t.side) * spread),
            ]
          : t.path[0];
      const near = car ? car.distance(t.position) < 0.8 : d < 1.3;
      const pace = near || player.airborne ? 0 : RUN;
      const before = t.position;
      const { group } = t.person;
      if (pace) {
        t.heading = Math.atan2(goal[0] - before[0], goal[1] - before[1]);
        const [x, z] = direction(t.heading);
        t.position = this.nav.move(
          before,
          x * pace * dt,
          z * pace * dt,
          0.32,
          false,
          group.position.y,
        );
        for (const v of this.traffic.vehicles) {
          if (gap(v.position, t.position) > 7 || v.distance(t.position) >= 0.3)
            continue;
          const [r, f] = v.local(t.position);
          const w = v.spec.width / 2 + 0.31,
            l = v.spec.length / 2 + 0.31;
          const out =
            w - Math.abs(r) < l - Math.abs(f)
              ? v.world(Math.sign(r || 1) * w, f)
              : v.world(r, Math.sign(f || 1) * l);
          t.position = this.nav.isFree(out, 0.32) ? out : before;
        }
      } else
        t.heading = Math.atan2(
          player.position[0] - before[0],
          player.position[1] - before[1],
        );
      group.position.set(
        t.position[0],
        elevation(t.position, group.position.y),
        t.position[1],
      );
      group.rotation.y = t.heading;
      t.person.animate(dt, dt ? gap(before, t.position) / dt : 0);
      t.person.aim();
    }
  }
}
