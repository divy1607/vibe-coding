const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'pulse.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    password TEXT NOT NULL, role TEXT DEFAULT 'viewer' CHECK(role IN ('admin','editor','viewer')),
    avatar_url TEXT, created_at DATETIME DEFAULT (datetime('now')),
    updated_at DATETIME DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, domain TEXT,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    api_key TEXT UNIQUE NOT NULL, settings TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS project_members (
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'viewer', PRIMARY KEY (project_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    session_id TEXT, event_name TEXT NOT NULL DEFAULT 'pageview',
    url TEXT, referrer TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
    country TEXT, city TEXT,
    device TEXT CHECK(device IN ('desktop','mobile','tablet','unknown')),
    browser TEXT, os TEXT, screen_w INTEGER, screen_h INTEGER,
    duration INTEGER DEFAULT 0, properties TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL, event_name TEXT NOT NULL, target INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS api_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, method TEXT, path TEXT,
    status INTEGER, duration_ms REAL, ip TEXT, user_id TEXT,
    created_at DATETIME DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_events_project ON events(project_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_events_name ON events(event_name, created_at);
  CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id);
  CREATE INDEX IF NOT EXISTS idx_events_url ON events(url);
  CREATE INDEX IF NOT EXISTS idx_events_country ON events(country);
  CREATE INDEX IF NOT EXISTS idx_events_device ON events(device);
  CREATE INDEX IF NOT EXISTS idx_events_referrer ON events(referrer);
  CREATE INDEX IF NOT EXISTS idx_api_logs_created ON api_logs(created_at);
`);

db.transaction = function(fn) {
  return function(...args) {
    db.exec('BEGIN');
    try { fn(...args); db.exec('COMMIT'); }
    catch(e) { db.exec('ROLLBACK'); throw e; }
  };
};

module.exports = db;
