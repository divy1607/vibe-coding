const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');

process.env.DB_PATH = '/tmp/pulse-test-' + Date.now() + '.db';
const db = require('../db');

const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const crypto = require('crypto');
const { generateToken } = require('../middleware/auth');

const testUserId = uuid();
const testProjectId = uuid();
const testApiKey = `pk_${crypto.randomBytes(24).toString('hex')}`;

before(() => {
  db.prepare('INSERT INTO users (id, email, name, password, role) VALUES (?, ?, ?, ?, ?)')
    .run(testUserId, 'test@pulse.dev', 'Test User', bcrypt.hashSync('testpass123', 12), 'admin');
  db.prepare('INSERT INTO projects (id, name, domain, owner_id, api_key) VALUES (?, ?, ?, ?, ?)')
    .run(testProjectId, 'Test Project', 'test.com', testUserId, testApiKey);
});

describe('Auth', () => {
  it('should generate a valid JWT token', () => {
    const token = generateToken({ id: testUserId, email: 'test@pulse.dev', role: 'admin' });
    assert.ok(token);
    assert.strictEqual(token.split('.').length, 3);
  });
});

describe('Database', () => {
  it('should have correct schema tables', () => {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
    const names = tables.map(t => t.name);
    assert.ok(names.includes('users'));
    assert.ok(names.includes('projects'));
    assert.ok(names.includes('events'));
    assert.ok(names.includes('goals'));
    assert.ok(names.includes('api_logs'));
  });

  it('should insert and query events', () => {
    const sessionId = uuid();
    db.prepare('INSERT INTO events (project_id, session_id, event_name, url, device) VALUES (?, ?, ?, ?, ?)')
      .run(testProjectId, sessionId, 'pageview', '/test', 'desktop');
    const event = db.prepare('SELECT * FROM events WHERE session_id = ?').get(sessionId);
    assert.strictEqual(event.event_name, 'pageview');
    assert.strictEqual(event.url, '/test');
    assert.strictEqual(event.device, 'desktop');
  });

  it('should aggregate analytics correctly', () => {
    const s1 = uuid(), s2 = uuid();
    db.prepare('INSERT INTO events (project_id, session_id, event_name, url, country, device) VALUES (?, ?, ?, ?, ?, ?)')
      .run(testProjectId, s1, 'pageview', '/home', 'US', 'desktop');
    db.prepare('INSERT INTO events (project_id, session_id, event_name, url, country, device) VALUES (?, ?, ?, ?, ?, ?)')
      .run(testProjectId, s1, 'pageview', '/about', 'US', 'desktop');
    db.prepare('INSERT INTO events (project_id, session_id, event_name, url, country, device) VALUES (?, ?, ?, ?, ?, ?)')
      .run(testProjectId, s2, 'pageview', '/home', 'IN', 'mobile');
    const stats = db.prepare('SELECT COUNT(*) as total, COUNT(DISTINCT session_id) as sessions FROM events WHERE project_id = ?').get(testProjectId);
    assert.ok(stats.total >= 3);
    assert.ok(stats.sessions >= 2);
  });

  it('should handle UTM tracking data', () => {
    db.prepare('INSERT INTO events (project_id, session_id, event_name, utm_source, utm_medium, utm_campaign) VALUES (?, ?, ?, ?, ?, ?)')
      .run(testProjectId, uuid(), 'pageview', 'google', 'cpc', 'brand_q1');
    const campaigns = db.prepare('SELECT utm_source, utm_campaign FROM events WHERE project_id = ? AND utm_source IS NOT NULL').all(testProjectId);
    assert.ok(campaigns.length >= 1);
    assert.ok(campaigns.some(c => c.utm_source === 'google'));
  });
});

describe('Data Integrity', () => {
  it('should not allow duplicate user emails', () => {
    assert.throws(() => {
      db.prepare('INSERT INTO users (id, email, name, password, role) VALUES (?, ?, ?, ?, ?)')
        .run(uuid(), 'test@pulse.dev', 'Duplicate', 'hash', 'viewer');
    });
  });

  it('should cascade delete project events', () => {
    const pid = uuid();
    db.prepare('INSERT INTO projects (id, name, owner_id, api_key) VALUES (?, ?, ?, ?)')
      .run(pid, 'Temp', testUserId, `pk_${crypto.randomBytes(24).toString('hex')}`);
    db.prepare('INSERT INTO events (project_id, session_id, event_name) VALUES (?, ?, ?)')
      .run(pid, uuid(), 'pageview');
    const bef = db.prepare('SELECT COUNT(*) as c FROM events WHERE project_id = ?').get(pid);
    assert.ok(bef.c > 0);
    db.prepare('DELETE FROM projects WHERE id = ?').run(pid);
    const aft = db.prepare('SELECT COUNT(*) as c FROM events WHERE project_id = ?').get(pid);
    assert.strictEqual(aft.c, 0);
  });
});

after(() => {
  db.close();
  try { require('fs').unlinkSync(process.env.DB_PATH); } catch {}
});
