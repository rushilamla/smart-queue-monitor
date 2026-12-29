// Run through tests/history_browser.py with an isolated temporary database.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.env.QUEUEIQ_TEST_URL);
  await p.waitForSelector(".box");
  await click("Analytics");
  await p.getByText("No sessions saved yet.").waitFor();
  await click("Save session");
  await p.getByText("Session saved on this computer.").waitFor();
  await click("Save session");
  await p.getByText("This snapshot is already saved.").waitFor();
  await p.reload();
  await click("Analytics");
  await click("Review");
  await p.getByText("Estimate withheld").waitFor();
  const download = p.waitForEvent("download");
  await click("Download saved CSV");
  assert.equal((await download).suggestedFilename(), "queueiq-history.csv");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  p.once("dialog", (dialog) => dialog.accept());
  await p.getByTitle("Delete session 1").click();
  await p.getByText("Session deleted.").waitFor();
  await p.getByText("No sessions saved yet.").waitFor();
  assert.deepEqual(errors, []);
  console.log("Local history browser checks passed");
} finally {
  await browser.close();
}
