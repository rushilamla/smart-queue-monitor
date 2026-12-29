import test from "node:test";
import assert from "node:assert/strict";
import { polygon, contains, conflict } from "../src/geometry";
import { tracker } from "../src/domain";
test("concave boundaries and disjoint zones with overlapping bounds", () => {
  const l = polygon([
    [0, 0],
    [1, 0],
    [1, 0.3],
    [0.3, 0.3],
    [0.3, 1],
    [0, 1],
  ])!;
  assert.ok(contains(l, 0.3, 0.7));
  assert.equal(contains(l, 0.6, 0.7), false);
  assert.equal(conflict(l, [0.5, 0.5, 0.2, 0.2]), false);
  assert.ok(conflict(l, [0.2, 0.4, 0.2, 0.2]));
  assert.equal(
    tracker([l])({ t: 0, boxes: [[0.5, 0, 0.2, 0.7, 0.9]] }).waiting,
    0,
  );
});
test("reject self-crossings and tiny regions", () => {
  assert.equal(
    polygon([
      [0, 0],
      [1, 1],
      [0, 1],
      [0.7, 0],
    ]),
    null,
  );
  assert.equal(
    polygon([
      [0, 0],
      [0.01, 0],
      [0, 0.01],
    ]),
    null,
  );
});
