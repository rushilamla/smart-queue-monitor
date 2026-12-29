import test from "node:test";
import assert from "node:assert/strict";
import {
  demoHistory,
  historyCSV,
  parseDemand,
  forecast,
  parseWaits,
  waitForecast,
  waitsCSV,
} from "../src/forecast";
test("demand CSV validates continuity, counts and size", () => {
  const demo = demoHistory(),
    csv = historyCSV(demo);
  assert.deepEqual(parseDemand(csv), demo);
  assert.throws(() => parseDemand(csv.replace("12:05Z", "12:00Z")), /Gap/);
  assert.throws(() => parseDemand(csv.replace(/Z,\d+/, "Z,-1")), /Invalid/);
  assert.throws(() => parseDemand("timestamp,arrivals\n"), /14/);
});
test("final observation cannot leak into fitting, calibration or its own prediction", () => {
  const demo = demoHistory(),
    a = forecast(demo);
  demo.counts[demo.counts.length - 1] += 400;
  const b = forecast(demo);
  assert.deepEqual(
    a.map((r) => r.minutes),
    [5, 15, 30, 60],
  );
  a.forEach((r, i) => {
    assert.equal(r.name, b[i].name);
    assert.equal(r.radius, b[i].radius);
    assert.equal(r.trace.at(-1)?.predicted, b[i].trace.at(-1)?.predicted);
    assert.ok(b[i].mae > r.mae);
    assert.equal(r.tests, 4320 / r.minutes);
    assert.ok(
      r.point >= (a[i - 1]?.point ?? 0) &&
        r.low <= r.point &&
        r.high >= r.point,
    );
    assert.equal(r.scores.length, 4);
    assert.ok(r.mae < r.rawRate);
  });
});
test("wait CSV preserves chronological splits and the sample results", () => {
  const csv = waitsCSV(),
    r = waitForecast(csv);
  assert.deepEqual(r, waitForecast());
  assert.ok(
    r.tests > 0 &&
      r.mae < r.scores.find((s) => s.name === "Historical mean")!.mae,
  );
  assert.throws(() => parseWaits(csv.replace(/\n[^,]+,/, "\n-1,")));
  const delayed =
    "arrival_seconds,ahead,wait_seconds\n" +
    Array.from({ length: 400 }, (_, i) => i + ",2,900").join("\n");
  assert.throws(() => waitForecast(delayed), /Too few/);
});
