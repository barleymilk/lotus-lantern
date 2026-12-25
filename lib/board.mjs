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
  const params=new URL(request.url).searchParams
  if(params.has('effects')){
    const db=open()
    if(!params.has('ids'))return reply(db.prepare('SELECT * FROM effects').all())
    const ids=params.get('ids').split(',').map(Number)
    if(ids.length>64||ids.some(id=>!Number.isSafeInteger(id)||!id||id< -56))return reply({},400)
    const effect=db.prepare(`SELECT ? AS id, coalesce(lights,0) AS lights, fulfilled_at
      FROM (SELECT ? AS requested) LEFT JOIN effects ON effects.id=requested
      WHERE requested<0 OR EXISTS(SELECT 1 FROM lanterns WHERE id=requested)`)
    return reply(ids.map(id=>effect.get(id,id)).filter(Boolean))
  }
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
  if(config.mode==='local'){
    if(data?.actor!==undefined&&(typeof data.actor!=='string'||!/^[a-f0-9]{32}$/.test(data.actor)))return reply({},400)
    if(data?.action){
      const {id,action,actor}=data
      if(!actor||!Number.isSafeInteger(id)||!id||id< -56)return reply({},400)
      const {open}=await import('./local-board.mjs')
      const db=open()
      const target=db.prepare('SELECT actor FROM lanterns WHERE id=?').get(id)
      if(id>0&&!target)return reply({},404)
      if(action==='delete'&&target?.actor===actor){
        db.exec('BEGIN IMMEDIATE')
        try{
          for(const table of ['reports','lights','stars','lanterns'])db.prepare('DELETE FROM '+table+' WHERE id=?').run(id)
          db.exec('COMMIT')
          return reply({id})
        }catch(error){db.exec('ROLLBACK');throw error}
      }
      if(['spam','abuse','privacy','other'].includes(action)&&target?.actor!==actor){
        db.prepare('INSERT OR IGNORE INTO reports(id,actor,reason) VALUES(?,?,?)').run(id,actor,action)
        return reply({id})
      }
      if(action==='fulfill'&&target?.actor===actor){
        db.prepare('INSERT OR IGNORE INTO stars VALUES(?,?)').run(id,new Date().toISOString())
      }else if(action==='support'&&target?.actor!==actor&&!db.prepare('SELECT 1 FROM stars WHERE id=?').get(id)){
        db.prepare('INSERT OR IGNORE INTO lights VALUES(?,?)').run(id,actor)
      }else return reply({},403)
      return reply(db.prepare('SELECT * FROM effects WHERE id=?').get(id))
    }
  }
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
    const row=sql.prepare("INSERT INTO lanterns(actor,token,color,nickname,wish,created_at) VALUES(?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%SZ','now')) RETURNING id,color,nickname,wish").get(data.actor??null,token,color,nickname,wish?.trim() || null)
    return reply(row,201)
  } catch (e) {
    // Replaying a request must not consume a second slot.
    const existing=sql.prepare('SELECT id,color,nickname,wish FROM lanterns WHERE token=?').get(token)
    if (!existing) throw e
    if (existing.nickname!==nickname || existing.color!==color || existing.wish!==(wish?.trim() || null)) return reply({},409)
    return reply(existing)
  }
}
