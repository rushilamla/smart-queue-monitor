import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const app = process.argv[2]
  ? null
  : await preview({
      configFile: "vite.showcase.js",
      mode: "showcase",
      preview: { host: "127.0.0.1", port: 8794, strictPort: true },
    });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(6000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.argv[2] || "http://127.0.0.1:8794", {
    waitUntil: "domcontentloaded",
  });
  await click("Simulation lab");
  await click("Save report");
  await p.getByLabel("Report name").fill("Trial 1");
  await click("Save on device");
  await p.reload({ waitUntil: "domcontentloaded" });
  await click("My reports");
  await p.getByText("Trial 1").click();
  const download = p.waitForEvent("download");
  await click("Download CSV");
  assert.match((await download).suggestedFilename(), /^queueiq-.*csv$/);
  p.once("dialog", (d) => d.accept());
  await click("Delete");
  await p.getByText("Report deleted.").waitFor();
  await click("Close reports");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log("Device report save, reload, export and delete passed");
} finally {
  await browser.close();
  app?.httpServer.close();
}
