# ⚡ Pulse Analytics — Setup Guide

A full-stack web analytics dashboard. Takes ~2 minutes to get running.

---

## Prerequisites

Install **Node.js 18+** from https://nodejs.org (the LTS version works fine).

Verify it's installed:
```bash
node -v    # should show v18+ or v20+
npm -v     # should show 9+
```

---

## Setup (3 steps)

### Step 1: Unzip & Install

```bash
# Unzip the file, then:
cd pulse-analytics

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install

cd ..
```

### Step 2: Seed Demo Data

```bash
cd server
node scripts/seed.js
cd ..
```

You should see:
```
✅ Seed complete!
  Login:     admin@pulse.dev / password123
```

### Step 3: Start the App

You need **two terminal windows** open:

**Terminal 1 — Start the backend:**
```bash
cd pulse-analytics/server
node index.js
```
You should see: `⚡ Pulse Analytics API running on http://localhost:3000`

**Terminal 2 — Start the frontend:**
```bash
cd pulse-analytics/client
npx vite
```
You should see: `Local: http://localhost:5173/`

### Step 4: Open & Login

Open **http://localhost:5173** in your browser.

Login with:
- **Email:** `admin@pulse.dev`
- **Password:** `password123`

That's it! You'll see a full analytics dashboard with 90 days of demo data.

---

## What You'll See

- **Overview** — Sessions, pageviews, bounce rate, traffic charts
- **Pages** — Which pages get the most views
- **Geography** — Visitor countries
- **Devices** — Desktop vs mobile vs tablet, browsers, OS
- **Referrers** — Where traffic comes from (Google, LinkedIn, etc.)
- **Campaigns** — UTM tracking data
- **Live View** — Real-time active visitors (auto-refreshes)
- **System Health** — Server uptime, DB size, API performance
- **Settings** — API key + tracking snippet to add to any website

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `node: command not found` | Install Node.js from https://nodejs.org |
| `npm install` fails | Try deleting `node_modules` folder and running `npm install` again |
| Port 3000 already in use | Kill the other process or set `PORT=4000 node index.js` |
| Port 5173 already in use | Vite will auto-pick the next port (5174, etc.) |
| Login doesn't work | Re-run `node scripts/seed.js` in the server folder |
| Blank page after login | Make sure both terminals are running (server + client) |

---

## To Stop

Press `Ctrl+C` in both terminal windows.
