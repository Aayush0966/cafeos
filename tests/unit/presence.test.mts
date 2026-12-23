import assert from "node:assert/strict";
import test from "node:test";
import {
  CODE_TURN,
  counterCode,
  isCounterCode,
  judge,
  metresBetween,
} from "../../src/lib/presence.ts";

const cafe = { latitude: 27.6781, longitude: 85.3102, radiusMetres: 150 };
/** A phone this many metres north of the café. */
const phone = (metres: number, accuracy = 10) => ({
  latitude: cafe.latitude + metres / 111195,
  longitude: cafe.longitude,
  accuracy,
});

test("distances are right, near and far", () => {
  assert.ok(Math.abs(metresBetween(cafe, phone(100)) - 100) < 0.5);
  // Kathmandu to Pokhara.
  const far = metresBetween({ latitude: 27.7172, longitude: 85.324 }, { latitude: 28.2096, longitude: 83.9856 });
  assert.ok(Math.abs(far - 142500) < 1500, String(far));
});

test("a phone in the café may order, one down the road may not", () => {
  assert.equal(judge(cafe, phone(0)), "here");
  assert.equal(judge(cafe, phone(140)), "here");
  assert.equal(judge(cafe, phone(400)), "far");
  assert.equal(judge(cafe, phone(5000)), "far");
});

test("being unsure helps a little, and only a little", () => {
  assert.equal(judge(cafe, phone(230, 90)), "here");
  assert.equal(judge(cafe, phone(400, 400)), "far");
  // Claiming to be very unsure must not let anyone in.
  assert.equal(judge(cafe, phone(0, 5000)), "vague");
});

test("a counter code works while it is shown and for one turn after", () => {
  const now = 1_800_000_000_000;
  const code = counterCode("key", now);
  assert.match(code, /^\d{6}$/);
  assert.ok(isCounterCode("key", code, now));
  assert.ok(isCounterCode("key", code, now + CODE_TURN));
  assert.ok(!isCounterCode("key", code, now + 2 * CODE_TURN));
  assert.ok(!isCounterCode("key", code, now - CODE_TURN));
});

test("codes are the café's own, and nothing else passes for one", () => {
  const now = 1_800_000_000_000;
  assert.notEqual(counterCode("one", now), counterCode("two", now));
  for (const wrong of ["", "12345", "1234567", "abcdef", "１２３４５６"])
    assert.ok(!isCounterCode("key", wrong, now));
});
