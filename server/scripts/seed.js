const db = require('../db');
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const crypto = require('crypto');

console.log('🌱 Seeding Pulse Analytics database...\n');

// ── Users ───────────────────────────────────────────────────────────
const adminId = uuid();
const editorId = uuid();

const insertUser = db.prepare('INSERT OR IGNORE INTO users (id, email, name, password, role) VALUES (?, ?, ?, ?, ?)');
insertUser.run(adminId, 'admin@pulse.dev', 'Devendra Agrawal', bcrypt.hashSync('password123', 12), 'admin');
insertUser.run(editorId, 'editor@pulse.dev', 'Sakshi Mehta', bcrypt.hashSync('password123', 12), 'editor');
console.log('  ✓ 2 users created');

// ── Projects ────────────────────────────────────────────────────────
const projectId = uuid();
const apiKey = `pk_${crypto.randomBytes(24).toString('hex')}`;
db.prepare('INSERT OR IGNORE INTO projects (id, name, domain, owner_id, api_key) VALUES (?, ?, ?, ?, ?)')
  .run(projectId, 'Dexter Capital Website', 'dextercapital.in', adminId, apiKey);

const project2Id = uuid();
const apiKey2 = `pk_${crypto.randomBytes(24).toString('hex')}`;
db.prepare('INSERT OR IGNORE INTO projects (id, name, domain, owner_id, api_key) VALUES (?, ?, ?, ?, ?)')
  .run(project2Id, 'Dexter Ventures Portal', 'ventures.dextercapital.in', adminId, apiKey2);

console.log('  ✓ 2 projects created');

// ── Generate Realistic Events ───────────────────────────────────────
const urls = [
  '/home', '/about', '/team', '/portfolio', '/contact', '/blog',
  '/blog/startup-funding-guide', '/blog/vc-landscape-india',
  '/services/investment-banking', '/services/growth-capital',
  '/services/ma-advisory', '/apply', '/investors', '/careers'
];

const referrers = [
  null, null, null, // Direct ~40%
  'https://google.com', 'https://google.com', 'https://google.com',
  'https://linkedin.com', 'https://linkedin.com',
  'https://twitter.com', 'https://entrackr.com',
  'https://inc42.com', 'https://yourstory.com',
  'https://tracxn.com', 'https://crunchbase.com'
];

const countries = [
  'IN', 'IN', 'IN', 'IN', 'IN', 'IN', 'IN', // India dominant
  'US', 'US', 'GB', 'SG', 'AE', 'DE', 'CA', 'AU'
];

const cities = {
  'IN': ['Mumbai', 'Bengaluru', 'Delhi', 'Hyderabad', 'Pune', 'Chennai', 'Patna', 'Kolkata'],
  'US': ['San Francisco', 'New York', 'Boston', 'Austin'],
  'GB': ['London'], 'SG': ['Singapore'], 'AE': ['Dubai'],
  'DE': ['Berlin'], 'CA': ['Toronto'], 'AU': ['Sydney']
};

const devices = ['desktop', 'desktop', 'desktop', 'mobile', 'mobile', 'tablet'];
const browsers = ['Chrome', 'Chrome', 'Chrome', 'Safari', 'Safari', 'Firefox', 'Edge'];
const oses = ['Windows', 'macOS', 'macOS', 'iOS', 'Android', 'Linux'];
const eventNames = ['pageview', 'pageview', 'pageview', 'pageview', 'click', 'scroll', 'form_submit', 'download'];

const utmSources = [null, null, null, null, 'google', 'linkedin', 'twitter', 'newsletter'];
const utmMediums = [null, null, null, null, 'cpc', 'social', 'organic', 'email'];
const utmCampaigns = [null, null, null, null, 'brand_q1', 'founder_outreach', 'vc_report_2025', 'webinar_series'];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

const insertEvent = db.prepare(`
  INSERT INTO events (project_id, session_id, event_name, url, referrer,
    utm_source, utm_medium, utm_campaign, country, city, device, browser, os,
    screen_w, screen_h, duration, properties, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const now = Date.now();
const DAY = 86400000;
let eventCount = 0;

const tx = db.transaction(() => {
  // Generate 90 days of data with realistic patterns
  for (let day = 90; day >= 0; day--) {
    const date = new Date(now - day * DAY);
    const dayOfWeek = date.getDay();
    // More traffic on weekdays
    const baseTraffic = dayOfWeek === 0 || dayOfWeek === 6 ? 40 : 80;
    // Growth trend: more recent = more traffic
    const trendMultiplier = 1 + (90 - day) / 120;
    const dailyEvents = Math.floor(baseTraffic * trendMultiplier * (0.7 + Math.random() * 0.6));

    // Generate sessions (each session has multiple events)
    const numSessions = Math.floor(dailyEvents / 3);
    
    for (let s = 0; s < numSessions; s++) {
      const sessionId = uuid();
      const country = pick(countries);
      const city = pick(cities[country] || ['Unknown']);
      const device = pick(devices);
      const browser = pick(browsers);
      const os = pick(oses);
      const referrer = pick(referrers);
      const utmIdx = Math.floor(Math.random() * utmSources.length);
      const pagesPerSession = randInt(1, 6);
      
      const hourOffset = randInt(6, 23); // Most traffic during business hours
      
      for (let p = 0; p < pagesPerSession; p++) {
        const eventTime = new Date(date);
        eventTime.setHours(hourOffset, randInt(0, 59), randInt(0, 59));
        
        const pid = Math.random() > 0.8 ? project2Id : projectId;
        
        insertEvent.run(
          pid, sessionId, pick(eventNames), pick(urls), referrer,
          utmSources[utmIdx], utmMediums[utmIdx], utmCampaigns[utmIdx],
          country, city, device, browser, os,
          device === 'mobile' ? 390 : device === 'tablet' ? 768 : 1920,
          device === 'mobile' ? 844 : device === 'tablet' ? 1024 : 1080,
          randInt(2, 300),
          JSON.stringify({}),
          eventTime.toISOString().replace('T', ' ').slice(0, 19)
        );
        eventCount++;
      }
    }
  }
});

tx();
console.log(`  ✓ ${eventCount.toLocaleString()} events generated across 90 days`);

// ── Goals ───────────────────────────────────────────────────────────
db.prepare('INSERT OR IGNORE INTO goals (id, project_id, name, event_name, target) VALUES (?, ?, ?, ?, ?)')
  .run(uuid(), projectId, 'Form Submissions', 'form_submit', 100);
db.prepare('INSERT OR IGNORE INTO goals (id, project_id, name, event_name, target) VALUES (?, ?, ?, ?, ?)')
  .run(uuid(), projectId, 'Downloads', 'download', 50);

console.log('  ✓ 2 goals created');
console.log(`\n✅ Seed complete!\n`);
console.log(`  Login:     admin@pulse.dev / password123`);
console.log(`  API Key:   ${apiKey}\n`);
