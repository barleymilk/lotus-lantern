import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const pg=new PGlite()
const alice='10000000-0000-4000-8000-000000000001', bob='20000000-0000-4000-8000-000000000002'
const sql=readFileSync(new URL('../supabase/migrations/20261225090000_lanterns.sql',import.meta.url),'utf8')
const query=async statement=>(await pg.query(statement)).rows
const login=async id=>pg.exec("reset role; set role authenticated; set request.jwt.claim.sub = '"+id+"';")
const light=(color=1,wish='비공개',share=false,token='a')=>query("select public.light_lantern("+color+",'"+wish+"',"+share+",repeat('"+token+"',32)) as result")
try{
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bob}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    create publication supabase_realtime;
  `)
  await pg.exec(sql)
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261225100000_public_wishes.sql',import.meta.url),'utf8'))
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261225110000_nicknames.sql',import.meta.url),'utf8'))
  await pg.exec('set role anon')
  await assert.rejects(light(),{code:'42501'})
  await assert.rejects(query('select * from public.my_lanterns()'),{code:'42501'})
  await login(alice)
  await assert.rejects(query("insert into public.lanterns(color) values(1)"),{code:'42501'})
  await assert.rejects(light(6),{code:'22023'})
  await assert.rejects(light(0,'너'.repeat(31)),{code:'22023'})
  await assert.rejects(light(0,'x\u202ey'),{code:'22023'})
  assert.deepEqual((await light())[0].result,{color:1,id:1,wish:null,replay:false})
  assert.equal((await light())[0].result.replay,true)
  await assert.rejects(light(2),{code:'PT409'})
  await assert.rejects(light(2,'a',true,'b'),{code:'PT429'})
  assert.deepEqual(await query('select * from public.my_lanterns()'),[{id:1,private_wish:'비공개'}])
  await login(bob)
  assert.deepEqual(await query('select * from public.my_lanterns()'),[])
  await assert.rejects(query('select owner_id from lotus_private.owners'),{code:'42501'})
  assert.equal((await light(4,'함께',true))[0].result.id,2)
  assert.deepEqual(await query('select * from public.my_lanterns()'),[{id:2,private_wish:null}])
  await pg.exec('reset role; set role anon')
  assert.deepEqual(await query('select id,color,wish from public.lanterns order by id'),[{id:1,color:1,wish:null},{id:2,color:4,wish:'함께'}])
  assert.deepEqual(await query("select tablename from pg_publication_tables where pubname='supabase_realtime'"),[{tablename:'lanterns'}])
  await pg.exec("reset role; update public.lanterns set created_at=now()-interval '1 minute'")
  await login(bob)
  await assert.rejects(light(1,'씨 발',true,'c'),{code:'23514'})
  await assert.rejects(light(1,'https://spam',true,'d'),{code:'23514'})
  const named=name=>query("select public.light_lantern(1,'비밀',false,repeat('e',32),'"+name+"') as result")
  await assert.rejects(named('가'.repeat(11)),{code:'22023'})
  assert.equal((await named('달빛'))[0].result.nickname,'달빛')
  await assert.rejects(named('별빛'),{code:'PT409'})
  await login(alice)
  assert.deepEqual(await query("select nickname,wish from public.lanterns where nickname='달빛'"),[{nickname:'달빛',wish:null}])
  await pg.exec('reset role')
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261225120000_starter_lanterns.sql',import.meta.url),'utf8'))
  const extra=readFileSync(new URL('../supabase/migrations/20261225130000_more_lanterns.sql',import.meta.url),'utf8')
  await pg.exec(extra)
  await pg.exec(extra)
  await pg.exec('set role anon')
  const samples=await query('select nickname,wish from public.lanterns where sample_no is not null')
  assert.equal(samples.length,56)
  assert.equal(new Set(samples.map(row=>row.wish)).size,56)
  assert.equal(new Set(samples.map(row=>row.nickname)).size,56)
  await pg.exec("reset role; update public.lanterns set created_at=now()-interval '1 minute' where sample_no is null")
  await login(alice)
  assert.equal((await light(2,'한'.repeat(30),true,'f'))[0].result.wish.length,30)
  console.log('PASS PostgreSQL migration, anonymous read, owner-only notes, rate limit, retries, public event table')
}finally{await pg.close()}
