import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".local", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://127.0.0.1:8719");
  await p.waitForSelector(".box");
  await p.waitForFunction(
    () => document.querySelector("video").currentTime > 1.5,
  );
  await click("Pause");
  await p.screenshot({ path: ".local/desktop.png" });
  await p.getByLabel("Seek video").press("End");
  await p.waitForFunction(
    () =>
      document.querySelector("video").currentTime > 20 &&
      !document.querySelector("video").seeking,
  );
  await p.getByLabel("Seek video").press("Home");
  await p.waitForFunction(
    () => document.querySelector("video").currentTime < 0.1,
  );
  await click("Occupancy heatmap");
  await click("Edit zones");
  await click("Suggest queue");
  await p.locator(".editor [role=status]").waitFor();
  await click("Apply");
  await click("Analytics");
  const download = p.waitForEvent("download");
  await click("Export CSV");
  assert.equal((await download).suggestedFilename(), "queueiq-session.csv");
  await click("Methodology");
  await p.getByText("Inspect frame counts").click();
  assert.equal(await p.locator("details tbody tr").count(), 13);
  await click("Simulation lab");
  await click("Pause simulation");
  await p.getByLabel("Double arrivals", { exact: false }).check();
  await click("Apply plan");
  await p.getByLabel("Separate lines for proposed plan").check();
  await p.locator(".lanes").waitFor();
  await p.getByLabel("Customer patience").selectOption("2");
  await p.getByLabel("Simulation speed").selectOption("5");
  await p.locator(".twin svg").waitFor();
  await click("Load observed service time");
  await p
    .locator(".lab [role=status]")
    .filter({ hasText: /session/ })
    .waitFor();
  await p.screenshot({ path: ".local/lab.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  for (const name of [
    "Simulation lab",
    "Methodology",
    "Analytics",
    "Monitor",
  ]) {
    await click(name);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
  }
  await p.screenshot({ path: ".local/mobile.png" });
  await click("Change source");
  await p.locator("dialog input[type=file]").setInputFiles("sample.mp4");
  await p.waitForSelector(".box", { timeout: 45000 });
  console.log("Upload detected");
  await click("Add webcam");
  await p.waitForFunction(
    () => document.querySelector(".secondary video")?.srcObject?.active,
  );
  await p.evaluate(
    () =>
      (window.secondTrack = document
        .querySelector(".secondary video")
        .srcObject.getTracks()[0]),
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Disconnect feed 2");
  await p.waitForFunction(() => window.secondTrack.readyState === "ended");
  assert.equal(await p.locator("video").count(), 1);
  await click("Change source");
  await p.getByText("Use webcam").click();
  await p.waitForFunction(
    () => document.querySelector("video").srcObject?.active,
  );
  await p.evaluate(
    () =>
      (window.fakeTrack = document
        .querySelector("video")
        .srcObject.getTracks()[0]),
  );
  await click("Change source");
  await p.getByText("Clinic reception").click();
  await p.waitForSelector(".box");
  assert.equal(await p.evaluate(() => window.fakeTrack.readyState), "ended");
  assert.deepEqual(errors, []);
  console.log("Smoke passed including simulated camera cleanup");
} finally {
  await browser.close();
}
