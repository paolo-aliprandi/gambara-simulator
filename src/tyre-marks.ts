import * as THREE from "three";
import { direction } from "./driving";
import type { Point } from "./geo";

/** The oldest marks give way to the new ones. */
const MOST = 700;
const HALF = 0.13;
const RUBBER = new THREE.Color("#17171a");
const EARTH = new THREE.Color("#4b3a28");

type Wheel = { p: Point; strength: number };

/** What wheels leave behind on the ground, all in a single mesh. */
export class TyreMarks {
  private position = new THREE.BufferAttribute(new Float32Array(MOST * 18), 3);
  private color = new THREE.BufferAttribute(new Float32Array(MOST * 24), 4);
  private last: Wheel[] = [];
  private next = 0;
  private readonly mesh: THREE.Mesh;
  constructor(
    scene: THREE.Scene,
    private ground: (p: Point) => number,
  ) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("color", this.color);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** The wheels are off the ground, or roll without a trace. */
  lift() {
    this.last = [];
  }
  /** Goes on from where the same wheels were; `strength` up to 1. */
  drag(wheels: Point[], heading: number, strength: number, paved: boolean) {
    if (!this.last.length) this.last = wheels.map((p) => ({ p, strength: 0 }));
    const start = this.last[0].p;
    // Short enough to follow the ground, long enough to last.
    if (Math.hypot(wheels[0][0] - start[0], wheels[0][1] - start[1]) < 0.7)
      return;
    const [dx, dz] = direction(heading);
    const tint = paved ? RUBBER : EARTH;
    const now = wheels.map((p) => ({ p, strength }));
    now.forEach((to, i) => {
      const from = this.last[i];
      const corners: [Wheel, number][] = [
        [from, -HALF],
        [from, HALF],
        [to, HALF],
        [from, -HALF],
        [to, HALF],
        [to, -HALF],
      ];
      corners.forEach(([wheel, side], k) => {
        const at = this.next * 6 + k;
        const q: Point = [wheel.p[0] + dz * side, wheel.p[1] - dx * side];
        this.position.setXYZ(at, q[0], this.ground(q) + 0.05, q[1]);
        this.color.setXYZW(at, tint.r, tint.g, tint.b, wheel.strength * 0.75);
      });
      this.next = (this.next + 1) % MOST;
    });
    this.last = now;
    this.mesh.visible = true;
    this.position.needsUpdate = true;
    this.color.needsUpdate = true;
  }
}
