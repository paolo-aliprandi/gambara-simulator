import * as THREE from "three";
import type { Effects } from "./damage";
import type { Point } from "./geo";
import { MeshBuilder, type V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { kerb, trimmed, type At } from "./street";
import {
  CANNON,
  CANNON_ISLAND,
  elevation,
  ISLAND_RISE,
  islandTop,
  surveyed,
} from "./terrain";

/** Out of the gap in the hedge, towards Via Fiume. */
const CANNON_HEADING = -2.007;
/** Those one can drive off: in Via Marconi and in Piazza Roma, Isorella. */
export const CANNONS: { point: Point; heading: number; color: string }[] = [
  { point: CANNON, heading: CANNON_HEADING, color: "#5f6d69" },
  { point: [2247.6, -5988.6], heading: 1.25, color: "#77704a" },
];
const STONE = "#c9c5b8",
  GRANITE = "#aaa79e",
  WHITE = "#eeebe1",
  BRICK = "#b9795a",
  CAST_IRON = "#6f7a70";
const HEDGES: Point[][] = [
  [
    [229.1, 361.4],
    [229.3, 358.6],
    [232.6, 358.9],
    [236.3, 365],
    [239, 371.3],
    [236.5, 374.6],
  ],
  [
    [229.5, 374],
    [228.7, 369],
    [228.8, 365.4],
  ],
];
/** Grass inside the pavement, and the strip with the limes along Via Fiume. */
export const LAWNS: Point[][] = [
  [
    [227.4, 354.7],
    [231.9, 353.7],
    [233.6, 355.9],
    [247.7, 378.5],
    [248.3, 380],
    [248.3, 383.6],
    [230.3, 383.9],
    [229.2, 376.7],
    [227.4, 354.7],
  ],
  [
    [223.7, 356.5],
    [225.05, 356.5],
    [226.4, 377],
    [227.1, 385],
    [225.8, 385],
    [225, 377],
    [223.7, 356.5],
  ],
];
/** Facing the road they stand along. */
const BENCHES: [Point, number][] = [
  [[227.3, 357.9], -Math.PI / 2],
  [[227.3, 367], -Math.PI / 2],
  [[236.4, 359.2], 2.12],
  [[240.8, 366.1], 2.12],
];

function bench(m: Prop) {
  m.box(0, 0.4, 0, 1.8, 0.1, 0.45, GRANITE);
  m.box(0, 0.6, -0.27, 1.8, 0.32, 0.09, GRANITE);
  for (const x of [-0.6, 0.6]) {
    m.box(x, 0, 0, 0.16, 0.4, 0.4, GRANITE);
    m.box(x, 0.4, -0.27, 0.14, 0.24, 0.09, GRANITE);
  }
}
function obelisk(m: Prop) {
  m.box(0, 0, 0, 1.3, 0.2, 1.3, STONE);
  m.box(0, 0.2, 0, 0.95, 0.85, 0.95, WHITE);
  m.box(0, 1.05, 0, 1.1, 0.12, 1.1, STONE);
  m.box(0, 1.17, 0, 0.5, 0.35, 0.5, WHITE);
  m.box(0, 1.52, 0, 0.36, 2, 0.36, WHITE, 0.08);
  m.box(0, 3.52, 0, 0.2, 0.3, 0.2, WHITE, 0.099);
}
function bust(m: Prop) {
  m.box(0, 0, 0, 0.55, 0.12, 0.55, STONE);
  m.box(0, 0.12, 0, 0.42, 0.95, 0.42, WHITE, 0.04);
  m.box(0, 1.07, 0, 0.5, 0.3, 0.3, WHITE, 0.08);
  m.ball(0, 1.52, 0.02, 0.15, WHITE);
}
/** Brick niche with a stone head in it, under a slab. */
function niche(m: Prop) {
  for (const x of [-0.42, 0.42])
    m.box(x, 0, 0, 0.16, 0.95, 0.7, BRICK, 0, "brick");
  m.box(0, 0, -0.27, 0.7, 0.95, 0.14, BRICK, 0, "brick");
  m.box(0, 0.95, 0, 1.2, 0.1, 0.9, STONE);
  m.box(0, 0, 0.05, 0.5, 0.25, 0.4, WHITE);
  m.ball(0, 0.45, 0.05, 0.2, WHITE);
}
function tap(m: Prop) {
  m.box(0, 0, 0, 0.42, 0.15, 0.42, CAST_IRON);
  m.box(0, 0.15, 0, 0.3, 0.85, 0.3, CAST_IRON, 0.04);
  m.box(0, 1, 0, 0.36, 0.08, 0.36, CAST_IRON);
  m.bar([0, 1.08, 0], [0, 1.28, 0], 0.13, 0.03, CAST_IRON, 8);
  m.bar([0, 0.72, 0.12], [0, 0.68, 0.32], 0.03, 0.03, "#c9a227", 6);
  m.box(0, 0, 0.42, 0.5, 0.12, 0.45, CAST_IRON);
  m.box(0, 0.12, 0.42, 0.38, 0.02, 0.33, "#35474a");
}

/** Memorial garden between Via Marconi, Via Fiume and Via Parma. */
export function addMemorial(at: At, nav: Navigation) {
  const ground: At = (p) =>
    at(p, (q) => surveyed(q) + islandTop(q) - ISLAND_RISE);
  kerb(ground, CANNON_ISLAND, {
    width: 0.16,
    height: ISLAND_RISE,
    color: "#dad4c6",
    fill: "#bdb7aa",
  });
  for (const lawn of LAWNS)
    kerb(ground, lawn, {
      width: 0.1,
      height: ISLAND_RISE + 0.03,
      color: "#cfc9bb",
      fill: "#7f9a50",
    });
  const base = new Prop(
    at(CANNON, surveyed(CANNON) + ISLAND_RISE),
    CANNON,
    CANNON_HEADING,
  );
  base.bar([0, -0.2, 0], [0, 0.3, 0], 2.3, 2.3, GRANITE, 8);
  base.bar([0, 0.3, 0], [0, 0.37, 0], 2.4, 2.4, STONE, 8);
  for (const a of [-2.75, -1.18, 1.18, 2.75]) {
    const p = (r: number): V3 => [Math.sin(a) * r, 0.17, Math.cos(a) * r];
    base.bar(p(2.1), p(2.28), 0.15, 0.15, "#c23b2b", 10);
    base.bar(p(2.1), p(2.3), 0.07, 0.07, "#3f6b3c", 8);
  }
  for (const line of HEDGES)
    for (let i = 1; i < line.length; i++)
      trimmed(at, nav, line[i - 1], line[i], 0.72);
  const stand = (
    p: Point,
    heading: number,
    radius: number,
    draw: (m: Prop) => void,
  ) => {
    draw(new Prop(at(p), p, heading));
    nav.addObstacle(p, radius);
  };
  stand([234.4, 371.2], -Math.PI / 2, 0.6, obelisk);
  stand([235.6, 372.6], 0, 0.15, (m) => m.flag(0, 0, 8));
  stand([230.6, 359.9], -2.3, 0.35, bust);
  stand([227.7, 369.9], -Math.PI / 2, 0.55, niche);
  stand([227, 371.2], -Math.PI / 2, 0.35, tap);
  for (const [p, heading] of BENCHES) {
    const m = new Prop(at(p), p, heading);
    bench(m);
    nav.addWall(m.spot(-0.85, 0), m.spot(0.85, 0));
  }
}

const GRAVITY = 13,
  SPEED = 42;
type Ball = { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number };

/** Easter egg: what flies out of the cannon once somebody takes it away. */
export class Shots {
  fired = 0;
  landed = 0;
  private balls: Ball[] = [];
  private ball = new THREE.IcosahedronGeometry(0.17, 1);
  private iron = new THREE.MeshLambertMaterial({ color: "#2c3030" });
  constructor(
    private scene: THREE.Scene,
    private nav: Navigation,
    private effects: Effects,
    private hit: (p: Point) => boolean,
    private onLand: (at: THREE.Vector3, travel: THREE.Vector3) => void,
  ) {}
  /** `aim` is the elevation of the barrel, in radians. */
  fire(muzzle: V3, heading: number, aim: number) {
    const mesh = new THREE.Mesh(this.ball, this.iron);
    mesh.position.set(...muzzle);
    mesh.castShadow = true;
    this.scene.add(mesh);
    const flat = Math.cos(aim) * SPEED;
    this.balls.push({
      mesh,
      velocity: new THREE.Vector3(
        Math.sin(heading) * flat,
        Math.sin(aim) * SPEED,
        Math.cos(heading) * flat,
      ),
      life: 9,
    });
    this.fired++;
    this.effects.smoke(mesh.position, 5, 0.5, [
      "#ffcf6b",
      "#e9e6dd",
      "#d2cfc6",
    ]);
  }
  private blocked({ x, y, z }: THREE.Vector3): boolean {
    const p: Point = [x, z];
    const ground = elevation(p);
    if (y < ground + this.nav.heightAt(p)) return true;
    // Walls, trees and vehicles are about as tall as a person.
    return y < ground + 1.7 && (this.hit(p) || !this.nav.isFree(p, 0.1));
  }
  update(dt: number) {
    this.balls = this.balls.filter(({ mesh, velocity, ...ball }, i, all) => {
      const steps = Math.ceil((velocity.length() * dt) / 0.2) || 1;
      all[i].life = ball.life - dt;
      for (let k = 0; k < steps; k++) {
        velocity.y -= (GRAVITY * dt) / steps;
        mesh.position.addScaledVector(velocity, dt / steps);
        if (!this.blocked(mesh.position)) continue;
        this.landed++;
        this.scene.remove(mesh);
        this.onLand(mesh.position, velocity.normalize());
        return false;
      }
      if (all[i].life > 0) return true;
      this.scene.remove(mesh);
      return false;
    });
  }
}
