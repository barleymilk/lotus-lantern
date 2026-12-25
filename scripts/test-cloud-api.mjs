import assert from 'node:assert/strict'
import {GET, POST} from '../app/api/lanterns/route.js'

const url='http://localhost/api/lanterns'
const get=s=>GET(new Request(url+s))
const post=(auth=true,overrides={})=>POST(new Request(url,{method:'POST',
  headers:{'Content-Type':'application/json',...(auth?{authorization:'Bearer example'}:{})},
  body:JSON.stringify({token:'b'.repeat(32),color:3,wish:'개인 소원',share:false,...overrides})}))
process.env.NEXT_PUBLIC_SUPABASE_URL='https://example.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_secret_invalid'
assert.equal((await get('?config=1')).status,503)
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_example'
assert.equal((await (await get('?config=1')).json()).mode,'supabase')
assert.equal((await post(false)).status,401)
assert.equal((await post(true,{wish:'너'.repeat(31)})).status,400)
assert.equal((await get('?after=-1')).status,400)
assert.equal((await post(true,{nickname:'가'.repeat(11)})).status,400)
let mode=201, seen
globalThis.fetch=async (url,opts)=>{
  seen={url,...opts}
  if(mode===429)return Response.json({message:'internal'},{status:429})
  const row={id:7,color:3,wish:null,replay:mode===200,owner_id:'internal'}
  return Response.json(opts.method==='POST'?row:[row])
}
const expected={id:7,color:3,wish:null}
const result=await post()
assert.equal(result.status,201)
assert.deepEqual(await result.json(),expected)
assert.equal(seen.headers.Authorization,'Bearer example')
assert.deepEqual(JSON.parse(seen.body),{p_token:'b'.repeat(32),p_wish:'개인 소원',p_share:false,p_color:3,p_nickname:null})
assert.deepEqual(await (await get('?after=6')).json(),[expected])
assert.ok(seen.url.endsWith('id=gt.6'))
assert.ok(!seen.headers.Authorization)
mode=200;assert.equal((await post()).status,200)
mode=429;assert.equal((await post()).status,429)
console.log('PASS API validation, public response fields, session forwarding, limited retries')
