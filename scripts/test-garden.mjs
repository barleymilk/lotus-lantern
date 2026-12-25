import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { arrange, ripple, step, dancePose } from '../lib/flock.mjs'
import { makeOrganza } from '../lib/organza.mjs'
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
  const actor='b'.repeat(32), visitor='c'.repeat(32)
  const {id}=await (await send({...make(90),actor})).json()
  const action=(who,action)=>send({actor:who,action,id})
  assert.equal((await action(actor,'support')).status,403)
  assert.equal((await action(visitor,'fulfill')).status,403)
  for(let n=0;n<2;n++)assert.equal((await (await action(visitor,'support')).json()).lights,1)
  const star=await (await action(actor,'fulfill')).json()
  assert.ok(star.fulfilled_at)
  assert.deepEqual(await (await GET(new Request(url+'?effects'))).json(),[star])
  assert.ok(!('actor' in (await read(78))[0]))
  const effects=async()=> (await GET(new Request(url+'?effects&ids=-1,'+id))).json()
  assert.deepEqual(await effects(),[{id:-1,lights:0,fulfilled_at:null},star])
  assert.equal((await action(actor,'spam')).status,403)
  assert.equal((await action(visitor,'delete')).status,403)
  assert.equal((await action(visitor,'spam')).status,200)
  assert.equal((await action(visitor,'privacy')).status,200)
  assert.equal((await action(actor,'delete')).status,200)
  assert.equal((await action(actor,'delete')).status,404)
  assert.deepEqual(await effects(),[{id:-1,lights:0,fulfilled_at:null}])
  assert.equal((await read(78)).length,0)
  for(const aspect of [.45,.7,1,1.77,2.2]){
    const list=arrange(rows.slice(0,64),aspect)
    assert.deepEqual(list,arrange(rows.slice(0,64),aspect))
    assert.equal(new Set(list.map(p=>[p.x,p.y,p.z].join(','))).size,64)
    const centre=new Uint8Array(241)
    // A full dance should return cleanly to the live physics simulation.
    for(const [index,p] of list.entries()){
      const resting=[p.x,p.y,p.z]
      let top=-Infinity,bottom=Infinity
      for(let frame=0;frame<=240;frame++){
        dancePose(p,index,aspect,frame/8,1)
        assert.ok([p.sx,p.sy,p.sz,p.bank,p.beat].every(Number.isFinite))
        assert.ok(p.sz<13) // closest camera position
        const v=p.sy/(18-p.sz)
        const x=p.sx/((18-p.sz)*.87*aspect)
        if(index<19 && Math.abs(x)<.18 && Math.abs(v/.87)<.18)centre[frame]++
        top=Math.max(top,v);bottom=Math.min(bottom,v)
      }
      // Three lanterns stay on smaller orbits to fill the centre.
      if([3,10,16].includes(index))assert.ok(top-bottom>.43 && top-bottom<.53)
      else assert.ok(top-bottom>.7)
      dancePose(p,index,aspect,30,0)
      assert.deepEqual([p.x,p.y,p.z],resting)
      assert.ok(Math.hypot(p.sx-p.x,p.sy-p.y,p.sz-p.z)<1e-9)
    }
    assert.ok(centre.every(n=>n>0),'empty centre at aspect '+aspect)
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
  // Follow the fabric through orbit reversals and the transition back to rest.
  for(const cpu of [false,true]){
    const veil=makeOrganza(cpu)
    const {position,color}=veil.mesh.geometry.attributes
    const prev=new Float32Array(position.array.length)
    for(const aspect of [.45,1.78,2.2]){
      const list=arrange(rows.slice(0,56),aspect)
      const index=aspect===.45?0:2
      const p=list[index]
      p.ink='#ff769b'
      for(let frame=0;frame<600;frame++){
        const time=frame/30, flow=Math.min(1,time/1.5,(20-time)/1.2)
        dancePose(p,index,aspect,time,flow)
        veil.drape(p,index,aspect,time,1,0,flow)
        assert.ok(position.array.every(Number.isFinite))
        assert.ok(color.array.every(Number.isFinite))
        assert.equal(color.getW(color.count-1),0)
        if(frame>0)for(let i=0;i<position.count;i++){
          if(color.getW(i)<.04)continue
          const d=Math.hypot(position.getX(i)-prev[i*3],position.getY(i)-prev[i*3+1],position.getZ(i)-prev[i*3+2])
          assert.ok(d<.4*p.scale,'abrupt fold reversal at '+time)
        }
        prev.set(position.array)
      }
      veil.drape(p,index,aspect,20,0,0,0)
      assert.equal(veil.mesh.visible,false)
    }
    veil.mesh.geometry.dispose()
    veil.mesh.material.dispose()
  }
  const close=[{id:1},{id:2}]
  const pair=arrange(close,1)
  Object.assign(pair[1],{x:pair[0].x+.5,y:pair[0].y,z:pair[0].z})
  step(pair,0,1/60)
  assert.ok(pair[0].vx<0 && pair[1].vx>0)
  console.log('PASS: 78 requests, privacy, retry, input validation, 5 viewports, dance coverage, organza, ripple delay, separation and motion')
}finally{ rmSync(tmp,{recursive:true,force:true}) }
