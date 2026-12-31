import assert from "node:assert/strict";
import { test } from "node:test";
import type { Flight, Stick } from "../src/craft";
import type { Point } from "../src/geo";
import { descend, eject } from "../src/parachute";
import { flyJet, HARD, MODELS, Plane, ROTATE, STALL, TAXI } from "../src/plane";

const parked = (): Flight => ({
  position: [0, 0],
  y: 0,
  heading: 0,
  speed: 0,
  climb: 0,
  turn: 0,
  rotor: 0,
});
const flat = () => 0;
/** Flies for some seconds; returns the worst impact. */
function run(
  f: Flight,
  stick: Partial<Stick>,
  seconds: number,
  floor: (p: Point) => number = flat,
) {
  let worst = 0;
  for (let t = 0; t < seconds; t += 0.02)
    worst = Math.max(
      worst,
      flyJet(
        f,
        { throttle: 0, steer: 0, lift: 0, ...stick },
        0.02,
        floor,
        MODELS.tornado,
      ),
    );
  return worst;
}
function airborne() {
  const f = parked();
  run(f, { throttle: 1 }, 12);
  run(f, { throttle: 1, lift: 1 }, 6);
  return f;
}

test("a jet needs speed to leave the runway", () => {
  const f = parked();
  run(f, { throttle: 1, lift: 1 }, 3);
  assert.equal(f.y, 0);
  assert.ok(f.speed > 5 && f.speed < ROTATE);
  run(f, { throttle: 1, lift: 1 }, 14);
  assert.ok(f.y > 50);
  assert.ok(f.position[1] < 2400, "within the length of the runway");
});

test("a jet takes off only from a runway, not off a ledge", () => {
  const f = parked();
  const ledge = (p: Point) => (p[1] < 400 ? 1 : 0);
  f.y = 1;
  f.speed = 90;
  let highest = 0;
  for (let t = 0; t < 20; t += 0.02) {
    const stick = { throttle: 1, steer: 0, lift: 1 };
    flyJet(f, stick, 0.02, ledge, MODELS.tornado, () => false);
    highest = Math.max(highest, f.y);
  }
  assert.ok(Math.abs(f.speed - TAXI) < 0.01, "80 km/h at most");
  assert.equal(highest, 1);
  assert.equal(f.y, 0);
});

test("the afterburner lights only above 200 km/h", () => {
  const jet = new Plane(MODELS.f35, { position: [0, 0], heading: 0 }, 0);
  jet.burning = true;
  jet.flight.rotor = 1;
  jet.flight.speed = 190 / 3.6;
  assert.equal(jet.lit, false);
  jet.flight.speed = 210 / 3.6;
  assert.equal(jet.lit, true);
});

test("a jet slows down, lands softly and stops", () => {
  const f = airborne();
  run(f, { throttle: -1 }, 25);
  assert.ok(f.speed > STALL, "does not stall by itself");
  assert.equal(run(f, { throttle: -1, lift: -1 }, 40), 0);
  assert.equal(f.y, 0);
  assert.ok(Math.abs(f.speed) < 3);
});

test("a jet flown into a wall, or falling, is lost", () => {
  const wall = airborne();
  const z = wall.position[1] + 300;
  const house = (p: Point) => (p[1] > z ? 400 : 0);
  assert.ok(run(wall, { throttle: 1 }, 4, house) > HARD);
  assert.ok(wall.position[1] <= z);
  const shot = airborne();
  assert.ok(run(shot, { falling: true }, 20) > HARD);
});

test("out of fuel a jet glides down and can still be landed", () => {
  const f = airborne();
  assert.equal(run(f, { dry: true, throttle: 1, lift: 1 }, 90), 0);
  assert.equal(f.y, 0);
  assert.equal(f.speed, 0);
});

test("the tug pushes back a jet parked against a wall", () => {
  const f = parked();
  const wall = ([, z]: Point) => (z > 1 ? 10 : 0);
  run(f, { throttle: 1 }, 5, wall);
  assert.ok(f.position[1] <= 1);
  run(f, { throttle: -1 }, 8, wall);
  assert.ok(f.position[1] < -5);
});

test("the parachute opens even from the ground, and lands gently", () => {
  const drop = eject(0, [0, 60]);
  let open = 0;
  while (drop.y > 0) {
    descend(drop, [0, 0], false, 0.02);
    if (drop.open === 1) open ||= drop.y;
  }
  assert.ok(open > 5, `fully open at ${open} m`);
  assert.ok(drop.climb > -7);
  assert.ok(Math.hypot(...drop.velocity) < 3);
});

test("airbrakes and flaps make for a slow approach and a short landing", () => {
  const f = airborne();
  f.speed = 200;
  assert.equal(run(f, { brake: true, throttle: 1 }, 12), 0);
  assert.ok(f.y > 0 && f.speed < STALL, `${f.speed} m/s`);
  const height = f.y;
  run(f, {}, 1.5);
  assert.ok(f.y > height - 3, "letting go does not drop it");
  assert.equal(run(f, { brake: true, lift: -1 }, 60), 0);
  assert.equal(f.speed, 0);

  const [slow, hard] = [{ throttle: -1 }, { brake: true }].map((stick) => {
    const g = { ...parked(), speed: 60, rotor: 1 };
    let far = 0;
    for (; g.speed > 0; far = g.position[1]) run(g, stick, 0.02);
    return far;
  });
  assert.ok(hard < 90 && hard < slow / 2, `${hard} m against ${slow} m`);
});
