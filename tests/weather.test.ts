import assert from "node:assert/strict";
import test from "node:test";
import { natural } from "../src/sky";
import { readReport, sunAt } from "../src/weather";

const DEGREE = Math.PI / 180;
const at = (iso: string) => {
  const { altitude, azimuth } = sunAt(new Date(iso));
  return [altitude / DEGREE, azimuth / DEGREE];
};
const report = (weather_code: number, cloud_cover = 0, visibility = 24000) =>
  readReport({
    temperature_2m: 5,
    weather_code,
    cloud_cover,
    visibility,
    wind_speed_10m: 3,
    wind_direction_10m: 270,
  });
const NOON = new Date("2026-06-21T11:20:00Z");
const MIDNIGHT = new Date("2026-06-21T23:20:00Z");

test("the sun stands where it does over Gambara", () => {
  const [june, south] = at("2026-06-21T11:20:00Z");
  assert.ok(Math.abs(june - 68.2) < 0.3 && Math.abs(south - 180) < 3);
  const [december] = at("2026-12-21T11:17:00Z");
  assert.ok(Math.abs(december - 21.3) < 0.3);
  // At the equinox it rises in the east and sets in the west.
  assert.ok(Math.abs(at("2026-03-20T05:26:00Z")[1] - 90) < 2);
  assert.ok(Math.abs(at("2026-03-20T17:27:00Z")[1] - 270) < 2);
  assert.ok(Math.abs(at("2026-03-20T17:27:00Z")[0]) < 1);
});

test("light and lamps follow the sun and the weather", () => {
  const fair = natural(NOON, report(0)),
    dark = natural(MIDNIGHT, report(0));
  assert.ok(fair.power > 2 && !fair.lamps && !fair.pools && !fair.stars);
  assert.ok(dark.lamps && dark.pools && dark.stars && dark.bulbs > 1.9);
  // South at noon, z pointing south.
  assert.ok(fair.from.z > 0.3 && fair.from.y > 0.9);

  const covered = natural(NOON, report(3, 100));
  assert.ok(covered.power < 0.3 && !natural(MIDNIGHT, report(3, 100)).stars);
  const fog = natural(NOON, report(45, 100, 90));
  assert.ok(fog.haze[1] === 90 && fog.lamps && !fog.mountains);
  assert.ok(natural(NOON, report(65)).rain === 1);
  const snow = natural(NOON, report(75));
  assert.ok(snow.snow === 1 && snow.rain === 0);
  // Without a report the sun alone decides.
  assert.ok(natural(NOON, null).power > 2);
  // A west wind blows to the east.
  assert.ok(report(0).wind[0] > 2.9 && Math.abs(report(0).wind[1]) < 0.1);
});

test("the light never jumps in the course of a day", () => {
  for (const day of ["2026-06-21", "2026-12-21"]) {
    let last = natural(new Date(`${day}T00:00:00Z`), null);
    for (let m = 1; m < 1440; m++) {
      const look = natural(
        new Date(Date.parse(`${day}T00:00:00Z`) + m * 60e3),
        null,
      );
      assert.ok(Math.abs(look.ambient - last.ambient) < 0.06, `${day} ${m}`);
      // The light may only change side while it is out.
      if (look.from.distanceTo(last.from) > 0.1)
        assert.ok(look.power + last.power < 0.08, `${day} ${m}`);
      last = look;
    }
  }
});
