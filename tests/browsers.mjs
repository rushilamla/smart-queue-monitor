import { chromium, firefox, webkit } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = await preview({
  configFile: "vite.showcase.js",
  mode: "showcase",
  preview: { port: 8781, host: "127.0.0.1", strictPort: true },
});
const url = "http://127.0.0.1:8781/";
const issues = new Set();
try {
  for (const engine of [chromium, firefox, webkit]) {
    const b = await engine.launch(
      engine === chromium ? { channel: "chrome" } : {},
    );
    try {
      const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      });
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on("console", (e) => {
        if (e.type() === "error" && e.text().includes("Error boundary"))
          errors.push("unexpected recovery");
      });
      p.on("pageerror", (e) => errors.push(e.message));
      const nav = (name) =>
        p.locator("nav").getByRole("button", { name, exact: true }).click();
      await p.goto(url + "#animated");
      await p.getByLabel("Scene time").press("Home");
      await nav("Queues");
      await p.getByRole("button", { name: "Join practice queue" }).tap();
      await p.locator(".ticketPath [data-mine=true]").waitFor();
      await nav("Simulation lab");
      await p.locator(".labTools button").first().click();
      await nav("Forecasts");
      await p.getByText("Held-out performance").waitFor({ timeout: 30000 });
      await p.setViewportSize({ width: 1366, height: 820 });
      await nav("Beat the AI");
      await p.getByText("Run challenge").click();
      await p.getByText("New round", { exact: true }).waitFor();
      await p.keyboard.press("Control+k");
      await p.getByLabel("Search workspace").fill("Project notes");
      await p.keyboard.press("Enter");
      await p.locator(".guide").waitFor();
      await p.locator(".studyStat").first().waitFor();
      console.log(
        engine.name(),
        b.version(),
        "touch, forecasting, challenge, keyboard passed",
      );
      if (engine === chromium) {
        await p.evaluate(
          readFileSync("node_modules/axe-core/axe.min.js", "utf8") + ";void 0",
        );
        for (const [name, target] of [
          ["Project notes", ".guide"],
          ["Queues", ".practiceGrid"],
          ["Live AI", ".dropVideo"],
          ["Operations", ".sensor"],
          ["Forecasts", ".timecards"],
          ["Simulation lab", ".lab"],
          ["Beat the AI", ".arena"],
          ["Product tour", ".cover"],
          ["Tracking demo", ".map"],
        ]) {
          await nav(name);
          await p.locator(target).first().waitFor();
          const found = await p.evaluate(async () => {
            const r = await window.axe.run(document, {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
              },
            });
            return r.violations.flatMap((v) =>
              v.nodes.map((n) => v.id + " " + n.target.join(" ").slice(-65)),
            );
          });
          found.forEach((f) => issues.add(f));
        }
        await nav("Live AI");
        await p.route("**/yolox_nano.onnx", (r) => r.abort());
        await p.locator("input[type=file]").setInputFiles("sample.mp4");
        await p.locator(".problem").waitFor({ timeout: 30000 });
        await p.unroute("**/yolox_nano.onnx");
        await p.getByRole("button", { name: "Stop", exact: true }).click();
        await p.locator("input[type=file]").setInputFiles("sample.mp4");
        await p.locator(".box").first().waitFor({ timeout: 60000 });
        console.log("Recovered after model network failure");
      }
      assert.deepEqual(errors, []);
    } finally {
      await b.close();
    }
  }
} finally {
  console.log("Axe", issues.size, [...issues].slice(0, 24));
  await app.close();
}
if (issues.size) process.exitCode = 1;
