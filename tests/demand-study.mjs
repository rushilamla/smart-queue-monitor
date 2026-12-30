import { forecast } from "../src/forecast.ts";
import { mean, percentile } from "../src/domain.ts";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
for (const city of ["nyc", "chicago"]) {
  const raw = readFileSync(".local/" + city + ".json");
  const counts = JSON.parse(raw);
  assert.equal(counts.length, 28 * 288);
  const results = forecast({ counts, start: Date.UTC(2024, 0, 1) });
  const round = (x) => +x.toFixed(2);
  const hourly = results.at(-1);
  const history = counts.slice(0, 21 * 288);
  const sums = Array.from({ length: 21 * 24 }, (_, i) =>
    history.slice(i * 12, i * 12 + 12).reduce((a, b) => a + b),
  );
  const staff = (n) => Math.max(1, Math.ceil((n * 12) / (3600 * 0.8)));
  function replay(label, policy) {
    let hours = 0,
      waits = [];
    hourly.trace.forEach(({ actual, predicted }, i) => {
      const n = staff(policy(predicted, i)),
        free = Array(n).fill(0);
      hours += n;
      const k = counts.length - 72 * 12 + i * 12;
      const arrivals = counts.slice(k, k + 12);
      assert.equal(
        arrivals.reduce((a, b) => a + b),
        actual,
      );
      arrivals.forEach((num, j) => {
        for (let a = 0; a < num; a++) {
          const t = j * 300 + ((a + 0.5) * 300) / num;
          const idx = free.indexOf(Math.min(...free)),
            start = Math.max(t, free[idx]);
          waits.push(start - t);
          free[idx] = start + 12;
        }
      });
    });
    return {
      label,
      hours,
      requests: waits.length,
      mean: round(mean(waits)),
      p95: round(percentile(waits, 0.95)),
    };
  }
  const data = {
    hash: createHash("sha256").update(raw).digest("hex"),
    total: counts.reduce((a, b) => a + b),
    scores: results.map((r) => ({
      minutes: r.minutes,
      model: r.name,
      tests: r.tests,
      mae: round(r.mae),
      baseline: round(r.rawRate),
      coverage: round(r.coverage),
    })),
    plans: [
      replay("Fixed · historical mean", () => mean(sums)),
      replay("Fixed · historical P95", () => percentile(sums, 0.95)),
      replay("Previous hour", (_, i) =>
        counts
          .slice(counts.length - 876 + 12 * i, counts.length - 864 + 12 * i)
          .reduce((a, b) => a + b),
      ),
      replay("Forecast", (n) => n),
    ],
  };
  console.log(
    city,
    data.total,
    data.scores.at(-1),
    data.plans.map((p) => [p.hours, p.mean]),
  );
  writeFileSync(
    "src/" + city + "Study.ts",
    "export const " + city + "Study=" + JSON.stringify(data) + ";\n",
  );
}
