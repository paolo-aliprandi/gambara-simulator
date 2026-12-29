import * as THREE from "three";
import type { Point } from "./geo";

const CHUNK = 64 * 3;

/** Far clipping is a depth, so the view's corners can be further away. */
export function viewRadius(camera: THREE.PerspectiveCamera) {
  const half = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
  return camera.far * Math.hypot(1, half, half * camera.aspect);
}

/**
 * Draws only what is within reach of a mesh as large as the town, keeping its
 * triangles in order, since flat layers are painted one over the other.
 */
export class Nearby {
  private readonly all: Uint32Array;
  private readonly boxes: Float32Array;
  constructor(private readonly geometry: THREE.BufferGeometry) {
    const all = (this.all = geometry.index!.array.slice() as Uint32Array);
    const position = geometry.getAttribute("position").array;
    this.boxes = new Float32Array(Math.ceil(all.length / CHUNK) * 4);
    for (let c = 0; c * CHUNK < all.length; c++) {
      let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const i of all.subarray(c * CHUNK, (c + 1) * CHUNK)) {
        const x = position[i * 3],
          z = position[i * 3 + 2];
        x0 = Math.min(x0, x);
        z0 = Math.min(z0, z);
        x1 = Math.max(x1, x);
        z1 = Math.max(z1, z);
      }
      this.boxes.set([x0, z0, x1, z1], c * 4);
    }
  }
  show([x, z]: Point, reach: number) {
    const index = this.geometry.index!;
    const { all, boxes } = this;
    let n = 0;
    for (let c = 0; c * CHUNK < all.length; c++) {
      const dx = Math.max(boxes[c * 4] - x, 0, x - boxes[c * 4 + 2]),
        dz = Math.max(boxes[c * 4 + 1] - z, 0, z - boxes[c * 4 + 3]);
      if (dx * dx + dz * dz > reach * reach) continue;
      const part = all.subarray(c * CHUNK, (c + 1) * CHUNK);
      (index.array as Uint32Array).set(part, n);
      n += part.length;
    }
    index.clearUpdateRanges();
    index.addUpdateRange(0, n);
    index.needsUpdate = true;
    this.geometry.setDrawRange(0, n);
  }
}
