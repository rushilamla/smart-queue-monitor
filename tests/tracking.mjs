import { tracker } from "../src/domain.ts";
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
const scenes = Array.from({ length: 24 }, (_, s) =>
  Array.from({ length: 36 }, (_, i) => {
    const people = [];
    for (let j = 0; j < 4; j++) {
      if ((i + 3 * j + s) % 19 < 1 + (s % 4) && i > 4) continue;
      const x = [
        0.09 + i * 0.021,
        0.83 - i * 0.021,
        0.36 + 0.16 * Math.sin(i * 0.18),
        0.55,
      ][j];
      const y = [0.12, 0.12 + 0.042 * (s % 5), 0.55, 0.59][j];
      people.push({
        id: j,
        b: [
          x + 0.004 * Math.sin(s + i * 7 + j),
          y,
          0.08,
          0.29,
          (i + 2 * j + s) % 11 < 2 && i > 2 ? 0.27 : 0.88,
        ],
      });
    }
    if (i % 2) people.reverse();
    return {
      t: i / 5,
      boxes: people.map((p) => p.b),
      ids: people.map((p) => p.id),
    };
  }),
);
mkdirSync(".local", { recursive: true });
writeFileSync(".local/scenes.json", JSON.stringify(scenes));
execFileSync(process.env.PYTHON || "python", ["tests/compare.py"], {
  stdio: "inherit",
});
const outputs = JSON.parse(readFileSync(".local/reference.json"));
for (const legacy of [true, false]) {
  outputs[legacy ? "previous" : "current"] = scenes.map((scene) => {
    const step = tracker([], legacy);
    return scene.map((f) =>
      step(f).tracks.map((p) => [f.boxes.indexOf(p.box), p.id]),
    );
  });
}
const report = {};
for (const [name, runs] of Object.entries(outputs)) {
  let supplied = 0,
    matched = 0,
    switches = 0;
  runs.forEach((run, s) => {
    const last = new Map();
    run.forEach((pairs, i) => {
      const { ids } = scenes[s][i];
      supplied += ids.length;
      for (const [index, id] of pairs) {
        const truth = ids[index];
        if (truth === undefined) throw Error("Missing detection index");
        if (last.has(truth) && last.get(truth) !== id) switches++;
        last.set(truth, id);
        matched++;
      }
    });
  });
  report[name] = { supplied, matched, switches };
}
console.table(report);
writeFileSync(".local/tracking.json", JSON.stringify(report));
