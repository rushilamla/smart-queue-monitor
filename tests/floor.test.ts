import { rectify, crossings } from "../src/floor";
import test from "node:test";
import assert from "node:assert/strict";
test("rectifies a trapezoid and ignores crossings outside the floor", () => {
  const p = rectify([
    0,
    0,
    1,
    1,
    [
      [0.2, 0],
      [0.8, 0],
      [1, 1],
      [0, 1],
    ],
  ])!;
  assert.ok(Math.abs(p([0.5, 0.375])![1] - 0.5) < 1e-6);
  assert.equal(p([0.1, 0]), null);
  assert.deepEqual(
    crossings(
      [[0.2, 0.5], [0.51, 0.5], [0.6, 0.5], [0.3, 0.5], null, [0.9, 0.5]],
      0.5,
    ),
    { forward: 1, reverse: 1 },
  );
  assert.equal(
    rectify([
      0,
      0,
      1,
      1,
      [
        [0, 0],
        [1, 0],
        [0.1, 0.1],
        [0, 1],
      ],
    ]),
    null,
  );
});
