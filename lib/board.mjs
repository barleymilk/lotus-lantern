import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

let db
function open() {
  if (db) return db
  const dir = process.env.LANTERN_DIR || join(process.cwd(), '.lanterns')
  mkdirSync(dir, {recursive:true, mode:0o700})
  const connection = new DatabaseSync(join(dir, 'garden.sqlite'))
  connection.exec(`PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS lanterns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      color INTEGER NOT NULL CHECK(color BETWEEN 0 AND 5),
      wish TEXT CHECK(length(wish) <= 18)
    );`)
  db = connection
  return db
}
function reply(data,status=200) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
}
export function list(request) {
  const after = Number(new URL(request.url).searchParams.get('after') || 0)
  if (!Number.isSafeInteger(after) || after < 0) return reply({},400)
  const rows = open().prepare('SELECT id, color, wish FROM lanterns WHERE id > ? ORDER BY id LIMIT 500').all(after)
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
  const wish = data?.share === true ? data.wish : null
  if (!Number.isInteger(color) || color<0 || color>5 ||
      typeof token!=='string' || !/^[a-f0-9]{32}$/.test(token) ||
      (wish!==null && (typeof wish!=='string' || !wish.trim() || wish.length>18 ||
      /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(wish)))) return reply({},400)
  const sql = open()
  try {
    const row=sql.prepare('INSERT INTO lanterns(token,color,wish) VALUES(?,?,?) RETURNING id,color,wish').get(token,color,wish?.trim() || null)
    return reply(row,201)
  } catch (e) {
    // Replaying a request must not consume a second slot.
    const existing=sql.prepare('SELECT id,color,wish FROM lanterns WHERE token=?').get(token)
    if (!existing) throw e
    if (existing.color!==color || existing.wish!==(wish?.trim() || null)) return reply({},409)
    return reply(existing)
  }
}
