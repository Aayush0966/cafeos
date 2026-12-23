import assert from "node:assert/strict";
import test from "node:test";
import { canCancel, lastStatus, minutesNeeded, nextStatus } from "../../src/lib/progress.ts";

test("an order moves one step at a time, and stops at served", () => {
  assert.equal(nextStatus("PLACED"), "ACCEPTED");
  assert.equal(nextStatus("SERVED"), null);
  assert.equal(nextStatus("CANCELLED"), null);

  assert.equal(lastStatus("PLACED"), null);
  assert.equal(canCancel("READY"), false);
});

test("the slowest dish decides the wait, plus a little for each order in front", () => {
  assert.equal(minutesNeeded([4, 15, 3], 0), 15);
  assert.equal(minutesNeeded([4], 3), 10);
  assert.equal(minutesNeeded([], 0), 1);
  assert.equal(minutesNeeded([15], 80), 90);
});
