import { simulate } from "../src/domain";
import { historical } from "../src/HistoryInput";
import test from "node:test";
import assert from "node:assert/strict";
test("counter break defers new starts and preserves arrivals", () => {
  for (const separate of [false, true]) {
    const run = (breaks: boolean) =>
      simulate(130, 100, 3, 42, true, separate, Infinity, breaks);
    const a = run(false),
      b = run(true);
    assert.deepEqual(
      a.people.map((p) => p.enter),
      b.people.map((p) => p.enter),
    );
    assert.ok(
      b.people.every((p) => p.lane !== 2 || p.start < 1200 || p.start >= 1800),
    );
    assert.ok(b.avg > a.avg);
  }
});
test("calibration uses comparable hours and refuses invalid rates", () => {
  const header = "arrivals,service_seconds,patience_minutes\n";
  assert.deepEqual(historical(header + "75,90,5\n85,96,7"), [80, 93, 6]);
  assert.throws(() => historical(header + "-1,40,7"));
});
