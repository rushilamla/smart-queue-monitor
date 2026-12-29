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
  p.setDefaultTimeout(12000);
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
  await click("Simulation lab");
  await click("Save report");
  await p.getByLabel("Report name").fill("Cloud test");
  await click("Save to cloud");
  await p.getByText("Cloud test", { exact: true }).waitFor();
  await p.reload({ waitUntil: "domcontentloaded" });
  await click("My reports");
  await p.getByText("Cloud test", { exact: true }).click();
  const downloaded = p.waitForEvent("download");
  await click("Download CSV");
  const id = (await downloaded).suggestedFilename().slice(8, -4);
  assert.match(id, /^[0-9a-f-]{36}$/);
  const other = createClient(url, pub, options);
  const { error } = await other.auth.signInWithPassword({
    email: users[1].email,
    password: users[1].password,
  });
  if (error) throw Error(error.message);
  const result = await other.from("queueiq_reports").select("id").eq("id", id);
  assert.equal(result.error, null);
  assert.deepEqual(result.data, []);
  const denied = await other.storage
    .from("queueiq-reports")
    .download(users[0].id + "/" + id + ".csv");
  assert.ok(denied.error);
  p.once("dialog", (d) => d.accept());
  await click("Delete");
  await p.getByText("Report deleted.").waitFor();
  await click("Sign out");
  await p.getByText("Signed out.").waitFor();
  await other.auth.signOut();
  console.log(
    "Sign in, save, refresh, download, cross-account isolation, delete and sign out passed",
  );
} finally {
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
