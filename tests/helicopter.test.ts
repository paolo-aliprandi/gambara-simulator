import assert from "node:assert/strict";
import test from "node:test";
import type { Point } from "../src/geo";
import type { Flight, Stick } from "../src/craft";
import { fly } from "../src/helicopter";

const parked = (): Flight => ({
  position: [0, 0],
  y: 0,
  heading: 0,
  speed: 0,
  climb: 0,
  turn: 0,
  rotor: 0,
});
const run = (
  f: Flight,
  stick: Partial<Stick>,
  seconds: number,
  floor: (p: Point) => number,
) => {
  let worst = 0;
  for (let t = 0; t < seconds; t += 0.02)
    worst = Math.max(
      worst,
      fly(f, { throttle: 0, steer: 0, lift: 0, ...stick }, 0.02, floor),
    );
  return worst;
};

test("the helicopter takes off, stops at a wall, and lands on the roof", () => {
  const f = parked();
  const house = ([, z]: Point) => (z > 20 ? 10 : 0);
  run(f, { throttle: 1 }, 3, house);
  assert.deepEqual(f.position, [0, 0], "cannot taxi");
  run(f, { lift: 1 }, 1, house);
  assert.ok(f.y > 2 && f.y < 10);
  assert.ok(run(f, { throttle: 1 }, 4, house) > 3, "hits the wall");
  assert.ok(f.position[1] <= 20);
  run(f, { lift: 1 }, 2, house);
  run(f, { throttle: 1 }, 2, house);
  assert.ok(f.position[1] > 20);
  run(f, { lift: -1 }, 5, house);
  assert.equal(f.y, 10);
  assert.equal(f.speed, 0);
});

test("the helicopter cannot leave the municipality", () => {
  const f = parked();
  run(f, { lift: 1 }, 4, () => 0);
  run(f, { throttle: 1 }, 20, ([, z]) => (z > 50 ? Infinity : 0));
  assert.ok(f.position[1] <= 50 && Number.isFinite(f.y));
});

test("the helicopter reaches 170 km/h", () => {
  const f = parked();
  run(f, { lift: 1 }, 4, () => 0);
  run(f, { throttle: 1 }, 10, () => 0);
  assert.equal(Math.round(f.speed * 3.6), 170);
});

test("once shot down it falls faster and faster", () => {
  const f = parked();
  f.y = 80;
  f.rotor = 1;
  const drops: number[] = [];
  let seconds = 0;
  while (f.y > 0 && seconds < 10) {
    const before = f.y;
    run(f, { falling: true }, 0.5, () => 0);
    seconds += 0.5;
    if (f.y > 0) drops.push(before - f.y);
  }
  assert.ok(seconds <= 3.5, `${seconds} s`);
  assert.ok(drops.every((d, i) => !i || d > drops[i - 1]));
});
