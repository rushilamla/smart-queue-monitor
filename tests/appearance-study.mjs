import { shirt } from "../src/appearance.ts";
import { readFileSync } from "node:fs";
import { tracker } from "../src/domain.ts";
import { assign } from "../src/assignment.ts";
import { writeFileSync } from "node:fs";
const revision = "e5ae766fab03b804f485d7c95ee1809b94d32dcc";
const results = [];
function iou([x, y, w, h], [a, b, c, d]) {
  const shared =
    Math.max(0, Math.min(x + w, a + c) - Math.max(x, a)) *
    Math.max(0, Math.min(y + h, b + d) - Math.max(y, b));
  return shared / (w * h + c * d - shared);
}
for (const scene of ["TUD-Campus", "TUD-Stadtmitte"]) {
  async function load(name) {
    const r = await fetch(
      "https://raw.githubusercontent.com/cheind/py-motmetrics/" +
        revision +
        "/motmetrics/data/" +
        scene +
        "/" +
        name +
        ".txt",
    );
    if (!r.ok) throw Error(String(r.status));
    return (await r.text())
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split(",").map(Number));
  }
  const gt = await load("gt"),
    detections = await load("test");

  const pixels = readFileSync(".local/mot/" + scene + ".rgb");
  const [width, height] = JSON.parse(
    readFileSync(".local/mot/" + scene + ".json"),
  );
  for (const gaps of [false, true])
    for (const appearance of [false, true]) {
      const step = tracker([]),
        last = new Map();
      let matched = 0,
        switches = 0,
        total = 0,
        absolute = 0;
      const frames = Math.max(
        ...gt.map((r) => r[0]),
        ...detections.map((r) => r[0]),
      );
      for (let i = 1; i <= frames; i++) {
        const truth = gt.filter((r) => r[0] === i && r[6] === 1);
        const boxes = detections
          .filter((r) => r[0] === i)
          .map((r) => [...r.slice(2, 6).map((n) => n / 1000), 0.9])
          .sort((a, b) => a[0] - b[0]);
        if (gaps && (i - 1) % 40 >= 28) boxes.length = 0;
        const rgba = new Uint8ClampedArray(
          pixels.buffer,
          pixels.byteOffset + (i - 1) * width * height * 4,
          width * height * 4,
        );
        const colors = appearance
          ? boxes.map(([x, y, w, h, p]) =>
              shirt(rgba, width, width, height, [
                (x * 1000) / width,
                (y * 1000) / height,
                (w * 1000) / width,
                (h * 1000) / height,
                p,
              ]),
            )
          : undefined;
        const { tracks } = step({ t: i / 25, boxes, colors });
        total += tracks.length;
        absolute += Math.abs(tracks.length - truth.length);
        const matches = assign(
          truth.map((r) =>
            tracks.map((p) => {
              const v = iou(
                p.box,
                r.slice(2, 6).map((n) => n / 1000),
              );
              return v >= 0.5 ? v : 0;
            }),
          ),
        );
        matches.forEach((k, j) => {
          if (k < 0) return;
          const id = truth[j][1],
            pred = tracks[k].id;
          if (last.has(id) && last.get(id) !== pred) switches++;
          last.set(id, pred);
          matched++;
        });
      }
      results.push({
        scene,
        gaps,
        appearance,
        frames,
        groundTruth: gt.filter((r) => r[6] === 1).length,
        total,
        matched,
        switches,
        mae: +(absolute / frames).toFixed(2),
      });
    }
}
console.table(results);
writeFileSync(
  "src/appearanceStudy.ts",
  "export const appearanceStudy=" + JSON.stringify(results) + ";\n",
);
