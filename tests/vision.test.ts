import { tracker, empty, type Box } from "../src/domain";
import { discover } from "../src/discovery";
import { contains } from "../src/geometry";
import { insights } from "../src/flowStats";
import { visionResults } from "../src/visionResults";
import { benchmark } from "../src/benchmark";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
test("weak evidence needs an established trajectory and cannot resurrect a lost ID", () => {
  const step = tracker([]);
  const run = (t: number, c: number) =>
    step({ t, boxes: [[0.1, 0.1, 0.1, 0.3, c]] }).tracks;
  assert.equal(run(0, 0.27).length, 0);
  const id = run(0.2, 0.9)[0].id;
  run(0.4, 0.9);
  run(0.6, 0.9);
  assert.equal(run(0.8, 0.27)[0].id, id);
  assert.equal(run(1.9, 0.27).length, 0);
});
test("diagonal suggestions exclude off-axis visitors", () => {
  const step = tracker([]);
  const rows = Array.from({ length: 13 }, (_, i) =>
    step({
      t: i / 5,
      boxes: [0.2, 0.33, 0.46].map((x) => [x, x, 0.08, 0.2, 0.9] as Box),
    }),
  );
  const z = discover(rows, [0.2, 0.6, 0.06, 0.06]);
  assert.ok(z && contains(z, 0.37, 0.53) && !contains(z, 0.24, 0.63));
});
test("only sustained visible departures qualify", () => {
  const p = tracker([])({ t: 0, boxes: [[0, 0, 0.1, 0.5, 0.9]] }).tracks[0];
  const count = (zones: number[]) =>
    insights(
      zones.map((zone, t) => ({
        ...empty,
        t,
        tracks: zone === -2 ? [] : [{ ...p, zone }],
      })),
      4,
      3,
    ).departures;
  assert.equal(count([0, 0, 0, 0, -1, -1, -1, -1, -1]), 1);
  for (const interruption of [-2, 0, 1])
    assert.equal(count([0, 0, 0, 0, -1, interruption, -1, -1]), 0);
});
test("published clinic counts reproduce from saved detections", () =>
  assert.deepEqual(
    benchmark(JSON.parse(readFileSync("public/replay.json", "utf8"))),
    visionResults.local,
  ));
