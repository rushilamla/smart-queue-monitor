import test from "node:test";
import assert from "node:assert/strict";
import { discover } from "../src/discovery";
import { tracker, type Box } from "../src/domain";
function scene(speed = 0) {
  const step = tracker([]);
  return Array.from({ length: 13 }, (_, i) =>
    step({
      t: i / 5,
      boxes: [0.2, 0.35, 0.5].map(
        (x, j) => [x + (j === 2 ? speed * i : 0), 0.3, 0.1, 0.5, 0.85] as Box,
      ),
    }),
  );
}
test("suggests a stable line only after sufficient evidence and protects service area", () => {
  assert.ok(discover(scene(), [0, 0, 0.1, 0.1]));
  assert.equal(discover(scene().slice(0, 5), [0, 0, 0.1, 0.1]), null);
  assert.equal(discover(scene(), [0.39, 0.77, 0.1, 0.1]), null);
  assert.equal(discover(scene(0.01), [0, 0, 0.1, 0.1]), null);
});
test("vertical motion reconnects after a missing detection", () => {
  const step = tracker([]);
  const at = (t: number, y: number) =>
    step({ t, boxes: [[0.2, y, 0.1, 0.2, 0.9]] }).tracks[0].id;
  const id = at(0, 0.1);
  at(0.2, 0.18);
  at(0.4, 0.26);
  step({ t: 0.6, boxes: [] });
  assert.equal(at(0.8, 0.42), id);
});
