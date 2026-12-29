import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "../src/domain";
test("separate lines preserve demand, obey lane FIFO and choose a shortest line", () => {
  const separate = simulate(115, 100, 3, 42, true, true);
  const shared = simulate(115, 100, 3, 42, true, false);
  separate.people.forEach((p, i) => {
    const earlier = separate.people.slice(0, i);
    const sizes = [0, 1, 2].map(
      (lane) =>
        earlier.filter((q) => q.lane === lane && q.end > p.enter).length,
    );
    assert.equal(sizes[p.lane], Math.min(...sizes));
    assert.ok(earlier.every((q) => q.lane !== p.lane || q.end <= p.start));
    assert.equal(shared.people[i].enter, p.enter);
    assert.ok(
      Math.abs(
        shared.people[i].end - shared.people[i].start - (p.end - p.start),
      ) < 1e-8,
    );
  });
  assert.deepEqual(simulate(80, 80, 1, 42, false, true), simulate(80, 80, 1));
});
