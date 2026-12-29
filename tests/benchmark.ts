import { readFileSync } from "node:fs";
import { benchmark } from "../src/benchmark";
const { rows, mae, bias } = benchmark(
  JSON.parse(readFileSync("public/replay.json", "utf8")),
);
console.table(rows);
console.log({ mae, bias });
