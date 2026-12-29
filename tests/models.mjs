import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { forecast, demoHistory, waitForecast } from "../src/forecast.ts";
const blocks = [];
const capture = (train, test) => blocks.push({ train, test });
const demand = forecast(demoHistory(), capture),
  wait = waitForecast(undefined, capture);
const result = JSON.parse(
  execFileSync(process.env.PYTHON || "python", ["tests/models.py"], {
    input: JSON.stringify(blocks),
    encoding: "utf8",
  }),
);
console.table(
  [...demand, wait].map((r, i) => ({
    target: r.minutes ?? "Wait",
    selected: r.name,
    MAE: r.mae.toFixed(2),
    ...result.scores[i],
  })),
);
writeFileSync(
  "src/offlineScores.ts",
  "// Generated from synthetic data by tests/models.mjs\nexport const offlineScores=" +
    JSON.stringify(result) +
    ";\n",
);
