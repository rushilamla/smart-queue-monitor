import test from "node:test";
import assert from "node:assert/strict";
import { shirt, similarity } from "../src/appearance";
import { tracker, type Box } from "../src/domain";
const red = new Uint8Array(64),
  blue = new Uint8Array(64);
red[48] = 64;
blue[3] = 64;
test("body colours are normalised even at a clipped boundary", () => {
  assert.deepEqual(
    shirt(new Uint8ClampedArray([255, 0, 0, 255]), 1, 1, 1, [0, 0, 1, 1, 1]),
    red,
  );
  assert.equal(similarity(red, blue), 0);
});
test("colour relinks a short partial overlap but never adds an absent track", () => {
  const step = tracker([]),
    box: Box = [0, 0, 0.2, 0.5, 1];
  for (const t of [0, 0.1]) step({ t, boxes: [box], colors: [red] });
  assert.equal(step({ t: 0.2, boxes: [] }).tracks.length, 0);
  assert.equal(
    step({ t: 0.4, boxes: [[0.15, 0, 0.2, 0.5, 1]], colors: [red] }).tracks[0]
      .id,
    1,
  );
  assert.notEqual(step({ t: 2, boxes: [box], colors: [red] }).tracks[0].id, 1);
});
