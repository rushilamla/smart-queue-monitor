import { header, evaluatePilot } from "../src/pilot";
import test from "node:test";
import assert from "node:assert/strict";
test("independent pilot metrics preserve signed error and undefined rates", () => {
  const r = evaluatePilot(header + "\n1,4,3,0,0\n2,4,6,0,0");
  assert.equal(r.precision, null);
  assert.equal(r.recall, null);
  assert.equal(r.mae, 1.5);
  assert.equal(r.bias, 0.5);
  assert.throws(() => evaluatePilot(header + "\n1,4,3,0,0\n1,4,6,0,0"));
  const alerts = evaluatePilot(header + "\n1,2,2,1,1\n2,2,3,0,1");
  assert.equal(alerts.precision, 0.5);
  assert.equal(alerts.recall, 1);
});
