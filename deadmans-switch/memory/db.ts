// memory/db.ts
// Persistent SQLite store for all life context entries.
// Uses bun:sqlite (native Bun SQLite — better-sqlite3 not supported in Bun).

import { Database } from 'bun:sqlite'
import path from 'path'
import os from 'os'
import fs from 'fs'

const DB_DIR = path.join(os.homedir(), '.deadmans-switch')
const DB_PATH = path.join(DB_DIR, 'vault.db')

// Ensure directory exists
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true })

export const db = new Database(DB_PATH)

// Enable WAL mode for performance + safety
db.run('PRAGMA journal_mode = WAL')
db.run('PRAGMA foreign_keys = ON')

// Run schema migrations
db.run(`
CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  raw_message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
)
`)

db.run('CREATE INDEX IF NOT EXISTS idx_entries_category ON entries(category)')
db.run('CREATE INDEX IF NOT EXISTS idx_entries_key ON entries(key)')

db.run(`
CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
  key, value, category,
  content=entries,
  content_rowid=id
)
`)

db.run(`
CREATE TRIGGER IF NOT EXISTS entries_ai AFTER INSERT ON entries BEGIN
  INSERT INTO entries_fts(rowid, key, value, category)
  VALUES (new.id, new.key, new.value, new.category);
END
`)

db.run(`
CREATE TRIGGER IF NOT EXISTS entries_au AFTER UPDATE ON entries BEGIN
  UPDATE entries_fts SET key=new.key, value=new.value, category=new.category
  WHERE rowid=new.id;
END
`)

db.run(`
CREATE TABLE IF NOT EXISTS heartbeat (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_seen TEXT NOT NULL DEFAULT (datetime('now')),
  alert_sent INTEGER NOT NULL DEFAULT 0
)
`)

db.run(`INSERT OR IGNORE INTO heartbeat (id, last_seen, alert_sent) VALUES (1, datetime('now'), 0)`)

db.run(`
CREATE TABLE IF NOT EXISTS trusted_contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT
)
`)

// --- CRUD Operations ---

export interface Entry {
  id: number
  category: string
  key: string
  value: string
  raw_message: string
  created_at: string
  updated_at: string
}

export function insertEntry(
  category: string,
  key: string,
  value: string,
  raw_message: string
): Entry {
  const stmt = db.prepare(`
  INSERT INTO entries (category, key, value, raw_message)
  VALUES ($category, $key, $value, $raw_message)
  RETURNING *
`)
  return stmt.get({ $category: category, $key: key, $value: value, $raw_message: raw_message }) as Entry
}

export function searchEntries(query: string, limit = 10): Entry[] {
  // Try FTS first
  const ftsStmt = db.prepare(`
  SELECT e.* FROM entries e
  JOIN entries_fts fts ON e.id = fts.rowid
  WHERE entries_fts MATCH $query
  ORDER BY rank
  LIMIT $limit
`)
  try {
    const results = ftsStmt.all({ $query: query, $limit: limit }) as Entry[]
    if (results.length > 0) return results
  } catch {
    // FTS failed (e.g. query too short), fall back to LIKE
  }

  // Fallback: LIKE search
  const likeStmt = db.prepare(`
  SELECT * FROM entries
  WHERE key LIKE $q OR value LIKE $q OR category LIKE $q
  ORDER BY updated_at DESC
  LIMIT $limit
`)
  return likeStmt.all({ $q: `%${query}%`, $limit: limit }) as Entry[]
}

export function getEntriesByCategory(category: string): Entry[] {
  const stmt = db.prepare(`
  SELECT * FROM entries WHERE category = $category ORDER BY updated_at DESC
`)
  return stmt.all({ $category: category }) as Entry[]
}

export function getAllEntries(): Entry[] {
  return db.prepare('SELECT * FROM entries ORDER BY category, key').all() as Entry[]
}

export function updateHeartbeat(): void {
  db.prepare(`
  UPDATE heartbeat SET last_seen = datetime('now'), alert_sent = 0 WHERE id = 1
`).run()
}

export function getHeartbeat(): { last_seen: string; alert_sent: number } {
  return db.prepare('SELECT last_seen, alert_sent FROM heartbeat WHERE id = 1').get() as {
    last_seen: string
    alert_sent: number
  }
}

export function markAlertSent(): void {
  db.prepare(`UPDATE heartbeat SET alert_sent = 1 WHERE id = 1`).run()
}
