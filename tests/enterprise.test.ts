import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
test("team isolation, roles, key rotation, rate limits and deletion", async () => {
  const db = new PGlite();
  try {
    const owner = randomUUID(),
      member = randomUUID();
    await db.exec(`create schema queueiq_private;create role authenticated;create role anon;grant usage on schema queueiq_private to authenticated,anon;
create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${owner}'),('${member}');
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.uid',true),'')::uuid$$;`);
    await db.exec(
      readFileSync(
        "supabase/migrations/20261230010000_operations.sql",
        "utf8",
      ).replace(
        "alter publication supabase_realtime add table public.queueiq_signals;",
        "",
      ),
    );
    const login = (id: string) =>
      db.exec(
        `reset role;set app.uid='${id}';set role ${id ? "authenticated" : "anon"}`,
      );
    async function op(a: string, p: object = {}) {
      const r = await db.query<{ data: any }>(
        "select public.queueiq_ops($1,$2) as data",
        [a, JSON.stringify(p)],
      );
      return r.rows[0].data;
    }
    await login(owner);
    const camera = await op("add", { site: "North", label: "A", capacity: 4 });
    const key = await op("rotate", { camera });
    await login("");
    const sample = { camera, key, waiting: 5, serving: 1 };
    await assert.rejects(op("read"));
    await op("edge", sample);
    await assert.rejects(op("edge", sample), /five seconds/);
    await login(member);
    await assert.rejects(op("read", { team: owner }));
    assert.equal(
      (await db.query("select * from public.queueiq_signals")).rows.length,
      0,
    );
    await login(owner);
    await op("grant", { member, role: "viewer" });
    await op("rotate", { camera });
    await login("");
    await assert.rejects(op("edge", sample), /Invalid/);
    await login(member);
    assert.ok((await op("teams")).includes(owner));
    assert.equal((await op("read", { team: owner })).cameras[0].hours[0][4], 1);
    assert.equal(
      (await db.query("select * from public.queueiq_signals")).rows.length,
      1,
    );
    await assert.rejects(op("manual", { ...sample, team: owner }), /denied/);
    await login(owner);
    await op("grant", { member, role: "operator" });
    await login(member);
    await assert.rejects(op("remove", { camera, team: owner }), /denied/);
    await login(owner);
    await op("revoke", { member });
    await op("remove", { camera });
    assert.deepEqual((await op("read")).cameras, []);
  } finally {
    await db.close();
  }
});
