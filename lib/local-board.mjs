import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

let db
export function open() {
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
      wish TEXT CHECK(length(wish) <= 30)
    );`)
  if(!connection.prepare("PRAGMA table_info(lanterns)").all().some(c=>c.name==='created_at')){
    connection.exec('ALTER TABLE lanterns ADD COLUMN created_at TEXT')
  }
  if(!connection.prepare("PRAGMA table_info(lanterns)").all().some(c=>c.name==='nickname')){
    connection.exec('ALTER TABLE lanterns ADD COLUMN nickname TEXT')
  }
  const schema=connection.prepare("SELECT sql FROM sqlite_master WHERE name='lanterns'").get().sql
  if(schema.includes('length(wish) <= 18')){
    connection.exec(`BEGIN IMMEDIATE;
      CREATE TABLE lanterns_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL,
        color INTEGER NOT NULL CHECK(color BETWEEN 0 AND 5),
        wish TEXT CHECK(length(wish) <= 30), created_at TEXT, nickname TEXT
      );
      INSERT INTO lanterns_new SELECT id,token,color,wish,created_at,nickname FROM lanterns;
      DROP TABLE lanterns;
      ALTER TABLE lanterns_new RENAME TO lanterns;
      COMMIT;`)
  }
  if(!connection.prepare('PRAGMA table_info(lanterns)').all().some(c=>c.name==='actor')){
    connection.exec('ALTER TABLE lanterns ADD COLUMN actor TEXT')
  }
  connection.exec(`CREATE TABLE IF NOT EXISTS lights (
    id INTEGER NOT NULL, actor TEXT NOT NULL, PRIMARY KEY(id,actor)
  );
  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER NOT NULL, actor TEXT NOT NULL, reason TEXT NOT NULL,
    reported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(id,actor)
  );
  CREATE TABLE IF NOT EXISTS stars (id INTEGER PRIMARY KEY, fulfilled_at TEXT NOT NULL);
  CREATE VIEW IF NOT EXISTS effects AS
    SELECT id, count(actor) AS lights, max(fulfilled_at) AS fulfilled_at FROM (
      SELECT id,actor,NULL AS fulfilled_at FROM lights
      UNION ALL SELECT id,NULL,fulfilled_at FROM stars
    ) GROUP BY id;`)
  db = connection
  return db
}
