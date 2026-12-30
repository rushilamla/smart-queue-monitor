import { tracker, mean } from "../src/domain.ts";
import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium } from "playwright";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const paths = readdirSync(".local/mot")
  .filter((s) => s.endsWith(".jpg"))
  .sort();
assert.equal(paths.length, 250);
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
  await p.locator("input").setInputFiles(paths.map((s) => ".local/mot/" + s));
  const frames = await p.evaluate(async (worker) => {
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
    const frames = [];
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

      const { boxes, ms } = await send(payload);
      frames.push({ name: file.name, w: v.width, h: v.height, boxes, ms });
      v.close();
    }
    w.terminate();
    return frames;
  }, worker);
  const results = [];
  for (const scene of ["TUD-Campus", "TUD-Stadtmitte"]) {
    const gt = await fetch(
      "https://raw.githubusercontent.com/cheind/py-motmetrics/e5ae766fab03b804f485d7c95ee1809b94d32dcc/motmetrics/data/" +
        scene +
        "/gt.txt",
    );
    assert.ok(gt.ok);
    const labels = (await gt.text())
      .trim()
      .split(/\r?\n/)
      .map((r) => r.split(",").map(Number))
      .filter((r) => r[6] === 1);
    const step = tracker([]);
    const errors = frames
      .filter((f) => f.name.startsWith(scene))
      .map((f, i) => {
        const n = step({ boxes: f.boxes, t: i / 25 }).tracks.length;
        return n - labels.filter((r) => r[0] === i + 1).length;
      });
    results.push({
      scene,
      n: errors.length,
      mae: +mean(errors.map(Math.abs)).toFixed(2),
      bias: +mean(errors).toFixed(2),
    });
  }
  console.log(results);
  writeFileSync(
    "src/transferStudy.ts",
    "export const transferStudy=" + JSON.stringify(results) + ";\n",
  );
} finally {
  await browser.close();
  await app.close();
}
