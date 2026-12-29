import { decode, planes } from "../src/yolox";
import assert from "node:assert/strict";
import test from "node:test";
test("BGR order and planar offsets", () => {
  const pixels = new Uint8ClampedArray(416 * 416 * 4);
  pixels.set([42, 70, 90, 255]);
  const all = planes(pixels);
  assert.deepEqual([all[0], all[416 ** 2], all[2 * 416 ** 2]], [90, 70, 42]);
});
test("maps padded model coordinates, suppresses duplicates and ignores non-person output", () => {
  const data = new Float32Array(3549 * 85);
  data.set([1, 1, 0, 0, 0.9, 0.9]);
  data.set([0, 1, 0, 0, 0.8, 0.9], 85);
  data.set([1, 1, 0, 0, 0.99, 0, 0.99], 170);
  data.set([0, 0, 0, 0, 0.98, 0.99], 52 * 45 * 85);
  const boxes = decode(data, 416, 208);
  assert.equal(boxes.length, 1);
  assert.deepEqual(boxes[0].slice(0, 4), [4 / 416, 4 / 208, 8 / 416, 8 / 208]);
});
