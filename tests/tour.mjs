import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
const app = await preview({
  configFile: "vite.showcase.js",
  mode: "showcase",
  preview: { host: "127.0.0.1", port: 8798, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });
const size = { width: 1440, height: 810 };
const context = await browser.newContext({
  viewport: size,
  recordVideo: { dir: ".local", size },
});
try {
  const p = await context.newPage();
  p.setDefaultTimeout(10000);
  await p.route("**/*", (route) =>
    route.request().url().startsWith("http://127.0.0.1:8798")
      ? route.continue()
      : route.abort(),
  );
  const nav = async (name) =>
    p.locator("nav").getByText(name, { exact: true }).click();
  const pause = (ms) => p.waitForTimeout(ms);
  const shot = async (name) =>
    p.screenshot({
      type: "jpeg",
      quality: 85,
      path: "docs/screens/" + name + ".jpg",
    });
  mkdirSync("docs/screens", { recursive: true });
  await p.goto("http://127.0.0.1:8798/#animated");
  await p.locator(".map").waitFor();
  await p.getByLabel("Arrival pattern").selectOption("5");
  await pause(1200);
  await p.screenshot({ path: "web-model/walkthrough.jpg", quality: 87 });
  await shot("monitor");
  await pause(2300);
  await p
    .locator(".analysisGrid")
    .evaluate((el) =>
      el.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  await pause(3000);
  await nav("Forecasts");
  await p.locator(".timecards button").last().click();
  await p
    .locator(".forecastGrid")
    .evaluate((el) =>
      el.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  await pause(1300);
  await shot("forecast");
  await pause(2100);
  await nav("Operations");
  await p.locator(".sensor").first().waitFor();
  await pause(1200);
  await shot("operations");
  await pause(2200);
  await nav("Simulation lab");
  await p
    .locator(".twin")
    .evaluate((el) =>
      el.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  await pause(3300);
  await nav("Beat the AI");
  await p.getByText("Lunch surge", { exact: true }).click();
  await p.locator(".arena select").selectOption("4");
  await pause(1200);
  await p.getByText("Run challenge", { exact: true }).click();
  await pause(2900);
  const video = p.video();
  await context.close();
  await video.saveAs("web-model/walkthrough.webm");
} finally {
  await browser.close();
  await app.close();
}
