import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { arrange, ripple, step } from '../lib/flock.mjs'
import { GET,POST } from '../app/api/lanterns/route.js'

import {wishColumns} from '../lib/paper.mjs'
for(const text of ['한'.repeat(30),'우리 가족이 언제나 건강하고 행복하기를','취업성공할수있기를 기도합니다','가 나 다']){
  const cols=wishColumns(text)
  assert.ok(cols.length<=3)
  assert.equal(cols.map(c=>c.join('')).join(' '),text)
}
const tmp=mkdtempSync(join(tmpdir(),'garden-check-'))
process.env.LANTERN_DIR=tmp
for(const name of ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','VERCEL'])delete process.env[name]
const url='http://localhost/api/lanterns'
const send=body=>POST(new Request(url,{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json'}}))
const read=async(n=0)=>(await GET(new Request(url+'?after='+n))).json()
const make=i=>({token:i.toString(16).padStart(32,'0'),color:i%6,share:i%2===0,wish:i===2?'한'.repeat(30):'소원 '+i})
try {
  const results=await Promise.all(Array.from({length:78},(_,i)=>send(make(i))))
  assert.ok(results.every(r=>r.status===201))
  const rows=await read()
  assert.deepEqual(rows.map(r=>r.id),Array.from({length:78},(_,i)=>i+1))
  assert.equal(rows.filter(r=>r.wish===null).length,39)
  assert.ok(rows.every(r=>!('token' in r)))
  assert.equal((await send(make(2))).status,200)
  assert.equal((await send({...make(2),color:4})).status,409)
  assert.equal((await send({...make(84),color:6})).status,400)
  assert.equal((await send({...make(84),wish:'너'.repeat(31)})).status,400)
  assert.equal((await read()).length,78)
  assert.equal((await read(77)).length,1)
  for(const aspect of [.45,.7,1,1.77,2.2]){
    const list=arrange(rows.slice(0,64),aspect)
    assert.deepEqual(list,arrange(rows.slice(0,64),aspect))
    assert.equal(new Set(list.map(p=>[p.x,p.y,p.z].join(','))).size,64)
    ripple(list,list[0],0)
    assert.equal(list[0].wave.start,0)
    const sorted=list.filter(n=>n.wave).sort((a,b)=>a.wave.start-b.wave.start)
    assert.ok(sorted[1].wave.start>0 && sorted[1].wave.weight>sorted.at(-1).wave.weight)
    for(let i=1;i<=600;i++)step(list,i/60,1/60)
    assert.ok(list.every(p=>[p.x,p.y,p.z,p.twist].every(Number.isFinite) && p.z<10))
    assert.ok(list.every(p=>Math.hypot(p.x-p.ox,p.y-p.oy,p.z-p.oz)>.001))
  }
  for(const aspect of [.46,.65,1.78]){
    const list=arrange(rows.slice(0,52),aspect)
    let worst=0
    for(let n=0;n<60*70;n++){
      if(n%360===0)ripple(list,list[n/360%10],n/60)
      step(list,n/60,1/60)
      if(n%60!==0)continue
      let overlaps=0
      for(let i=0;i<list.length;i++)for(let j=0;j<i;j++){
        const a=list[i],b=list[j],da=18-a.z,db=18-b.z
        const distance=Math.hypot(a.x/da-b.x/db,(a.y/da-b.y/db)*1.2)
        if(distance<(a.scale/da+b.scale/db)*.81)overlaps++
      }
      worst=Math.max(worst,overlaps)
    }
    assert.ok(worst<=2,'Sustained clustering at aspect '+aspect)
  }
  const close=[{id:1},{id:2}]
  const pair=arrange(close,1)
  Object.assign(pair[1],{x:pair[0].x+.5,y:pair[0].y,z:pair[0].z})
  step(pair,0,1/60)
  assert.ok(pair[0].vx<0 && pair[1].vx>0)
  console.log('PASS: 78 requests, privacy, retry, input validation, 5 viewports, ripple delay, separation and motion')
}finally{ rmSync(tmp,{recursive:true,force:true}) }
