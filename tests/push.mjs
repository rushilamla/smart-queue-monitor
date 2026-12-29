import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = "https://queueiq-rushil.vercel.app";
const b = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await b.newContext({ permissions: ["notifications"] });
  const page = await ctx.newPage(),
    blank = await ctx.newPage();
  const cdp = await ctx.newCDPSession(blank);
  let registrationId;
  cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
    for (const r of registrations)
      if (r.scopeURL === origin + "/") registrationId = r.registrationId;
  });
  await cdp.send("ServiceWorker.enable");
  await page.goto(origin + "/#queues");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  const worker = ctx.serviceWorkers()[0];
  await worker.evaluate(() => {
    self.testLog = [];
    self.addEventListener("push", (e) =>
      self.testLog.push("received " + e.data?.text()),
    );
    const show = self.registration.showNotification.bind(self.registration);
    self.registration.showNotification = async (...args) => {
      self.testLog.push(args[0]);
      try {
        await show(...args);
        self.testLog.push("shown");
      } catch (e) {
        self.testLog.push(e.message);
        throw e;
      }
    };
  });
  await page.close();
  assert.ok(registrationId);
  await cdp.send("ServiceWorker.deliverPushMessage", {
    origin,
    registrationId,
    data: JSON.stringify({
      desk: "00000000-0000-0000-0000-000000000000",
      ticket: 7,
    }),
  });
  await blank.waitForTimeout(2800);
  const observed = await worker.evaluate(() => self.testLog);
  assert.ok(
    observed.includes("Your turn · A007") && observed.includes("shown"),
  );
  await blank.goto(origin + "/#queues");
  const titles = await blank.evaluate(async () => {
    const notices = await (
      await navigator.serviceWorker.ready
    ).getNotifications();
    return notices.map((n) => {
      n.close();
      return n.title;
    });
  });
  if (titles.length) assert.ok(titles.includes("Your turn · A007"));
  console.log("Simulated browser push delivered with QueueIQ tab closed");
} finally {
  await b.close();
}
