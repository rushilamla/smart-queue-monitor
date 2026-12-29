import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const host = await browser.newPage();
  const phone = await browser.newPage({
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 820 },
  });
  for (const p of [host, phone]) {
    p.setDefaultTimeout(18000);
    p.on("pageerror", (e) => console.log(e.message));
  }
  const click = (t) => host.getByRole("button", { name: t }).click();
  await host.goto(process.env.QUEUEIQ_TEST_URL);
  await host.waitForSelector(".box");
  await click("Edit zones");
  await click("Polygon");
  const scene = host.locator(".scene");
  await scene.scrollIntoViewIfNeeded();
  const b = await scene.boundingBox();
  for (const [x, y] of [
    [0.65, 0.45],
    [0.96, 0.4],
    [0.94, 0.94],
    [0.78, 0.76],
    [0.65, 0.94],
  ])
    await host.mouse.click(b.x + b.width * x, b.y + b.height * y);
  assert.equal(await scene.locator("circle").count(), 5);
  await click("Finish polygon");
  await click("Apply");
  assert.equal(
    (await scene.locator("polygon").first().getAttribute("points")).split(" ")
      .length,
    5,
  );
  await click("Change source");
  await click("Pair smartphone");
  const request = await host.waitForSelector('img[alt="Phone pairing QR"]');
  assert.ok(await request.evaluate((img) => img.naturalWidth > 0));
  await host.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (value) => (window.testLink = value) },
    }),
  );
  await click("Copy pairing link");
  const url = await host.evaluate(() => window.testLink);
  assert.equal(new URL(url).hostname, "127.0.0.1");
  assert.equal(
    (await phone.request.get(new URL("/api/sessions", url).href)).status(),
    404,
  );
  assert.equal(
    (await phone.request.get(new URL("/offer", url).href)).status(),
    403,
  );
  await phone.goto(url);
  await phone.getByText("Start camera").click();
  await host.getByText("Disconnect phone").waitFor();
  await host.waitForFunction(
    () =>
      document.querySelector("video").videoWidth > 0 &&
      document.querySelector("video").srcObject?.active,
  );
  await host.waitForResponse((r) => r.url().endsWith("/api/detect") && r.ok());
  await click("Disconnect phone");
  await host.waitForSelector(".box");
  await phone.waitForFunction(() => !document.querySelector("video").srcObject);
  console.log(
    "Polygon drawing, isolated pairing, WebRTC video, inference and disconnect passed",
  );
} finally {
  await browser.close();
}
