import assert from "node:assert/strict";
import test from "node:test";
import {
  easter,
  feast,
  gameClock,
  isGhediMarketDay,
  isMarketDay,
  isMassTime,
} from "../src/calendar";

test("Easter and fixed holidays fall on the right days", () => {
  assert.deepEqual(easter(2026), [4, 5]);
  assert.deepEqual(easter(2027), [3, 28]);
  assert.deepEqual(easter(2038), [4, 25]);
  assert.equal(feast(new Date(2026, 3, 6)), "Pasquetta");
  assert.equal(feast(new Date(2024, 3, 1)), "Pasquetta");
  assert.equal(feast(new Date(2026, 11, 26)), "Santo Stefano");
  assert.equal(feast(new Date(2025, 9, 4)), null);
  assert.equal(feast(new Date(2026, 11, 28)), null);
});

test("masses last an hour, on Sundays and holidays only", () => {
  const christmas = (h: number, m: number) =>
    isMassTime(new Date(2026, 11, 25, h, m));
  assert.deepEqual(
    [christmas(9, 29), christmas(9, 30), christmas(10, 29), christmas(10, 30)],
    [false, true, true, false],
  );
  assert.ok(christmas(11, 0) && christmas(19, 29) && !christmas(19, 30));
  assert.ok(isMassTime(new Date(2026, 11, 20, 11, 15)));
  assert.ok(!isMassTime(new Date(2026, 11, 21, 11, 15)));
});

test("the market is on Saturdays, on Thursdays in Ghedi, and the date can be previewed", () => {
  assert.ok(isMarketDay(gameClock("?data=2026-12-26")()));
  assert.ok(!isGhediMarketDay(gameClock("?data=2026-12-26")()));
  assert.ok(isGhediMarketDay(gameClock("?data=2026-12-31")()));
  assert.ok(!isMarketDay(gameClock("?data=2026-12-31")()));
  assert.ok(!isMarketDay(gameClock("?data=2026-12-25T09:45")()));
  assert.ok(isMassTime(gameClock("?data=2026-12-25T09:45")()));
  assert.ok(Math.abs(+gameClock("?data=boh")() - Date.now()) < 1000);
});
