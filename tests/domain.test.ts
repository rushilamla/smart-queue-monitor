import test from "node:test";
import assert from "node:assert/strict";
import { tracker, simulate, at, empty } from "../src/domain";
const create = () =>
  tracker([
    [0.2, 0, 0.2, 1],
    [0.4, 0, 0.2, 1],
  ]);
test("wait and service use separate transitions and video seconds", () => {
  const step = create();
  const rows = [0.15, 0.24, 0.3, 0.36, 0.44, 0.5, 0.53, 0.58, 0.64].map(
    (x, t) => step({ t, boxes: [[x - 0.15, 0, 0.3, 0.9, 0.9]] }),
  );
  assert.deepEqual(
    rows.flatMap((r) => r.waits),
    [3],
  );
  assert.deepEqual(
    rows.flatMap((r) => r.services),
    [4],
  );
  assert.equal(at(rows, 3.99), rows[3]);
  assert.equal(at(rows, -1), empty);
});
test("lost tracks and incomplete observations are censored", () => {
  const step = create();
  step({ t: 0, boxes: [[0.2, 0, 0.3, 0.9, 0.99]] });
  assert.deepEqual(step({ t: 1, boxes: [[0.3, 0, 0.3, 0.9, 0.99]] }).waits, []);
  assert.deepEqual(step({ t: 3, boxes: [] }).services, []);
});
test("paired FIFO simulations preserve demand and cannot delay service with another counter", () => {
  const a = simulate(90, 120, 2),
    b = simulate(90, 120, 3);
  assert.ok(a.people.length > 50);
  a.people.forEach((p, i) => {
    assert.equal(p.enter, b.people[i].enter);
    assert.ok(b.people[i].start <= p.start);
  });
  assert.deepEqual(a, simulate(90, 120, 2));
  assert.equal(simulate(0, 120, 2).avg, 0);
});

test("weak detections sustain a confirmed track but cannot start one", () => {
  const step = create();
  const observe = (t: number, score: number, x = 0.1) =>
    step({ t, boxes: [[x, 0, 0.2, 0.8, score]] }).tracks;
  assert.equal(observe(0, 0.4).length, 0);
  const id = observe(0.2, 0.9)[0].id;
  observe(0.4, 0.9);
  assert.equal(observe(0.6, 0.38)[0].id, id);
  assert.equal(observe(0.8, 0.38, 0.7).length, 0);
  assert.equal(observe(1.4, 0.4).length, 0);
});

test("motion predicts a moving person after a dropped sample", () => {
  const step = create();
  const move = (t: number, x: number) =>
    step({ t, boxes: [[x, 0, 0.12, 0.8, 0.9]] }).tracks[0].id;
  const id = move(0, 0.1);
  assert.equal(move(0.2, 0.15), id);
  assert.equal(move(0.4, 0.2), id);
  assert.equal(step({ t: 0.6, boxes: [] }).tracks.length, 0);
  assert.equal(move(0.8, 0.3), id);
  assert.notEqual(move(2, 0.3), id);
});
