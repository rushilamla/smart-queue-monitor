import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const remote = process.argv[2];
const app = remote
  ? null
  : await preview({
      configFile: "vite.showcase.js",
      mode: "showcase",
      preview: { host: "127.0.0.1", port: 8788, strictPort: true },
    });
const url = remote || "http://127.0.0.1:8788";
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 860 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("requestfailed", (r) => {
    if (r.url().includes("wikimedia")) console.log(r.failure()?.errorText);
  });
  p.setDefaultTimeout(65000);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 140));
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(url + "/#wall");
  for (let n = 1; n <= 3; n++)
    await p.getByLabel("File for feed " + n).setInputFiles("sample.mp4");
  await p.getByText("Start camera", { exact: true }).click();
  await p.waitForFunction(
    () =>
      document.querySelectorAll(".tiles video").length === 4 &&
      document.querySelectorAll(".tiles .box").length > 5,
  );
  console.log(await p.locator(".tiles article small").allTextContents());
  await p.waitForFunction(() =>
    Array.from(document.querySelectorAll(".tiles article")).every((t) =>
      t.innerText.includes("in service"),
    ),
  );
  await p.evaluate(
    () =>
      (window.stream = document
        .querySelectorAll(".tiles video")[3]
        .srcObject.getVideoTracks()[0]),
  );
  for (const width of [1366, 390]) {
    await p.setViewportSize({ width, height: 820 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Wall overflow " + width,
    );
  }
  await click("Stop all feeds");
  await p.waitForFunction(() => window.stream.readyState === "ended");
  console.log("Four simultaneous analyses and camera cleanup passed");
  await p.getByLabel(/Prefer WebGPU/).check();
  await p.locator("input[type=file]").setInputFiles("sample.mp4");
  await p.locator(".box").first().waitFor({ timeout: 65000 });
  console.log(await p.locator(".aiPanel [role=status]").innerText());
  await click("Stop");
  for (const name of ["Street crossing · 15s", "Shibuya · 59s"]) {
    await click(name);
    await p.waitForSelector(".problem,.aiPanel [role=status]", {
      timeout: 15000,
    });
    await p.waitForFunction(
      () =>
        document
          .querySelector(".aiPanel [role=status]")
          ?.textContent.includes("WASM") || document.querySelector(".problem"),
      null,
      { timeout: 45000 },
    );
    console.log(name, await p.locator(".aiPanel [role=status]").innerText());
    assert.equal(await p.locator(".problem").count(), 0);
    await click("Stop");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await app?.close();
}
