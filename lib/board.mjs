import { cloudConfig } from './cloud-config.mjs'
import { remote } from './cloud-api.mjs'

async function fromCloud(config,request,options){
  const {data,status}=await remote(config,request,options)
  return reply(data,status)
}
function reply(data,status=200) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
}
export async function list(request) {
  const config=cloudConfig()
  if(config.mode==='unavailable')return reply({mode:'unavailable'},503)
  if(new URL(request.url).searchParams.has('config'))return reply(config)
  const after = Number(new URL(request.url).searchParams.get('after') || 0)
  if (!Number.isSafeInteger(after) || after < 0) return reply({},400)
  if(config.mode==='supabase')return fromCloud(config,request,{after})
  const {open}=await import('./local-board.mjs')
  const rows = open().prepare('SELECT id, color, wish, nickname, created_at FROM lanterns WHERE id > ? ORDER BY id LIMIT 500').all(after)
  return reply(rows)
}
export async function add(request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
      request.headers.get('sec-fetch-site') === 'cross-site') return reply({},403)
  if (Number(request.headers.get('content-length'))>1024) return reply({},413)
  let data
  try {
    const reader = request.body.getReader()
    let size=0, body=''
    const dec = new TextDecoder()
    for (;;) {
      const {value,done} = await reader.read()
      if (done) break
      size+=value.length
      if (size>1024) { await reader.cancel(); return reply({},413) }
      body+=dec.decode(value,{stream:true})
    }
    data=JSON.parse(body+dec.decode())
  } catch { return reply({},400) }
  const {color,token} = data || {}
  const config=cloudConfig()
  if(config.mode==='unavailable')return reply({},503)
  const nickname=typeof data?.nickname==='string' ? data.nickname.trim()||null : data?.nickname??null
  if(nickname!==null&&(typeof nickname!=='string'||nickname.length>10||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(nickname)||/(https?:\/\/|www\.|시발|씨발|개새끼|병신|좆같|죽어라)/i.test(nickname.replace(/\s/g,''))))return reply({},400)
  const share=data?.share===true
  const wish=(share||config.mode==='supabase')?(data?.wish??null):null
  if(share&&typeof wish==='string'&&/(https?:\/\/|www\.|시발|씨발|개새끼|병신|좆같|죽어라)/i.test(wish.replace(/\s/g,'')))return reply({},400)
  if (!Number.isInteger(color) || color<0 || color>5 ||
      typeof token!=='string' || !/^[a-f0-9]{32}$/.test(token) ||
      (wish!==null && (typeof wish!=='string' || !wish.trim() || wish.length>30 ||
      /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(wish)))) return reply({},400)
  if(config.mode==='supabase')return fromCloud(config,request,{entry:{color,token,nickname,share,wish:wish?.trim()||null}})
  const {open}=await import('./local-board.mjs')
  const sql = open()
  try {
    const row=sql.prepare("INSERT INTO lanterns(token,color,nickname,wish,created_at) VALUES(?,?,?,?,strftime('%Y-%m-%dT%H:%M:%SZ','now')) RETURNING id,color,nickname,wish").get(token,color,nickname,wish?.trim() || null)
    return reply(row,201)
  } catch (e) {
    // Replaying a request must not consume a second slot.
    const existing=sql.prepare('SELECT id,color,nickname,wish FROM lanterns WHERE token=?').get(token)
    if (!existing) throw e
    if (existing.nickname!==nickname || existing.color!==color || existing.wish!==(wish?.trim() || null)) return reply({},409)
    return reply(existing)
  }
}
