import assert from "node:assert/strict";
import test from "node:test";
import { dayAt, isDay, shiftDay, spanOf } from "../../src/lib/days.ts";

test("a day in Kathmandu starts at 18:15 UTC the evening before", () => {
  const { from, to } = spanOf("2026-12-23", "Asia/Kathmandu");
  assert.equal(from.toISOString(), "2026-12-22T18:15:00.000Z");
  assert.equal(to.toISOString(), "2026-12-23T18:15:00.000Z");
  assert.equal(dayAt(from, "Asia/Kathmandu"), "2026-12-23");
});

test("the days when clocks change are 23 and 25 hours long", () => {
  const hours = (day: string) => {
    const { from, to } = spanOf(day, "Europe/London");
    return (to.getTime() - from.getTime()) / 3600000;
  };
  assert.deepEqual([hours("2026-03-29"), hours("2026-10-25")], [23, 25]);
});

test("only real dates are accepted", () => {
  assert.equal(isDay("2026-02-30"), false);
  assert.equal(isDay("yesterday"), false);
  assert.equal(isDay(["2026-02-03"]), false);
  assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
});
