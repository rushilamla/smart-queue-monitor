import test from "node:test";
import assert from "node:assert/strict";
import { estimate, journeys, type Observation } from "../src/estimate";
const row = (t: number, waiting = 0, waits: number[] = []): Observation => ({
  t,
  waiting,
  waits,
  services: [],
  detected: waiting,
  serving: 0,
});
test("unknown starts and sparse histories do not generate estimates", () => {
  assert.equal(estimate([]).next, null);
  assert.equal(journeys([row(0), row(5, 0, [5])]).length, 0);
  assert.equal(estimate([row(0, 3), row(1, 4), row(9, 0, [8])]).next, null);
});
test("learns a positive queue effect and refuses extrapolation", () => {
  const data: Observation[] = [];
  for (let i = 0; i < 40; i++) {
    const n = i % 4,
      t = i * 60,
      w = 3 + 5 * n;
    data.push(row(t, n), row(t + 1, n + 1), row(t + 1 + w, 0, [w]));
  }
  const model = estimate([...data, row(2400, 2)]);
  assert.equal(model.tests, 10);
  assert.ok(
    model.learned && model.next !== null && Math.abs(model.next - 13) < 1,
  );
  assert.equal(estimate([...data, row(2400, 10)]).next, null);
});
test("overlapping future outcomes cannot train earlier predictions", () => {
  const data = [
    ...Array.from({ length: 25 }, (_, i) => row(i, i)),
    row(
      50,
      0,
      Array.from({ length: 24 }, (_, i) => 49 - i),
    ),
  ];
  assert.equal(estimate(data).tests, 0);
});
