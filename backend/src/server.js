// Main server entry point.
// Creates the Express app, attaches the HTTP server, and layers the
// WebSocket server on top of the same HTTP server (same port — this is
// the standard pattern for Node, no separate WS port needed).

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');

const authRoutes = require('./routes/auth');
const { router: eventsRouter, createEventsRouter } = require('./routes/events');
const resourcesRoutes = require('./routes/resources');
const notificationsRoutes = require('./routes/notifications');
const setupWebSocketServer = require('./ws/notifications');

const app = express();
const server = http.createServer(app);

// --- Middleware ---
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || '*' }));
app.use(express.json());

// Simple request logger with timing — handy for sanity-checking latency locally
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} - ${Date.now() - start}ms`);
  });
  next();
});

// --- WebSocket setup (must happen before routes that need to broadcast) ---
const { broadcastToInterestedUsers } = setupWebSocketServer(server);

// --- Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/events', eventsRouter); // GET routes (no broadcast needed)
app.use('/api/events', createEventsRouter(broadcastToInterestedUsers)); // POST/PATCH (broadcast needed)
app.use('/api/resources', resourcesRoutes);
app.use('/api/notifications', notificationsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// --- Error handling fallback ---
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong' });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 CampusConnect API running on http://localhost:${PORT}`);
  console.log(`🔌 WebSocket available at ws://localhost:${PORT}/ws`);
});
