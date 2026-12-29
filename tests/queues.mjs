import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import { preview } from "vite";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const url = "https://iywxemakiyqqytkygbau.supabase.co";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.QUEUEIQ_TEST_SECRET, options);
const pub = process.env.QUEUEIQ_PUBLIC_KEY;
delete process.env.QUEUEIQ_TEST_SECRET;
const users = [];
let receiver;
const app = process.argv[2]
  ? null
  : await preview({
      configFile: "vite.showcase.js",
      mode: "showcase",
      preview: { host: "127.0.0.1", port: 8795, strictPort: true },
    });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (let i = 0; i < 2; i++) {
    const email = "queueiq-" + randomUUID() + "@example.com",
      password = randomUUID() + "Aa2!";
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw Error(error.message);
    users.push({ email, password, id: data.user.id });
  }
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(24000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.argv[2] || "http://127.0.0.1:8795", {
    waitUntil: "domcontentloaded",
  });
  await click("My reports");
  await click("Sign in");
  await p.getByLabel("Email", { exact: true }).fill(users[0].email);
  await p.getByLabel("Password", { exact: true }).fill(users[0].password);
  await click("Sign in");
  await p.getByText("Signed in.").waitFor();
  await click("Close reports");

  await click("Operations");
  await p.getByLabel("Location", { exact: true }).fill("North");
  await p.getByLabel("Camera name").fill("Reception");
  await click("Register camera");
  await p.locator(".sensor summary").click();
  await click("Pair edge");
  const config = Object.fromEntries(
    (await p.locator(".enterprise textarea").inputValue())
      .split("\n")
      .map((s) => s.split("=")),
  );
  await click("Hide key");
  const device = createClient(url, pub, options);
  await p.getByText(/Realtime connected/).waitFor();
  const sent = await device.rpc("queueiq_ops", {
    action: "edge",
    args: {
      camera: config.CAMERA,
      key: config.DEVICE_KEY,
      waiting: 8,
      serving: 2,
    },
  });
  assert.ok(!sent.error);
  await p
    .getByText("At capacity", { exact: true })
    .waitFor()
    .catch(async (e) => {
      console.log(await p.locator(".sensor").first().innerText());
      throw e;
    });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.getByLabel("Account ID", { exact: true }).fill(users[1].id);
  await click("Grant access");
  await p.getByText(/· viewer/).waitFor();
  await click("Queues");
  await p.getByLabel("Queue name").fill("Demo reception");
  await click("Create queue");
  const join = await p.getByLabel("Visitor link").inputValue();
  assert.ok(join.includes("#join/"));
  await p.locator(".shareDesk svg").first().waitFor();
  await p.getByLabel("On-site camera").selectOption(config.CAMERA);
  const code = await p.getByText("Check-in link").getAttribute("href");
  const q = join.split("/").at(-1);
  const other = createClient(url, pub, options);
  const login = await other.auth.signInWithPassword({
    email: users[1].email,
    password: users[1].password,
  });
  assert.ok(!login.error);
  const shared = await other.rpc("queueiq_ops", {
    action: "read",
    args: { team: users[0].id },
  });
  assert.equal(shared.data?.cameras[0].waiting, 8);
  assert.ok(
    (
      await other.rpc("queueiq_ops", {
        action: "remove",
        args: { team: users[0].id, camera: config.CAMERA },
      })
    ).error,
  );
  console.log("Verified hosted counts, realtime delivery and viewer isolation");
  assert.ok((await other.rpc("queueiq_line", { op: "pause", q })).error);
  if (process.env.QUEUEIQ_PUSH_TEST)
    receiver = await chromium.launchPersistentContext("", {
      channel: "chrome",
      permissions: ["notifications"],
      ignoreDefaultArgs: ["--disable-background-networking"],
      viewport: { width: 375, height: 812 },
    });
  const a = receiver
    ? await receiver.newPage()
    : await browser.newPage({ viewport: { width: 375, height: 812 } });
  const b = await browser.newPage();
  for (const v of [a, b]) {
    v.setDefaultTimeout(14000);
    await v.goto(join, { waitUntil: "domcontentloaded" });
    await v.getByText("Join queue", { exact: true }).click();
  }
  await b.getByText(/1 ahead in line/).waitFor();
  await a.goto(code);
  await a.getByText(/Checked in · Leave/).waitFor();
  await p.getByText(/1 checked in/).waitFor();
  await a.reload({ waitUntil: "domcontentloaded" });
  await a.locator(".ticketBanner strong").getByText("A001").waitFor();
  assert.ok(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  let delivered;
  if (receiver) {
    await a.getByText("Enable Web Push", { exact: true }).click();
    await a
      .getByText("Disable push", { exact: true })
      .waitFor({ timeout: 90000 });
    const worker = receiver.serviceWorkers()[0];
    await worker.evaluate(() => {
      self.addEventListener("push", (e) => {
        self.receivedTicket = e.data.json().ticket;
      });
    });
    await receiver.newPage();
    await a.close();
    delivered = async () => {
      for (let i = 0; i < 30; i++) {
        if (await worker.evaluate(() => self.receivedTicket === 1)) return true;
        await p.waitForTimeout(500);
      }
      return false;
    };
  }
  await click("Refresh");
  const sentPush = p.waitForResponse(
    (r) =>
      r.url().endsWith("/queueiq-notify") && r.request().method() === "POST",
  );
  await click("Call next A001");
  assert.equal((await sentPush).status(), receiver ? 200 : 204);
  if (receiver) {
    assert.ok(await delivered(), "Push event not received");
    console.log("Real provider delivered ticket with tab closed");
  }
  console.log("Check-in and authorised dispatch passed");
  if (!receiver) await a.getByText(/Your turn/).waitFor();
  await click("Complete service");
  if (!receiver) await a.getByText("Service complete").waitFor();
  b.once("dialog", (d) => d.accept());
  await b.getByText("Cancel ticket").click();
  await b.getByText("Ticket cancelled").waitFor();
  await click("Pause joining");
  await click("Refresh");
  p.once("dialog", (d) => d.accept());
  await click("Delete queue");
  await p.getByText("No queues yet.").waitFor();
  await other.auth.signOut();
  console.log(
    "Staff, QR link, cross-owner denial, anonymous tickets, reload, position, call, service, cancellation and cleanup passed",
  );
} finally {
  await receiver?.close();
  await browser.close();
  app?.httpServer.close();
  for (const u of users) {
    const bucket = admin.storage.from("queueiq-reports");
    const { data } = await bucket.list(u.id);
    if (data?.length) await bucket.remove(data.map((f) => u.id + "/" + f.name));
    const { error } = await admin.auth.admin.deleteUser(u.id);
    if (error) throw Error(error.message);
  }
  console.log("Cleaned up", users.length, "temporary accounts");
}
