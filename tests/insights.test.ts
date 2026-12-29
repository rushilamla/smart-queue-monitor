import { insights, paths } from "../src/flowStats";
import { empty, tracker } from "../src/domain";
import test from "node:test";
import assert from "node:assert/strict";
const row = (t: number, waiting: number, serving = 0) => ({
  ...empty,
  t,
  waiting,
  serving,
});
test("alerts require a continuous hold and clear once per episode", () => {
  const data = [
    row(0, 3),
    row(0.2, 0),
    row(0.5, 3),
    row(1.5, 5),
    row(2.5, 3),
    row(3, 4),
    row(4, 0),
  ];
  assert.equal(insights(data.slice(0, 4), 3, 2).incidents.length, 0);
  assert.deepEqual(insights(data, 3, 2).incidents, [
    { start: 0.5, raised: 2.5, end: 4, peak: 5, state: "Cleared" },
  ]);
  assert.equal(insights(data.slice(0, 5), 3, 2).active?.peak, 5);
});
test("gaps split alerts and time weighted occupancy ignores missing time", () => {
  const s = insights(
    [row(0, 2, 1), row(0.5, 4), row(1.5, 4), row(6, 4), row(7, 4)],
    2,
    1,
  );
  assert.equal(s.incidents[0].state, "Gap");
  assert.equal(s.incidents.length, 2);
  assert.equal(s.seconds, 2.5);
  assert.equal(s.avg, 3.6);
  assert.equal(s.occupied, 20);
  assert.equal(s.p95, null);
});
test("flow map uses feet, time cutoff and separate segments for gaps", () => {
  const step = tracker([]);
  const data = [0, 0.1, 0.2, 2].map((t, i) =>
    step({ t, boxes: [[0.01 * i, 0, 0.2, 0.5, 0.9]] }),
  );
  const trails = paths(data, 3);
  assert.equal(trails.length, 2);
  assert.deepEqual(trails[0].points[0], [0.1, 0.5]);
  assert.equal(paths(data, 1).length, 1);
});
