import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { preview } from "vite";
execFileSync(process.env.PYTHON || "python", ["tests/camera_fixture.py"]);
const remote = process.argv[2];
const app = remote
  ? null
  : await preview({
      configFile: "vite.showcase.js",
      mode: "showcase",
      preview: { host: "127.0.0.1", port: 8793, strictPort: true },
    });
const url = remote || "http://127.0.0.1:8793";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--use-file-for-fake-video-capture=" + resolve(".local/camera.y4m"),
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 220));
  });
  p.context().on("request", (r) => {
    if (r.method() !== "GET" || r.postDataBuffer())
      errors.push("Unexpected transfer " + r.method());
  });
  p.on("request", (r) => {
    if (/\/api\/|replay.json/.test(r.url())) errors.push(r.url());
  });
  p.setDefaultTimeout(9000);
  p.setDefaultNavigationTimeout(45000);
  await p.goto(url, { waitUntil: "domcontentloaded" });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.waitForFunction(
    () =>
      document.querySelector("video")?.currentTime > 0.4 &&
      document.querySelector(".box"),
    null,
    { timeout: 25000 },
  );
  await click("Pause");
  const row = p.locator(".trackRow").first();
  await row.click();
  assert.equal(await p.locator('.box[data-focus="true"]').count(), 1);
  await row.click();
  await click("Count changes");
  await p.locator(".eventLog button").last().click();
  assert.ok(
    await p.locator("video").evaluate((v) => v.paused && v.currentTime > 0),
  );
  await p.getByLabel("Seek video").press("End");
  await click("Active tracks");
  await click("Hide inspector");
  assert.equal(await p.locator(".inspector").isVisible(), false);
  await click("Show inspector");
  await p.keyboard.press("Control+k");
  await p.getByLabel("Search workspace").fill("Occupancy");
  await p.getByLabel("Search workspace").press("Enter");
  assert.ok(
    await p
      .locator(".readout h3")
      .evaluate((h) => h === document.activeElement),
  );
  const sidebar = p.locator(".rail");
  const fullWidth = await sidebar.evaluate((el) => el.offsetWidth);
  assert.ok(
    (await p
      .locator("main")
      .evaluate((el) => el.getBoundingClientRect().left)) >= fullWidth,
  );
  await click("Collapse navigation");
  assert.ok((await sidebar.evaluate((el) => el.offsetWidth)) < fullWidth);
  await click("Expand navigation");
  await p.locator(".flowmap circle").first().waitFor();
  await p.getByLabel("Trail duration").selectOption("5");
  await click("Open floor view");
  await p.getByText(/Left to right/).waitFor();
  await click("Close floor view");
  await p.getByLabel("Focus track").selectOption({ index: 1 });
  assert.ok((await p.locator(".flowmap circle").count()) >= 1);
  await click("Peak queue");
  await p
    .locator(".reply")
    .getByText(/Peak queue \d/)
    .waitFor();
  await p.getByLabel("Operations question").fill("Forecast waits tomorrow");
  await p.getByLabel("Operations question").press("Enter");
  await p.getByText(/I can only explain/).waitFor();
  await click("Try live AI");
  await p.locator("input[type=file]").setInputFiles("sample.mp4");
  await p.waitForSelector(".box, .problem", { timeout: 60000 });
  assert.equal(await p.locator(".problem").count(), 0);
  console.log("Video detections", await p.locator(".box").count());
  await p.getByText(/analysed frames/).waitFor();
  await click("Blur entire preview");
  assert.equal(
    await p.locator("video").evaluate((v) => getComputedStyle(v).filter),
    "blur(20px)",
  );
  await click("Blur entire preview");
  await click("Pause");
  await click("Occupancy heatmap");
  await p.locator("summary").click();
  const exported = p.waitForEvent("download");
  await click("Export CSV");
  await exported;
  await click("Stop");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("All sections");
  assert.equal(await p.locator('nav[data-open="true"]').count(), 1);
  await click("All sections");
  await p.getByText("Use webcam").click();
  await p.waitForSelector(".box, .problem", { timeout: 60000 });
  assert.equal(await p.locator(".problem").count(), 0);
  console.log("Camera detections", await p.locator(".box").count());
  await p.evaluate(
    () =>
      (window.testTrack = document
        .querySelector("video")
        .srcObject.getVideoTracks()[0]),
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Stop");
  await p.waitForFunction(() => window.testTrack.readyState === "ended");
  await p.setViewportSize({ width: 1366, height: 900 });
  await click("Tracking demo");
  await click("Animated scene");
  await click("Pause");
  await p.screenshot({ path: ".local/public.png" });
  await p.getByLabel("Arrival pattern").selectOption("5");
  await p.getByLabel("Queue threshold").selectOption("2");
  await p.getByLabel("Alert delay").selectOption("1");
  await p.getByRole("alert").waitFor();
  await click("Acknowledge");
  await p.locator(".alertBar").getByText("Acknowledged").waitFor();
  assert.ok(
    await p
      .locator(".flowmap polyline")
      .first()
      .evaluate((line) => line.getTotalLength() > 20),
  );
  const incident = p.waitForEvent("download");
  await click("Incident CSV");
  assert.equal((await incident).suggestedFilename(), "queueiq-incidents.csv");
  await p.locator(".analysisGrid").screenshot({ path: ".local/flow.png" });
  await p.getByLabel("Scene time").press("Home");
  assert.equal(await p.locator(".incident tbody tr").count(), 0);
  await p.getByLabel("Queue threshold").selectOption("50");
  await p.getByLabel("Scene time").press("End");
  await p.locator("summary").click();
  const dl = p.waitForEvent("download");
  await click("Export CSV");
  await dl;
  await click("Open simulation lab");
  await p.locator(".twin").waitFor();
  await click("Staffing recommendation");
  await p.getByText(/proposed counters met/).waitFor();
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
  await p.locator("nav").getByText("Project notes").click();
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.getByText(/5 more counter-hours/).waitFor();
  await click("Chicago");
  await p.getByText(/4 fewer counter-hours/).waitFor();
  await p.locator(".studyStat").first().getByText(/25.54/).waitFor();
  await click("New York");
  await click("Inspect frame comparison");
  await p.getByText("BoT-SORT", { exact: true }).waitFor();
  await p.getByText("TUD-Campus · 71 frames").waitFor();
  const template = p.waitForEvent("download");
  await p.getByText("Download template", { exact: true }).click();
  await p
    .getByLabel("Pilot observations")
    .setInputFiles(await (await template).path());
  await p.getByText(/Imported observations/).waitFor();
  assert.equal(
    await p
      .locator(".notes article:not(.evidence) table")
      .first()
      .locator("tbody tr")
      .count(),
    13,
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.goto(url + "/#tour", { waitUntil: "domcontentloaded" });
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.locator(".cover video").evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await p.waitForFunction(
    () => document.querySelector(".cover video")?.currentTime > 0.1,
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.waitForFunction(
    () =>
      document.querySelector(".cover video")?.textTracks[0]?.cues?.length ===
      18,
  );
  assert.ok(
    Math.abs(
      (await p.locator(".cover video").evaluate((v) => v.duration)) - 60,
    ) < 1,
  );
  await click("Operations");
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.getByText("Weekly operations report").waitFor();
  assert.equal(await p.locator(".sensor").count(), 4);
  await p.locator(".reviewOnly").click();
  assert.ok((await p.locator(".sensor .stale").count()) >= 1);
  assert.equal(await p.locator(".sensor .ok").count(), 0);
  await p.locator(".reviewOnly").click();
  await p.getByLabel("Filter location").selectOption("North campus");
  assert.equal(await p.locator(".sensor").count(), 2);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const weekly = p.waitForEvent("download");
  await click("Weekly CSV");
  await weekly;
  await click("Forecasts");
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.getByText("Held-out performance").waitFor({ timeout: 30000 });
  assert.equal(await p.locator(".timecards button").count(), 4);
  await p.locator(".timecards button").last().click();
  await p.getByRole("heading", { name: "Next 60 minutes" }).waitFor();
  await p.getByText("Offline comparison").waitFor();
  for (const width of [390, 820, 1024, 1366]) {
    await p.setViewportSize({ width, height: 844 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Forecast width " + width,
    );
  }
  const take = async (name) => {
    const done = p.waitForEvent("download");
    await click(name);
    return readFileSync(await (await done).path(), "utf8");
  };
  assert.equal((await take("Forecast CSV")).split("\n").length, 5);
  const sample = await take("Sample CSV");
  const load = async (csv) =>
    p.getByLabel("Import forecast CSV").setInputFiles({
      name: "sample.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
  await load("bad,data");
  await p.getByRole("alert").waitFor();
  await load(sample);
  await p.getByText("Held-out performance").waitFor({ timeout: 30000 });
  assert.equal(await p.getByText("Offline comparison").count(), 0);
  await click("Individual wait");
  await p.getByLabel("People ahead").selectOption("2");
  assert.ok((await take("Backtest CSV")).split("\n").length > 100);
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Beat the AI");
  await p.reload({ waitUntil: "domcontentloaded" });
  await click("Lunch surge");
  await p.locator(".arena select").selectOption("4");
  await click("Run challenge");
  await p.getByText(/You win/).waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("New round");
  await p.getByText(/Round 2/).waitFor();
  await click("Queues");
  await click("Join practice queue");
  await p.locator(".ticketPath [data-mine=true]").waitFor();
  for (let i = 0; i < 3; i++) await click("Finish & call next");
  await p.getByText("Your turn · Go to the desk").waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("Verified", url);
} finally {
  await browser.close();
  app?.httpServer.close();
}
