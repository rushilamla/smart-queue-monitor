import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const remote = process.argv[2];
const app = remote
  ? null
  : await preview({
      configFile: "vite.showcase.js",
      mode: "showcase",
      preview: { host: "127.0.0.1", port: 8793, strictPort: true },
    });
const url = remote || "http://127.0.0.1:8793";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/\/api\/|sample.mp4|replay.json/.test(r.url())) errors.push(r.url());
  });
  p.setDefaultTimeout(9000);
  await p.goto(url);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("Pause");
  console.log(await p.locator(".metrics").first().innerText());
  await p.screenshot({ path: ".local/public.png" });
  await p.getByLabel("Arrival pattern").selectOption("5");
  await p.getByLabel("Scene time").press("End");
  await p.locator("summary").click();
  const dl = p.waitForEvent("download");
  await click("Export CSV");
  await dl;
  await click("Open simulation lab");
  await p.locator(".twin").waitFor();
  await p.getByLabel("Separate lines", { exact: false }).check();
  await p.setViewportSize({ width: 390, height: 844 });
  for (const tab of ["Simulation lab", "Project notes", "Tracking demo"]) {
    await p.locator("nav").getByText(tab).click();
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      tab,
    );
  }
  assert.deepEqual(errors, []);
  console.log("Verified", url);
} finally {
  await browser.close();
  app?.httpServer.close();
}
