import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  const start = Date.now();
  const consoleFailures = [];
  p.on("console", (e) => {
    if (e.type() === "error") consoleFailures.push(e.type());
  });
  await p.goto("https://queueiq-rushil.vercel.app/#tour", {
    waitUntil: "domcontentloaded",
  });
  await p.locator(".cover button").first().waitFor();
  console.log("Fresh browser to tour controls (ms)", Date.now() - start);
  await p.locator("nav").getByText("Operations").click();
  await p.locator(".sensor").first().waitFor();
  assert.equal(await p.locator(".sensor").count(), 4);
  await p.locator("nav").getByText("Forecasts").click();
  await p.getByText("Held-out performance").waitFor();
  await p.locator("nav").getByText("Project notes").click();
  await p.locator(".studyStat").first().waitFor();
  await p.locator("nav").getByText("Queues").click();
  await p.getByRole("button", { name: "Join practice queue" }).click();
  await p.locator(".ticketPath [data-mine=true]").waitFor();
  await p.locator("nav").getByText("Tracking demo").click();
  await p.locator(".box").first().waitFor();
  assert.equal(await p.locator(".problem").count(), 0);
  assert.deepEqual(consoleFailures, []);
  assert.deepEqual(errors, []);
  console.log("Release health passed");
} finally {
  await browser.close();
}
