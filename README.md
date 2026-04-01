# ⚡ Pulse Analytics

A complete, production-grade **full-stack web analytics platform** built from scratch. Think Plausible/PostHog meets a custom SaaS dashboard — with JWT auth, real-time tracking, 9 analytics views, REST API, and a polished dark-mode UI.

![Stack](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js) ![DB](https://img.shields.io/badge/SQLite-WAL_Mode-003B57?style=flat-square&logo=sqlite) ![Frontend](https://img.shields.io/badge/React-Recharts-61DAFB?style=flat-square&logo=react)

---

## Architecture

```
pulse-analytics/
├── server/                  # Express.js API
│   ├── index.js             # Server entry — Express + middleware
│   ├── db/index.js          # SQLite schema (WAL mode, 6 tables, indexes)
│   ├── middleware/
│   │   ├── auth.js          # JWT + API key authentication
│   │   └── apiLogger.js     # Request logging for self-analytics
│   ├── routes/
│   │   ├── auth.js          # Register/Login/Logout with bcrypt + Zod
│   │   ├── projects.js      # Project CRUD + API key rotation
│   │   └── analytics.js     # Event ingestion + 10 aggregation endpoints
│   ├── scripts/seed.js      # Demo data generator (9K+ events, 90 days)
│   └── tests/api.test.js    # 7 tests (Node.js test runner)
├── client/                  # React SPA (Vite)
│   ├── src/
│   │   ├── App.jsx          # Full app — 9 pages, sidebar nav, charts
│   │   ├── utils/api.js     # API client class with token management
│   │   ├── index.css        # Design system (CSS vars, dark theme)
│   │   └── main.jsx         # Entry point
│   └── vite.config.js       # Vite + API proxy
├── Dockerfile               # Multi-stage production build
├── .env.example             # Environment variables
└── package.json             # Workspace root with all scripts
```

## Features

### Backend (Node.js + Express + SQLite)
- **JWT Authentication** — Register, login, token refresh, role-based access (admin/editor/viewer)
- **API Key System** — Per-project API keys for tracking script authentication
- **Event Ingestion** — Single + batch event collection endpoints
- **10 Analytics Endpoints** — Overview, timeseries, pages, referrers, devices, geo, campaigns, live, funnel, system health
- **Bounce Rate Calculation** — Server-side single-pageview session detection
- **Period Comparison** — Previous-period % change calculations
- **Request Logging** — Self-analytics: every API call is tracked for performance monitoring
- **Rate Limiting** — Separate limits for API (500/15min) and event collection (200/min)
- **Input Validation** — Zod schemas for all user inputs
- **Security** — Helmet, CORS, compression, bcrypt (12 rounds)
- **SQLite WAL Mode** — Concurrent reads, foreign keys, cascading deletes, optimized indexes

### Frontend (React + Recharts + Vite)
- **9 Dashboard Pages** — Overview, Pages, Geography, Devices, Referrers, Campaigns, Live View, System Health, Settings
- **Interactive Charts** — Area charts, bar charts, pie charts, data tables with inline bars
- **Real-time Live View** — Auto-refreshes every 5 seconds
- **Period Selector** — 24h / 7d / 30d / 90d / 12m date filtering
- **Multi-project Support** — Sidebar project switcher
- **Skeleton Loading** — Animated shimmer placeholders
- **Tracking Snippet Generator** — Copy-paste JS snippet for any website
- **Responsive Design** — Mobile-friendly with collapsible sidebar
- **Dark Theme** — Full design system with CSS custom properties

---

## 🚀 How to Run (Development)

### Prerequisites
- Node.js 18+ (tested on 20+)
- npm 9+

### 1. Install Dependencies
```bash
# From the project root
cd server && npm install
cd ../client && npm install
cd ..
```

### 2. Seed the Database
```bash
cd server && node scripts/seed.js
```
This creates 2 demo users, 2 projects, and ~9,600 analytics events spanning 90 days.

**Demo Credentials:**
- Email: `admin@pulse.dev`
- Password: `password123`

### 3. Start Development Servers
```bash
# Terminal 1 — Backend (port 3000)
cd server && node --watch index.js

# Terminal 2 — Frontend (port 5173, proxies /api → :3000)
cd client && npx vite
```

Or use concurrently (install it at root first):
```bash
npm install -g concurrently
concurrently "cd server && node --watch index.js" "cd client && npx vite"
```

### 4. Open the Dashboard
Navigate to **http://localhost:5173** and log in with the demo credentials.

---

## 🧪 How to Test

### Run Server Tests
```bash
cd server
node --test tests/api.test.js
```

**Test Coverage (7 tests, 3 suites):**
- **Auth** — JWT token generation and validation
- **Database** — Schema verification, event insertion, aggregation queries, UTM tracking
- **Data Integrity** — Unique email constraints, cascading deletes

### Manual API Testing (curl)

```bash
# Register a new user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","name":"Test User","password":"password123"}'

# Login (save the token)
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@pulse.dev","password":"password123"}' | jq -r '.token')

# List projects
curl http://localhost:3000/api/projects -H "Authorization: Bearer $TOKEN"

# Get analytics overview (replace PROJECT_ID)
curl "http://localhost:3000/api/analytics/PROJECT_ID/overview?period=30d" \
  -H "Authorization: Bearer $TOKEN"

# Send a tracking event (replace API_KEY)
curl -X POST http://localhost:3000/api/analytics/collect \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_API_KEY" \
  -d '{"event_name":"pageview","url":"/test","device":"desktop","country":"IN"}'

# System health
curl http://localhost:3000/api/analytics/system/health \
  -H "Authorization: Bearer $TOKEN"
```

---

## 🚢 How to Deploy

### Option A: Docker (Recommended)

```bash
# Build the image
docker build -t pulse-analytics .

# Run the container
docker run -d \
  --name pulse \
  -p 3000:3000 \
  -e JWT_SECRET="your-production-secret-here" \
  -e NODE_ENV=production \
  -v pulse-data:/app/server/data \
  pulse-analytics

# Access at http://localhost:3000
```

The Dockerfile uses a multi-stage build — Vite builds the React frontend, then only the production server + static assets are included in the final ~120MB image.

### Option B: Railway / Render / Fly.io

```bash
# 1. Build the client
cd client && npm run build

# 2. The server serves client/dist in production
# Set environment variables on your platform:
#   PORT=3000
#   JWT_SECRET=<generate a long random string>
#   NODE_ENV=production

# 3. Start command:
node server/index.js
```

### Option C: VPS (Ubuntu/Debian)

```bash
# 1. Clone and install
git clone <your-repo> && cd pulse-analytics
cd server && npm ci --omit=dev
cd ../client && npm ci && npm run build && cd ..

# 2. Create .env
cp .env.example .env
# Edit .env with your JWT_SECRET

# 3. Run with PM2
npm install -g pm2
pm2 start server/index.js --name pulse-analytics
pm2 save && pm2 startup

# 4. Nginx reverse proxy (optional)
# server { listen 80; location / { proxy_pass http://localhost:3000; } }
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Server port |
| `JWT_SECRET` | dev-secret | **Change in production!** |
| `DB_PATH` | ./server/data/pulse.db | SQLite database path |
| `CLIENT_URL` | http://localhost:5173 | CORS origin (dev only) |
| `NODE_ENV` | development | Set to `production` |

---

## 📊 How to View Analytics

### Dashboard Pages

1. **Overview** — KPI cards (sessions, pageviews, bounce rate, avg duration), traffic timeseries chart, top pages table, top referrers table, device/browser/OS breakdown charts
2. **Pages** — Full table of all tracked URLs with views, visitors, avg duration, and distribution bars
3. **Geography** — Country breakdown with event counts, unique visitors, and visual distribution bars
4. **Devices** — Donut chart for device types, bar charts for browsers and operating systems
5. **Referrers** — Horizontal bar chart + full table showing traffic sources
6. **Campaigns** — UTM parameter tracking (source, medium, campaign) with visit counts
7. **Live View** — Real-time active visitors count (auto-refreshes every 5s) + recent event feed
8. **System Health** — Server uptime, DB size, total events/users/projects, API performance metrics (requests, latency, errors)
9. **Settings** — Project info, API key management (show/hide), copy-paste tracking snippet

### Tracking Your Own Website

Go to **Settings** → copy the tracking snippet → paste it into your website's `<head>`. It automatically tracks:
- Pageviews with full URL
- Session tracking (UUID per browser session)
- Referrer source
- Device type (desktop/mobile/tablet)
- Custom events via `window.pulse.track('event_name', { key: 'value' })`

### REST API Reference

All analytics endpoints require JWT auth (`Authorization: Bearer <token>`).

| Endpoint | Description |
|----------|-------------|
| `GET /api/analytics/:id/overview?period=30d` | KPIs + bounce rate + period comparison |
| `GET /api/analytics/:id/timeseries?period=30d&granularity=day` | Time-bucketed event counts |
| `GET /api/analytics/:id/pages?period=30d` | Top pages by views |
| `GET /api/analytics/:id/referrers?period=30d` | Traffic sources |
| `GET /api/analytics/:id/devices?period=30d` | Device/browser/OS breakdown |
| `GET /api/analytics/:id/geo?period=30d` | Country breakdown |
| `GET /api/analytics/:id/campaigns?period=30d` | UTM campaign tracking |
| `GET /api/analytics/:id/live` | Active visitors (last 5 min) |
| `GET /api/analytics/:id/funnel?steps=pageview,click,form_submit` | Funnel analysis |
| `GET /api/analytics/system/health` | Server health + API perf |
| `POST /api/analytics/collect` | Ingest single event (API key auth) |
| `POST /api/analytics/collect/batch` | Ingest batch events (API key auth) |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Runtime** | Node.js 20+ |
| **Server** | Express 4 with Helmet, CORS, compression, rate limiting |
| **Database** | SQLite (better-sqlite3) with WAL mode, 6 tables, 8 indexes |
| **Auth** | JWT (jsonwebtoken) + bcrypt (12 rounds) + API keys |
| **Validation** | Zod schemas |
| **Frontend** | React 18 + Vite 6 |
| **Charts** | Recharts (Area, Bar, Pie) |
| **Styling** | Custom CSS design system (CSS custom properties, dark theme) |
| **Testing** | Node.js built-in test runner |
| **Deployment** | Docker multi-stage build |

---

## License

MIT — Built with Claude by Anthropic.
