import { staffing } from "../src/staffing";
import test from "node:test";
import assert from "node:assert/strict";
test("applies the budget, threshold and lower-cost tie break", () => {
  const runs = [10, 26, 26, 27, 30].map((h) =>
    Array.from({ length: 30 }, (_, i) => ({ p95: i < h ? 300 : 301 })),
  );
  assert.equal(staffing(runs, 200, 800).best?.counters, 4);
  const constrained = staffing(runs, 200, 600);
  assert.equal(constrained.best, undefined);
  assert.equal(constrained.minimum?.spend, 800);
  assert.equal(constrained.fallback?.counters, 2);
  assert.equal(staffing(runs, 200, 100).fallback, undefined);
});
