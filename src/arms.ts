import * as THREE from "three";
import type { Point } from "./geo";
import { MeshBuilder } from "./mesh";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";

export type Weapon = "fucile" | "bazooka";
/** Rounds that come with each weapon, and seconds between one and the next. */
export const WEAPONS: Record<Weapon, { rounds: number; pause: number }> = {
  fucile: { rounds: 60, pause: 0.13 },
  bazooka: { rounds: 4, pause: 1.5 },
};
/** Where the air base keeps its weapons: gate, hangars, barracks, bunkers. */
const RACKS: { weapon: Weapon; p: Point }[] = [
  { weapon: "fucile", p: [-905, -20302] },
  { weapon: "fucile", p: [-1444, -20304] },
  { weapon: "fucile", p: [-1141, -19594] },
  { weapon: "bazooka", p: [-1159, -19594] },
  { weapon: "fucile", p: [-1498, -21090] },
  { weapon: "bazooka", p: [-1490, -21080] },
];
/** Seconds before a rack is filled again, and a dropped weapon is gone. */
const REFILL = 120,
  LOST = 60;
const REACH = 1.8;
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const models = new Map<string, THREE.BufferGeometry>();
const model = (name: string, draw: (b: MeshBuilder) => void) => {
  if (!models.has(name)) {
    const b = new MeshBuilder();
    draw(b);
    models.set(name, b.build());
  }
  return new THREE.Mesh(models.get(name), material);
};
/** Weapon lying along z, its grip at the origin. */
export const weaponMesh = (weapon: Weapon) =>
  model(weapon, (b) => {
    if (weapon === "fucile") {
      b.box(0.07, 0.11, 0.62, 0, 0, 0.1, "#17191a");
      b.box(0.04, 0.05, 0.36, 0, 0.04, 0.58, "#2c3030");
      b.box(0.06, 0.22, 0.09, 0, -0.18, 0.18, "#17191a");
      b.box(0.06, 0.14, 0.26, 0, -0.05, -0.32, "#4a5438");
    } else {
      b.box(0.17, 0.17, 1.5, 0, 0, 0, "#55633f");
      b.box(0.23, 0.23, 0.22, 0, -0.03, 0.75, "#3b4630");
      b.box(0.23, 0.23, 0.16, 0, -0.03, -0.75, "#3b4630");
    }
  });
const crate = () =>
  model("crate", (b) => {
    b.box(1.5, 0.5, 0.7, 0, 0, 0, "#59643f");
    b.box(1.54, 0.08, 0.74, 0, 0.2, 0, "#434c30");
    b.box(0.5, 0.14, 0.02, 0, 0.3, 0.36, "#e3c667");
  });

type Loot = {
  weapon: Weapon;
  p: Point;
  mesh: THREE.Object3D;
  /** The weapon itself, gone from its crate for a while once taken. */
  item: THREE.Object3D;
  rack: boolean;
  clock: number;
};

/** Weapons to steal at the air base, and the one the player carries. */
export class Armoury {
  held: { weapon: Weapon; rounds: number } | null = null;
  readonly loot: Loot[] = [];
  constructor(
    private scene: THREE.Scene,
    nav: Navigation,
  ) {
    for (const { weapon, p } of RACKS) {
      const at = nav.safeDestination(p);
      if (!at) continue;
      const mesh = new THREE.Group();
      const item = weaponMesh(weapon);
      item.position.set(0, 0.62, 0);
      item.rotation.y = Math.PI / 2;
      mesh.add(crate(), item);
      this.place(mesh, at);
      this.loot.push({ weapon, p: at, mesh, item, rack: true, clock: 0 });
    }
  }
  private place(mesh: THREE.Object3D, p: Point) {
    mesh.position.set(p[0], elevation(p), p[1]);
    mesh.scale.setScalar(0.8);
    this.scene.add(mesh);
  }
  /** Left on the ground by a soldier. */
  drop(p: Point) {
    const mesh = new THREE.Group();
    const item = weaponMesh("fucile");
    item.position.y = 0.08;
    item.rotation.z = Math.PI / 2;
    mesh.add(item);
    mesh.rotation.y = Math.random() * 6;
    this.place(mesh, p);
    this.loot.push({
      weapon: "fucile",
      p: [...p],
      mesh,
      item,
      rack: false,
      clock: LOST,
    });
  }
  near(p: Point): Loot | null {
    let best: Loot | null = null,
      limit = REACH;
    for (const l of this.loot) {
      const d = Math.hypot(l.p[0] - p[0], l.p[1] - p[1]);
      const full =
        this.held?.weapon === l.weapon &&
        this.held.rounds >= WEAPONS[l.weapon].rounds;
      if (d >= limit || !l.item.visible || full) continue;
      limit = d;
      best = l;
    }
    return best;
  }
  take(l: Loot) {
    this.held = { weapon: l.weapon, rounds: WEAPONS[l.weapon].rounds };
    if (l.rack) {
      l.item.visible = false;
      l.clock = REFILL;
    } else this.discard(l);
  }
  private discard(l: Loot) {
    this.loot.splice(this.loot.indexOf(l), 1);
    this.scene.remove(l.mesh);
  }
  update(dt: number, player: Point) {
    for (const l of [...this.loot]) {
      l.mesh.visible = Math.hypot(l.p[0] - player[0], l.p[1] - player[1]) < 160;
      if (l.clock <= 0) continue;
      l.clock -= dt;
      if (l.clock > 0) continue;
      if (l.rack) l.item.visible = true;
      else this.discard(l);
    }
  }
}
