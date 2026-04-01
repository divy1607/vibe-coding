const express = require('express');
const { v4: uuid } = require('uuid');
const db = require('../db');
const { authenticate, authenticateApiKey } = require('../middleware/auth');

const router = express.Router();

// ── Event Ingestion (public, API-key authenticated) ─────────────────
const insertEvent = db.prepare(`
  INSERT INTO events (project_id, session_id, event_name, url, referrer, 
    utm_source, utm_medium, utm_campaign, country, city, device, browser, os,
    screen_w, screen_h, duration, properties)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

router.post('/collect', authenticateApiKey, (req, res) => {
  try {
    const e = req.body;
    insertEvent.run(
      req.project.id,
      e.session_id || uuid(),
      e.event_name || 'pageview',
      e.url || null,
      e.referrer || null,
      e.utm_source || null,
      e.utm_medium || null,
      e.utm_campaign || null,
      e.country || null,
      e.city || null,
      e.device || 'unknown',
      e.browser || null,
      e.os || null,
      e.screen_w || null,
      e.screen_h || null,
      e.duration || 0,
      JSON.stringify(e.properties || {})
    );
    res.status(202).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record event' });
  }
});

// Batch collect
router.post('/collect/batch', authenticateApiKey, (req, res) => {
  const events = req.body.events;
  if (!Array.isArray(events)) return res.status(400).json({ error: 'events array required' });

  const tx = db.transaction((evts) => {
    for (const e of evts) {
      insertEvent.run(
        req.project.id, e.session_id || uuid(), e.event_name || 'pageview',
        e.url || null, e.referrer || null, e.utm_source || null,
        e.utm_medium || null, e.utm_campaign || null, e.country || null,
        e.city || null, e.device || 'unknown', e.browser || null,
        e.os || null, e.screen_w || null, e.screen_h || null,
        e.duration || 0, JSON.stringify(e.properties || {})
      );
    }
  });
  tx(events);
  res.status(202).json({ ok: true, count: events.length });
});

// ── Analytics Queries (authenticated) ───────────────────────────────
router.use(authenticate);

function dateFilter(period) {
  const map = {
    '24h': "-24 hours", '7d': "-7 days", '30d': "-30 days",
    '90d': "-90 days", '12m': "-12 months", 'all': "-100 years"
  };
  return map[period] || map['30d'];
}

// Overview stats
router.get('/:projectId/overview', (req, res) => {
  const { projectId } = req.params;
  const period = dateFilter(req.query.period);

  const stats = db.prepare(`
    SELECT 
      COUNT(*) as total_events,
      COUNT(DISTINCT session_id) as unique_sessions,
      COUNT(DISTINCT url) as unique_pages,
      ROUND(AVG(duration), 1) as avg_duration,
      COUNT(CASE WHEN event_name = 'pageview' THEN 1 END) as pageviews,
      COUNT(CASE WHEN event_name != 'pageview' THEN 1 END) as custom_events
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?)
  `).get(projectId, period);

  // Bounce rate: sessions with only 1 pageview
  const bounceData = db.prepare(`
    SELECT 
      COUNT(DISTINCT session_id) as total_sessions,
      COUNT(DISTINCT CASE WHEN cnt = 1 THEN session_id END) as bounced
    FROM (
      SELECT session_id, COUNT(*) as cnt 
      FROM events 
      WHERE project_id = ? AND created_at > datetime('now', ?) AND event_name = 'pageview'
      GROUP BY session_id
    )
  `).get(projectId, period);

  stats.bounce_rate = bounceData.total_sessions > 0
    ? Math.round((bounceData.bounced / bounceData.total_sessions) * 100)
    : 0;

  // Previous period comparison
  const prevStats = db.prepare(`
    SELECT COUNT(DISTINCT session_id) as prev_sessions, COUNT(*) as prev_events
    FROM events 
    WHERE project_id = ? 
      AND created_at > datetime('now', ?, ?)
      AND created_at <= datetime('now', ?)
  `).get(projectId, period, period, period);

  stats.sessions_change = prevStats.prev_sessions > 0
    ? Math.round(((stats.unique_sessions - prevStats.prev_sessions) / prevStats.prev_sessions) * 100)
    : 100;

  res.json(stats);
});

// Time series
router.get('/:projectId/timeseries', (req, res) => {
  const { projectId } = req.params;
  const period = dateFilter(req.query.period);
  const granularity = req.query.granularity || 'day';

  const fmt = granularity === 'hour' ? '%Y-%m-%d %H:00' : '%Y-%m-%d';

  const data = db.prepare(`
    SELECT 
      strftime('${fmt}', created_at) as bucket,
      COUNT(*) as events,
      COUNT(DISTINCT session_id) as sessions,
      COUNT(CASE WHEN event_name = 'pageview' THEN 1 END) as pageviews
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?)
    GROUP BY bucket
    ORDER BY bucket ASC
  `).all(projectId, period);

  res.json({ data });
});

// Top pages
router.get('/:projectId/pages', (req, res) => {
  const { projectId } = req.params;
  const period = dateFilter(req.query.period);

  const pages = db.prepare(`
    SELECT 
      url,
      COUNT(*) as views,
      COUNT(DISTINCT session_id) as visitors,
      ROUND(AVG(duration), 1) as avg_duration
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?) AND url IS NOT NULL
    GROUP BY url
    ORDER BY views DESC
    LIMIT 20
  `).all(projectId, period);

  res.json({ pages });
});

// Referrers
router.get('/:projectId/referrers', (req, res) => {
  const { projectId } = req.params;
  const period = dateFilter(req.query.period);

  const referrers = db.prepare(`
    SELECT 
      COALESCE(referrer, 'Direct') as source,
      COUNT(*) as visits,
      COUNT(DISTINCT session_id) as unique_visitors
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?)
    GROUP BY referrer
    ORDER BY visits DESC
    LIMIT 15
  `).all(projectId, period);

  res.json({ referrers });
});

// Devices
router.get('/:projectId/devices', (req, res) => {
  const { projectId } = req.params;
  const period = dateFilter(req.query.period);

  const devices = db.prepare(`
    SELECT device, COUNT(*) as count
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?)
    GROUP BY device ORDER BY count DESC
  `).all(projectId, period);

  const browsers = db.prepare(`
    SELECT browser, COUNT(*) as count
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?) AND browser IS NOT NULL
    GROUP BY browser ORDER BY count DESC LIMIT 10
  `).all(projectId, period);

  const os = db.prepare(`
    SELECT os, COUNT(*) as count
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?) AND os IS NOT NULL
    GROUP BY os ORDER BY count DESC LIMIT 10
  `).all(projectId, period);

  res.json({ devices, browsers, os });
});

// Geo
router.get('/:projectId/geo', (req, res) => {
  const { projectId } = req.params;
  const period = dateFilter(req.query.period);

  const countries = db.prepare(`
    SELECT country, COUNT(*) as count, COUNT(DISTINCT session_id) as visitors
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?) AND country IS NOT NULL
    GROUP BY country ORDER BY count DESC LIMIT 20
  `).all(projectId, period);

  res.json({ countries });
});

// UTM Campaigns
router.get('/:projectId/campaigns', (req, res) => {
  const { projectId } = req.params;
  const period = dateFilter(req.query.period);

  const campaigns = db.prepare(`
    SELECT 
      utm_source as source, utm_medium as medium, utm_campaign as campaign,
      COUNT(*) as visits, COUNT(DISTINCT session_id) as visitors
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', ?)
      AND (utm_source IS NOT NULL OR utm_medium IS NOT NULL OR utm_campaign IS NOT NULL)
    GROUP BY utm_source, utm_medium, utm_campaign
    ORDER BY visits DESC LIMIT 20
  `).all(projectId, period);

  res.json({ campaigns });
});

// Live visitors (last 5 minutes)
router.get('/:projectId/live', (req, res) => {
  const { projectId } = req.params;

  const live = db.prepare(`
    SELECT COUNT(DISTINCT session_id) as active_visitors
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', '-5 minutes')
  `).get(projectId);

  const recentEvents = db.prepare(`
    SELECT event_name, url, device, country, created_at
    FROM events 
    WHERE project_id = ? AND created_at > datetime('now', '-5 minutes')
    ORDER BY created_at DESC LIMIT 20
  `).all(projectId);

  res.json({ ...live, recent_events: recentEvents });
});

// Funnel analysis
router.get('/:projectId/funnel', (req, res) => {
  const { projectId } = req.params;
  const steps = (req.query.steps || '').split(',').filter(Boolean);
  const period = dateFilter(req.query.period);

  if (steps.length < 2) return res.status(400).json({ error: 'At least 2 funnel steps required' });

  const funnel = steps.map((step, i) => {
    const count = db.prepare(`
      SELECT COUNT(DISTINCT session_id) as count
      FROM events
      WHERE project_id = ? AND event_name = ? AND created_at > datetime('now', ?)
    `).get(projectId, step, period);
    return { step, count: count.count, index: i };
  });

  res.json({ funnel });
});

// API health / system stats (admin)
router.get('/system/health', (req, res) => {
  const totalEvents = db.prepare('SELECT COUNT(*) as c FROM events').get();
  const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get();
  const totalProjects = db.prepare('SELECT COUNT(*) as c FROM projects').get();
  const dbSize = db.prepare("SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()").get();

  const apiStats = db.prepare(`
    SELECT 
      COUNT(*) as total_requests,
      ROUND(AVG(duration_ms), 2) as avg_latency,
      COUNT(CASE WHEN status >= 500 THEN 1 END) as errors
    FROM api_logs WHERE created_at > datetime('now', '-24 hours')
  `).get();

  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    db_size_mb: Math.round((dbSize?.size || 0) / 1048576 * 100) / 100,
    total_events: totalEvents.c,
    total_users: totalUsers.c,
    total_projects: totalProjects.c,
    api_24h: apiStats,
  });
});

module.exports = router;
