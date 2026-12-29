import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "../src/domain";
test("impatient customers leave without using a service slot or improving the target artificially", () => {
  for (const separate of [true, false]) {
    const a = simulate(180, 180, 2, 42, true, separate, 60);
    assert.ok(a.people.some((p) => p.left));
    assert.ok(a.p95 > 300);
    assert.equal(
      a.people.filter((p) => !p.left && p.end <= 3600).length,
      a.done,
    );
    for (const p of a.people.filter((p) => p.left))
      assert.equal(p.end, p.enter + 60);
    for (const [m, count] of a.series.entries()) {
      const arrived = a.people.filter((p) => p.enter <= m * 60);
      assert.equal(
        arrived.length,
        count + arrived.filter((p) => p.start <= m * 60).length,
      );
    }
  }
});
