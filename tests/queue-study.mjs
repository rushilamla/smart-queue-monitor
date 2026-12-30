import { tracker, percentile } from "../src/domain.ts";
import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium } from "playwright";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const labels = JSON.parse(readFileSync(".local/cad/labels.json", "utf8"));
const paths = readdirSync(".local/cad")
  .filter((s) => s.endsWith(".jpg"))
  .sort();
assert.equal(paths.length, 512);
const worker = readdirSync(".local/queueiq-rushil/assets").find(
  (f) => f.startsWith("inference.worker-") && f.endsWith(".js"),
);
const app = await preview({
  configFile: "vite.showcase.js",
  mode: "showcase",
  preview: { host: "127.0.0.1", port: 8794, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  await p.route("**/fixture", (r) =>
    r.fulfill({ contentType: "text/html", body: "<input type=file multiple>" }),
  );
  await p.goto("http://127.0.0.1:8794/fixture");
  await p.locator("input").setInputFiles(paths.map((s) => ".local/cad/" + s));
  const { frames, load } = await p.evaluate(async (worker) => {
    function create() {
      const w = new Worker("/assets/" + worker, { type: "module" });
      function send(data) {
        return new Promise((resolve, reject) => {
          w.onmessage = (e) =>
            e.data.failed ? reject(Error("Worker failed")) : resolve(e.data);
          w.onerror = () => reject(Error("Worker error"));
          w.postMessage(data);
        });
      }

      return { send, w };
    }
    const { w, send } = create();
    await send({ init: true });
    const c = document.createElement("canvas");
    c.width = c.height = 416;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    const frames = [],
      fixtures = [];
    for (const file of document.querySelector("input").files) {
      const v = await createImageBitmap(file),
        scale = 416 / Math.max(v.width, v.height),
        width = Math.round(v.width * scale),
        height = Math.round(v.height * scale);
      ctx.fillStyle = "#727272";
      ctx.fillRect(0, 0, 416, 416);
      ctx.drawImage(v, 0, 0, width, height);
      const payload = {
        width,
        height,
        rgba: ctx.getImageData(0, 0, 416, 416).data,
      };
      if (fixtures.length < 12) fixtures.push(payload);
      const { boxes, ms } = await send(payload);
      frames.push({ name: file.name, w: v.width, h: v.height, boxes, ms });
      v.close();
    }
    w.terminate();
    const load = [];
    for (const workers of [1, 2, 4]) {
      const batch = Array.from({ length: workers }, create);
      try {
        await Promise.all(
          batch.map(async (b) => {
            await b.send({ init: true });
            await b.send(fixtures[0]);
          }),
        );
        const start = performance.now(),
          latency = [];
        await Promise.all(
          batch.map(async (b) => {
            for (const payload of fixtures) {
              const t = performance.now();
              await b.send(payload);
              latency.push(performance.now() - t);
            }
          }),
        );
        load.push({
          workers,
          frames: latency.length,
          fps: +(12000 / (performance.now() - start)).toFixed(2),
          p95: Math.ceil(
            latency.sort((a, b) => a - b)[Math.ceil(0.95 * latency.length) - 1],
          ),
        });
      } finally {
        batch.forEach((b) => b.w.terminate());
      }
    }
    return { frames, load };
  }, worker);
  const scenes = [];
  for (const [seq, truth] of Object.entries(labels).sort()) {
    if (!truth.some((r) => r[5] === 4)) continue;
    const samples = frames
      .filter((r) => r.name.startsWith(seq + "-"))
      .map((r) => ({ ...r, id: +r.name.split("-")[1].split(".")[0] }))
      .sort((a, b) => a.id - b.id);
    assert.equal(samples.length, new Set(truth.map((r) => r[0])).size);
    const cutoff = Math.ceil(samples.length / 5);
    const fit = truth.filter((r) => r[0] < samples[cutoff].id && r[5] === 4);
    assert.ok(fit.length);
    const { w, h } = samples[0];
    const xs = fit.map((r) => (r[1] + r[3] / 2) / w),
      ys = fit.map((r) => (r[2] + r[4]) / h);
    const zone = [
      Math.min(...xs) - 0.05,
      Math.min(...ys) - 0.05,
      Math.max(...xs) - Math.min(...xs) + 0.1,
      Math.max(...ys) - Math.min(...ys) + 0.1,
    ];
    const step = tracker([zone]);
    const errors = samples
      .map((r, i) => {
        const sample = step({ boxes: r.boxes, t: i * 0.4 });
        const gt = truth.filter((a) => a[0] === r.id);
        return {
          people: Math.abs(sample.tracks.length - gt.length),
          queue: Math.abs(sample.waiting - gt.filter((a) => a[5] === 4).length),
          actual: gt.filter((a) => a[5] === 4).length,
          estimate: sample.waiting,
        };
      })
      .slice(cutoff);
    scenes.push({
      seq,
      calibration: cutoff,
      n: errors.length,
      ...Object.fromEntries(
        ["people", "queue", "actual", "estimate"].map((k) => [
          k,
          errors.reduce((s, e) => s + e[k], 0),
        ]),
      ),
    });
  }
  const report = {
    chrome: browser.version(),
    p95: percentile(
      frames.map((r) => r.ms),
      0.95,
    ),
    load,
    scenes,
  };
  console.log(JSON.stringify(report));
  writeFileSync(
    "src/queueStudy.ts",
    "export const queueStudy=" + JSON.stringify(report) + ";\n",
  );
} finally {
  await browser.close();
  await app.close();
}
