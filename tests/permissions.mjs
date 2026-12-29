import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const a = "10000000-0000-4000-8000-000000000001",
  b = "10000000-0000-4000-8000-000000000002";
try {
  await db.exec(`
create role anon;
create role authenticated;
create schema auth;
create schema storage;
grant usage on schema auth,storage to authenticated,anon;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array(regexp_replace($1,'/[^/]*$',''),'/')$$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant select,insert,delete on storage.objects to authenticated,anon;
`);
  await db.exec(
    readFileSync(
      "supabase/migrations/20261229195347_queueiq_reports.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261229200944_queueiq_virtual.sql",
      "utf8",
    ),
  );
  async function as(id) {
    await db.exec(
      "set role authenticated; set request.jwt.claim.sub='" + id + "'",
    );
  }
  const count = async (table) =>
    (await db.query("select * from " + table)).rows.length;
  await as(a);
  let q = null;
  const line = async (op, key = null, n = null) =>
    (
      await db.query("select public.queueiq_line($1,$2,$3,'Desk',3,$4) as r", [
        op,
        q,
        key,
        n,
      ])
    ).rows[0].r;
  q = (await line("create")).id;
  await db.exec("set role anon;set request.jwt.claim.sub=''");
  assert.equal((await line("join", a)).number, 1);
  assert.equal((await line("join", a)).waiting, 1);
  assert.equal((await line("join", b)).ahead, 1);
  assert.equal((await line("status", a)).line, null);
  await assert.rejects(line("cancel", b, 1));
  await assert.rejects(line("next", null, 1));
  await as(b);
  await assert.rejects(line("pause"));
  await as(a);
  await line("pause");
  await assert.rejects(line("next", null, 2));
  assert.equal((await line("next", null, 1)).current, 1);
  await assert.rejects(line("delete"));
  await line("done", null, 1);
  await line("cancel", b, 2);
  await assert.rejects(line("join", a));
  await line("open");
  assert.equal((await line("join", a)).number, 3);
  await line("next", null, 3);
  await line("skip", null, 3);
  await line("pause");
  await line("delete");
  assert.equal((await line("list")).length, 0);
  await db.exec(
    "insert into queueiq_reports(title,source,summary) values('Demo','Clinic','{}');insert into storage.objects values('queueiq-reports','" +
      a +
      "/" +
      b +
      ".csv')",
  );
  assert.equal(await count("queueiq_reports"), 1);
  assert.equal(await count("storage.objects"), 1);
  await as(b);
  assert.equal(await count("queueiq_reports"), 0);
  assert.equal(await count("storage.objects"), 0);
  await db.exec("delete from queueiq_reports;delete from storage.objects");
  await assert.rejects(
    db.exec(
      "insert into storage.objects values('queueiq-reports','" +
        a +
        "/" +
        b +
        ".csv')",
    ),
  );
  await assert.rejects(
    db.exec(
      "insert into queueiq_reports(title,owner_id,source,summary) values('x','" +
        a +
        "','Video','{}')",
    ),
  );
  await db.exec("set role anon;set request.jwt.claim.sub=''");
  await assert.rejects(db.exec("select * from queueiq_reports"));
  assert.equal(await count("storage.objects"), 0);
  await as(a);
  assert.equal(await count("queueiq_reports"), 1);
  assert.equal(await count("storage.objects"), 1);
  await db.exec("delete from queueiq_reports;delete from storage.objects");
  assert.equal(await count("queueiq_reports"), 0);
  console.log("Postgres isolation checks passed");
} finally {
  await db.close();
}
