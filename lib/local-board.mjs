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
      wish TEXT CHECK(length(wish) <= 18)
    );`)
  db = connection
  return db
}
