import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('migration isolates users and denies anonymous access', async () => {
  const db = new PGlite()
  const a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    id = crypto.randomUUID(),
    fin = crypto.randomUUID()
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid',true)::uuid $$;
 grant usage on schema auth to anon,authenticated;
 insert into auth.users values ('${a}'),('${b}');`)
    await db.exec(readFileSync('supabase/migrations/001_workspace.sql', 'utf8'))
    await db.exec(`create schema storage;create table storage.buckets(id text,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`)
    await db.exec(readFileSync('supabase/migrations/002_photos.sql', 'utf8'))
    const save = `select public.save_workspace(0,'{}','[{"id":"${id}","kind":"water","day":"2027-01-01"}]','[{"id":"${fin}","kind":"money","day":"2027-01-01"}]','{}')`
    await db.exec(`set role authenticated;set test.uid='${a}';${save};`)
    await assert.rejects(db.exec(save), /Workspace changed/)
    await db.exec("insert into storage.objects values ('progress-photos','" + a + "/photo')")
    await assert.rejects(
      db.exec("insert into storage.objects values ('progress-photos','" + b + "/photo')"),
      /row-level security/,
    )
    await db.exec(`update public.records set day='2027-02-01';set test.uid='${b}';`)
    for (const t of ['records', 'profiles', 'finance_records', 'history']) {
      assert.equal((await db.query('select * from public.' + t)).rows.length, 0)
      assert.equal((await db.query('select * from storage.objects')).rows.length, 0)
    }
    await assert.rejects(
      db.exec(`insert into public.profiles(user_id,preferences) values ('${a}','{}')`),
      /row-level security/,
    )
    await db.exec(`delete from public.records;delete from public.finance_records;set test.uid='${a}';`)
    for (const t of ['records', 'profiles', 'finance_records', 'history'])
      assert.equal((await db.query('select * from public.' + t)).rows.length, 1)
    await db.exec('set role anon')
    await assert.rejects(db.exec('select * from public.records'), /permission denied/)
    await assert.rejects(db.exec(save), /permission denied/)
  } finally {
    await db.close()
  }
})
