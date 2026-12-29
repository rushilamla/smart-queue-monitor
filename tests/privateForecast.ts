// Optional local benchmark only. No data or results are bundled.
import { readFileSync } from "node:fs";
import { forecast, waitForecast } from "../src/forecast";
const { counts, waits }: { counts: number[]; waits: number[][] } = JSON.parse(
  readFileSync(0, "utf8"),
);
const history = { counts, start: Date.UTC(1999, 0, 1) };
const demand = forecast(history);
const wait = waitForecast(
  ["arrival_seconds,ahead,wait_seconds", ...waits.map((r) => r.join(","))].join(
    "\n",
  ),
);
console.table(
  [...demand, wait].map((r) => ({
    target: "minutes" in r ? r.minutes : "Served wait",
    model: r.name,
    mae: r.mae,
    baseline:
      "rawRate" in r
        ? r.rawRate
        : r.scores.find((s) => s.name === "Historical mean")?.mae,
    coverage: r.coverage,
    n: r.tests,
  })),
);
