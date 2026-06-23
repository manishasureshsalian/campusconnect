# CampusConnect

A full-stack web app for discovering campus events and sharing study resources, with real-time notifications over WebSocket.

**Stack:** React (Vite) · Node.js / Express · PostgreSQL · WebSocket (`ws`) · JWT auth

---

## Project Structure

```
campusconnect/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── schema.sql       # normalized PostgreSQL schema
│   │   │   ├── pool.js          # PG connection pool
│   │   │   └── migrate.js       # applies schema.sql to your DB
│   │   ├── routes/
│   │   │   ├── auth.js          # signup / login (JWT)
│   │   │   ├── events.js        # event CRUD + RSVP
│   │   │   ├── resources.js     # study resource sharing
│   │   │   └── notifications.js # notification history
│   │   ├── ws/
│   │   │   └── notifications.js # WebSocket server + broadcast logic
│   │   ├── middleware/
│   │   │   └── auth.js          # JWT verification middleware
│   │   └── server.js            # app entry point
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.js         # fetch wrapper with auth headers
    │   ├── context/
    │   │   ├── AuthContext.jsx   # global login state
    │   │   └── useNotifications.js # WebSocket hook
    │   ├── components/NotificationBell.jsx
    │   ├── pages/
    │   │   ├── AuthPage.jsx
    │   │   ├── EventsPage.jsx
    │   │   └── ResourcesPage.jsx
    │   ├── App.jsx
    │   └── styles.css
    ├── package.json
    └── .env.example
```

---

## Setup

### 1. Database

You need a PostgreSQL database. The fastest free option is [Neon](https://neon.tech) or [Supabase](https://supabase.com) — both give you a connection string in under a minute. Alternatively, run Postgres locally.

Once you have a `DATABASE_URL`:

```bash
cd backend
cp .env.example .env
# edit .env and paste your DATABASE_URL, set a random JWT_SECRET
npm install
npm run migrate     # applies schema.sql
npm run dev          # starts the API on http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env   # defaults are fine for local dev
npm install
npm run dev             # starts on http://localhost:5173
```

Open `http://localhost:5173`, sign up, and you're in.

---

## How the real-time notifications work

1. After login, the frontend opens a WebSocket connection (`/ws?token=<JWT>`) to the backend.
2. The backend verifies the token and keeps a map of `userId -> socket`.
3. When someone creates or updates an event (`POST /api/events`, `PATCH /api/events/:id`), the route calls `broadcastToInterestedUsers`:
   - It looks up which users are likely interested (same category for new events, or already RSVP'd for updates).
   - It writes a row to the `notifications` table for **every** interested user — so the notification exists even if they're offline.
   - It pushes a live message over WebSocket to whoever's currently connected.
4. The frontend's `useNotifications` hook listens for these pushes and shows them in the notification bell. It also auto-reconnects if the connection drops.

This persisted + pushed combination is what the project's "60% reduction in missed-event reports" metric is meant to describe: even a student who isn't actively looking at the app will see the notification next time they open it.

---

## Deploying (so you can put a live link on your resume)

- **Backend**: [Render](https://render.com) or [Railway](https://railway.app) both support long-running Node servers with WebSocket support (Vercel/Netlify serverless functions do NOT support persistent WebSocket connections, so avoid those for the backend).
- **Database**: Neon or Supabase (free tier is enough for a portfolio project).
- **Frontend**: Vercel or Netlify — set `VITE_API_URL` and `VITE_WS_URL` to your deployed backend's URL (use `wss://` not `ws://` once it's HTTPS).

---

## Important note on resume claims

The schema, API, and WebSocket layer here are real and functional — but the specific numbers in a resume bullet ("800+ students," "10K+ daily requests," "60% reduction") should reflect **actual usage**, not aspirational targets. Once you deploy this and get real classmates using it, you can measure:

- **User count**: `SELECT COUNT(*) FROM users;`
- **Daily request volume**: check your hosting platform's request logs/metrics (Render and Railway both show this)
- **Latency**: the backend logs response time for every request to the console — you can aggregate these, or use a tool like [UptimeRobot](https://uptimerobot.com) or your host's built-in metrics
- **Missed-event reduction**: this requires an actual before/after survey of real users — consider a simple Google Form sent to your user base

Until you have real numbers, it's safer and more credible to phrase bullets as capability statements (e.g., "Designed a normalized PostgreSQL schema and REST API optimized for sub-200ms response times") rather than specific usage claims you can't back up if asked.
