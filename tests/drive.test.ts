import assert from "node:assert/strict";
import test from "node:test";
import { drive, SPECS, type Motion } from "../src/driving";
import type { Point } from "../src/geo";
import { pathLength, RoadGraph } from "../src/roads";
import type { Feature } from "../src/types";

const road = (id: string, line: Point[], tags = {}): Feature =>
  ({
    id,
    kind: "road",
    tags: { highway: "residential", ...tags },
    lines: [line],
  }) as unknown as Feature;

test("GPS follows connected roads and avoids driving against a one-way street", () => {
  const loop: Feature[] = [
    road("up", [
      [0, 0],
      [0, 50],
      [100, 50],
      [100, 0],
    ]),
  ];
  const direct: Point[] = [
    [0, 0],
    [100, 0],
  ];
  const cost = (tags: object) =>
    pathLength(
      new RoadGraph([...loop, road("direct", direct, tags)]).route(
        [0, 10],
        [100, 10],
      ),
    );
  assert.equal(cost({}), 120);
  assert.equal(cost({ oneway: "yes" }), 120);
  assert.equal(cost({ oneway: "-1" }), 180);
});
test("GPS returns no route between disconnected roads", () => {
  const graph = new RoadGraph([
    road("a", [
      [0, 0],
      [10, 0],
    ]),
    road("b", [
      [0, 90],
      [10, 90],
    ]),
  ]);
  assert.deepEqual(graph.route([1, 0], [9, 90]), []);
});

const still = (): Motion => ({
  position: [0, 0],
  heading: 0,
  travel: 0,
  speed: 0,
  steer: 0,
});
const run = (
  m: Motion,
  input: { throttle?: number; steer?: number; handbrake?: boolean },
  seconds: number,
  free: (p: Point) => boolean = () => true,
  onRoad = true,
) => {
  let worst = 0;
  for (let t = 0; t < seconds; t += 1 / 60)
    worst = Math.max(
      worst,
      drive(
        m,
        SPECS.utilitaria,
        { throttle: 0, steer: 0, handbrake: false, ...input },
        onRoad,
        1 / 60,
        free,
      ),
    );
  return worst;
};
test("steering right turns towards the driver's right, also mirrored in reverse", () => {
  const forward = still();
  run(forward, { throttle: 1, steer: 1 }, 2);
  assert.ok(forward.heading < -0.3);
  assert.ok(forward.position[0] < -1);
  const reverse = still();
  run(reverse, { throttle: -1, steer: 1 }, 2);
  assert.ok(reverse.heading > 0.3);
});
test("brakes stop the car and fields slow it down", () => {
  const m = still();
  run(m, { throttle: 1 }, 20);
  const top = m.speed;
  run(m, { throttle: 1 }, 20, () => true, false);
  assert.ok(m.speed < top * 0.6);
  run(m, { handbrake: true }, 5);
  assert.equal(m.speed, 0);
});
test("a wall stops the car, which can then back away", () => {
  const m = still();
  const free = (p: Point) => p[1] < 20;
  assert.ok(run(m, { throttle: 1 }, 4, free) > 5);
  assert.ok(m.position[1] < 20);
  const stuck = m.position[1];
  run(m, { throttle: -1 }, 2, free);
  assert.ok(m.position[1] < stuck - 3);
});
