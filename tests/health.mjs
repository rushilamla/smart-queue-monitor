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
  assert.deepEqual(errors, []);
  console.log("Release health passed");
} finally {
  await browser.close();
}
