import { assign } from "../src/assignment";
import { tracker, type Box } from "../src/domain";
import assert from "node:assert/strict";
import test from "node:test";
test("globally resolves ambiguous, rectangular and gated matches", () => {
  assert.deepEqual(
    assign([
      [0.8, 0.7],
      [0.75, 0],
    ]),
    [1, 0],
  );
  assert.deepEqual(assign([[0.8], [0.9], [0]]), [-1, 0, -1]);
  assert.deepEqual(
    assign([
      [0, 0.9, 0],
      [0, 0, 0],
    ]),
    [1, -1],
  );
  assert.deepEqual(assign([[]]), [-1]);
});
test("competing detections preserve both IDs despite confidence ordering", () => {
  const run = tracker([]);
  const b = (x: number, p: number): Box => [x, 0.1, 0.2, 0.5, p];
  run({ t: 0, boxes: [b(0.3, 0.95), b(0.45, 0.9)] });
  const s = run({ t: 0.2, boxes: [b(0.36, 0.99), b(0.21, 0.75)] });
  assert.deepEqual(
    s.tracks.map((t) => t.id),
    [2, 1],
  );
});
