import test from "node:test";
import assert from "node:assert/strict";
import { answer, classify } from "../src/operations";
import { match, shifts, evaluate } from "../src/game";
test("questions route locally and abstain when unsupported", () => {
  for (const [q, k] of Object.entries({
    "Peak queue": "queue",
    "Wait time": "wait",
    "Congestion alerts": "alert",
    Throughput: "flow",
    "What should I do next?": "staff",
    "Staffing recommendation": "staff",
    "Compare waits": "wait",
    "Hourly cost": "budget",
    Completed: "flow",
    "How many counters should I open?": "staff",
  }))
    assert.equal(classify(q), k, q);
  for (const q of [
    "delete queue",
    "forecast waits tomorrow",
    "who is waiting",
    "weather",
  ])
    assert.equal(classify(q), undefined);
  assert.match(
    answer("wait time", { source: "Video", summary: { Samples: 5 } }),
    /No completed/,
  );
  assert.match(
    answer("peak queue", {
      source: "Clinic",
      summary: { Samples: 1, "Peak queue": 7 },
    }),
    /Peak queue 7/,
  );
});
test("paired challenge enforces budget, replays and permits wins on fresh simulated hours", () => {
  const s = shifts[1],
    p = { counters: 4, separate: false };
  const r = match(s, p, 0);
  assert.ok(r.you.score > r.ai.score);
  assert.equal(r.you.total, r.ai.total);
  assert.deepEqual(match(s, r.ai, 0).you, r.ai);
  assert.notEqual(match(s, p, 1).you.total, r.you.total);
  assert.throws(() => evaluate(s, { ...p, counters: 6 }, 1, 1));
});
