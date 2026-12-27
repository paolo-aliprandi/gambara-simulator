import * as THREE from "three";
import { noise } from "./geo";

const DROPS = 1800,
  FLAKES = 1600;
/** Size of the box around the camera in which it rains and snows. */
const WIDE = 26,
  TALL = 14;
const wrap = (v: number, size: number) =>
  ((((v + size / 2) % size) + size) % size) - size / 2;

/** Rain and snow around the camera, which never runs out of them. */
export class Precipitation {
  private rain: THREE.LineSegments;
  private snow: THREE.Points;
  private fallen = 0;
  private drift: [number, number] = [0, 0];
  private wind: [number, number] = [0, 0];

  constructor(scene: THREE.Scene) {
    const buffer = (n: number) =>
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(
          THREE.DynamicDrawUsage,
        ),
      );
    this.rain = new THREE.LineSegments(
      buffer(DROPS * 2),
      new THREE.LineBasicMaterial({
        color: "#c3d0d8",
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    this.snow = new THREE.Points(
      buffer(FLAKES),
      new THREE.PointsMaterial({
        color: "#ffffff",
        size: 0.15,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    for (const o of [this.rain, this.snow]) {
      o.frustumCulled = o.visible = false;
      scene.add(o);
    }
  }
  /** Amounts from 0 to 1; `light` tints them, dim at night. */
  set(rain: number, snow: number, wind: [number, number], light: THREE.Color) {
    this.rain.visible = rain > 0;
    this.snow.visible = snow > 0;
    this.rain.geometry.setDrawRange(0, Math.round(rain * DROPS) * 2);
    this.snow.geometry.setDrawRange(0, Math.round(snow * FLAKES));
    this.wind = wind;
    const white = new THREE.Color("#ffffff");
    (this.rain.material as THREE.LineBasicMaterial).color
      .copy(light)
      .lerp(white, 0.25);
    (this.snow.material as THREE.PointsMaterial).color
      .copy(light)
      .lerp(white, 0.5);
  }
  update(dt: number, camera: THREE.Vector3) {
    if (!this.rain.visible && !this.snow.visible) return;
    const speed = this.rain.visible ? 13 : 1.3;
    // Near the ground there is less wind than the forecast's ten metres up.
    const [wx, wz] = [this.wind[0] * 0.4, this.wind[1] * 0.4];
    this.fallen += dt * speed;
    this.drift[0] += dt * wx;
    this.drift[1] += dt * wz;
    const shown = this.rain.visible ? this.rain : this.snow;
    const position = shown.geometry.attributes
      .position as THREE.BufferAttribute;
    const streak = this.rain.visible ? 2 : 1;
    const count = shown.geometry.drawRange.count / streak;
    for (let i = 0; i < count; i++) {
      const sway = streak === 1 ? Math.sin(this.fallen + i) * 0.35 : 0;
      const at = (seed: number, moved: number, c: number, size: number) =>
        c + wrap(noise(i, seed) * size + moved - c, size);
      const x = at(1, this.drift[0], camera.x, WIDE) + sway,
        y = at(2, -this.fallen, camera.y, TALL),
        z = at(3, this.drift[1], camera.z, WIDE);
      position.setXYZ(i * streak, x, y, z);
      if (streak === 2)
        position.setXYZ(
          i * 2 + 1,
          x - (wx / speed) * 0.5,
          y + 0.5,
          z - (wz / speed) * 0.5,
        );
    }
    position.needsUpdate = true;
  }
}
