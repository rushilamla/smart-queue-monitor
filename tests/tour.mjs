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

  const start = Date.now();
  async function until(seconds) {
    await pause(Math.max(0, start + seconds * 1000 - Date.now()));
  }
  await until(9.5);
  await nav("Simulation lab");
  await until(14);
  await p
    .locator(".twin")
    .evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" }));
  await until(19.5);
  await nav("Forecasts");
  await p.locator(".timecards button").last().waitFor();
  await until(24);
  await p.locator(".timecards button").last().click();
  await p
    .locator(".forecastGrid")
    .first()
    .evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" }));
  await until(26);
  await shot("forecast");
  await until(29.5);
  await nav("Project notes");
  await until(39.5);
  await p.getByRole("button", { name: "Chicago", exact: true }).click();
  await p
    .getByRole("heading", { name: "Staffing trade-offs", exact: true })
    .evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "start" }));
  await until(49.5);
  await nav("Beat the AI");
  await until(51);
  await p.getByText("Lunch surge", { exact: true }).click();
  await p.locator(".arena select").selectOption("4");
  await until(54);
  await p.getByText("Run challenge", { exact: true }).click();
  await until(60.5);
  const video = p.video();
  await context.close();
  await video.saveAs(".local/tour-raw.webm");
  const other = await browser.newPage({ viewport: size });
  await other.goto("http://127.0.0.1:8798/#operations");
  await other.locator(".sensor").first().waitFor();
  await other.screenshot({ path: "docs/screens/operations.jpg", quality: 85 });
} finally {
  await browser.close();
  await app.close();
}
