import { evaluate, simulatedCheck } from "../src/validation";
import type { Example } from "../src/estimate";
import { readFileSync } from "node:fs";
const rows: Example[] = JSON.parse(readFileSync(0, "utf8"));
const cutoff = 25 * 86400;
console.log(
  "Local January holdout",
  evaluate(
    rows.filter((r) => r.end < cutoff),
    rows.filter((r) => r.start >= cutoff),
  ),
);
console.log("Independent simulation", simulatedCheck());
