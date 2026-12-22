import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
test("Postgres membership, RLS, document paths, application versions and shared budget", async () => {
  const pg = new PGlite();
  const a = randomUUID(),
    b = randomUUID(),
    outsider = randomUUID();
  try {
    await pg.exec(`
 create role authenticated;create role anon;create role service_role;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('pilot.uid',true)::uuid$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant usage on schema storage,auth to authenticated;
 grant select,insert,delete on storage.objects to authenticated;
 insert into auth.users values('${a}'),('${b}'),('${outsider}');`);
    await pg.exec(
      readFileSync("supabase/migrations/202612220001_applypilot.sql", "utf8"),
    );
    const rows = async (sql: string) => (await pg.query(sql)).rows;
    const who = (uid: string) =>
      pg.exec(`set role authenticated;set pilot.uid='${uid}'`);
    await pg.exec(
      `insert into public.pilot_members values('${a}',1),('${b}',2)`,
    );
    await assert.rejects(
      pg.exec(`insert into public.pilot_members values('${outsider}',3)`),
    );
    const save = `select pilot_save(0,'{"profile":{},"jobs":[{"id":"j","stage":"Interview","notes":"private"}]}')`;
    await who(a);
    await pg.exec(save);
    await assert.rejects(pg.exec(save), /stale revision/);
    assert.equal((await rows("select * from pilot_applications")).length, 1);
    await pg.exec(
      `insert into storage.objects values('pilot-documents','${a}/test.pdf')`,
    );
    await assert.rejects(
      pg.exec(
        `insert into storage.objects values('pilot-documents','${b}/test.pdf')`,
      ),
    );
    await who(b);
    for (const table of [
      "pilot_workspaces",
      "pilot_applications",
      "storage.objects",
    ])
      assert.deepEqual(await rows("select * from " + table), []);
    await pg.exec("delete from storage.objects");
    await assert.rejects(pg.exec("delete from pilot_workspaces"));
    await assert.rejects(pg.exec("select pilot_totals()"));
    await who(outsider);
    await assert.rejects(pg.exec(save), /not a member/);
    await who(a);
    assert.equal((await rows("select * from storage.objects")).length, 1);
    await pg.exec("select pilot_save(1,null)");
    assert.deepEqual(await rows("select * from pilot_applications"), []);
    await pg.exec("set role service_role");
    const reserve = async (id: string) =>
      (
        (
          await rows(
            `select pilot_reserve('${id}','letter','m',60,100,2) as id`,
          )
        )[0] as any
      ).id;
    const first = await reserve(a);
    assert.ok(first);
    assert.equal(await reserve(b), null);
    await pg.exec(
      `select pilot_settle('${first}',10,5,20);select pilot_settle('${first}',10,5,0)`,
    );
    assert.ok(await reserve(b));
    assert.equal(await reserve(a), null);
    assert.deepEqual(await rows("select pilot_totals() as u"), [
      { u: { requests: 2, tokens: 15, micro: 80, pending: 1 } },
    ]);
    await who(b);
    assert.equal((await rows("select * from pilot_ai_usage")).length, 1);
  } finally {
    await pg.close();
  }
});
