import assert from "node:assert/strict";
import test from "node:test";
import {
  BufferGeometry,
  Float32BufferAttribute,
  PerspectiveCamera,
  Uint32BufferAttribute,
  Vector2,
  Vector3,
} from "three";
import { Nearby, viewRadius } from "../src/nearby";

function ground(
  chunks: { x: number; z: number; count: number; size?: number }[],
) {
  const positions: number[] = [],
    indices: number[] = [];
  for (const { x, z, count, size = 1 } of chunks) {
    const first = positions.length / 3;
    positions.push(x, 0, z, x + size, 0, z, x, 0, z + size);
    for (let i = 0; i < count; i++) indices.push(first, first + 1, first + 2);
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setIndex(new Uint32BufferAttribute(indices, 1));
}

test("terrain filtering retains boundary chunks and restores indices after travel", () => {
  const geometry = ground([
    { x: 0, z: 0, count: 64 },
    { x: 500, z: 0, count: 64 },
    { x: 99, z: 0, count: 64, size: 2 },
    { x: -500, z: 0, count: 2 },
  ]);
  const all = Array.from(geometry.index!.array),
    nearby = new Nearby(geometry);
  const selected = () =>
    Array.from(geometry.index!.array.slice(0, geometry.drawRange.count));
  const local = [...all.slice(0, 192), ...all.slice(384, 576)];
  nearby.show([0, 0], 100);
  assert.deepEqual(
    selected(),
    local,
    "keep original paint order, including edge-crossing triangles",
  );
  nearby.show([-500, 0], 5);
  assert.deepEqual(
    selected(),
    all.slice(576),
    "keep a final partial chunk after a long move",
  );
  nearby.show([500, 0], 5);
  assert.deepEqual(selected(), all.slice(192, 384));
  nearby.show([0, 0], Infinity);
  assert.deepEqual(selected(), all);
  nearby.show([0, 0], 100);
  assert.deepEqual(
    selected(),
    local,
    "returning must not use previously compacted indices",
  );
  geometry.dispose();
});

test("full-graphics terrain radius retains visible ground at wide and zoomed view corners", () => {
  for (const [fov, aspect, zoom] of [
    [60, 1.44, 1],
    [76, 32 / 9, 1],
    [76, 0.4, 1],
    [76, 1.5, 2],
  ]) {
    const camera = new PerspectiveCamera(fov, aspect, 0.25, 4500);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    const depth = camera.far - 1,
      min = new Vector2(),
      max = new Vector2();
    camera.getViewBounds(depth, min, max);
    camera.position.y = -min.y * 0.99;
    camera.updateMatrixWorld();
    const x = max.x * 0.99,
      z = -depth;
    const projected = new Vector3(x, 0, z).project(camera);
    assert.ok(
      Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1 && projected.z < 1,
    );
    const geometry = ground([
      { x: 1e6, z: 0, count: 64 },
      { x, z, count: 1 },
    ]);
    const all = Array.from(geometry.index!.array);
    new Nearby(geometry).show([0, 0], viewRadius(camera));
    assert.deepEqual(
      Array.from(geometry.index!.array.slice(0, geometry.drawRange.count)),
      all.slice(192),
      `retain visible ground outside the naive radial far distance at ${fov} deg, aspect ${aspect}, zoom ${zoom}`,
    );
    geometry.dispose();
  }
});
