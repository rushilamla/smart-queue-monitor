import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, simulatedCheck } from "../src/validation";
test("rejects future information and touching splits", () => {
  const x = { start: 0, end: 4, seconds: 4, ahead: 0 };
  assert.throws(() => evaluate([x], [{ ...x, start: 4 }]));
});
test("independent simulated shifts improve on the constant baseline", () => {
  const r = simulatedCheck();
  assert.ok(r.test > 500 && r.mae < r.baseline);
});
