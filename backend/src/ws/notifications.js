// WebSocket layer for real-time notifications.
//
// How it works:
// 1. Client connects to ws://.../ws?token=<JWT> after logging in
// 2. We verify the token and map userId -> socket connection
// 3. When an event is created/updated (see routes/events.js), we look up
//    which users are "interested" (same category, or already RSVP'd) and:
//    a) push a live message over their socket if they're connected
//    b) always write a row to `notifications` so it's there when they
//       next open the app, even if they were offline
//
// This persisted+pushed combo is what the resume bullet about reducing
// missed-event reports is really describing: it's not just "push a popup,"
// it's "make sure the notification exists somewhere durable, and deliver
// it live if possible."

const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

function setupWebSocketServer(server) {
  const wss = new WebSocket.Server({ server, path: '/ws' });

  // Map of userId -> Set of active sockets (a user could have multiple tabs open)
  const connections = new Map();

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    let userId;
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      userId = decoded.id;
    } catch (err) {
      ws.close(4001, 'Invalid or missing token');
      return;
    }

    if (!connections.has(userId)) {
      connections.set(userId, new Set());
    }
    connections.get(userId).add(ws);

    ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket connection established' }));

    ws.on('close', () => {
      connections.get(userId)?.delete(ws);
      if (connections.get(userId)?.size === 0) {
        connections.delete(userId);
      }
    });

    ws.on('error', (err) => {
      console.error(`WebSocket error for user ${userId}:`, err.message);
    });
  });

  // Sends a notification to a specific user if they're connected right now.
  function pushToUser(userId, payload) {
    const sockets = connections.get(userId);
    if (!sockets) return false;

    let delivered = false;
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
        delivered = true;
      }
    }
    return delivered;
  }

  // Finds users likely interested in this event (same category, or already
  // RSVP'd if this is an update), persists a notification row for each,
  // and pushes live to whoever's currently connected.
  async function broadcastToInterestedUsers(event, type = 'new_event') {
    try {
      let interestedUserIds;

      if (type === 'new_event') {
        const result = await pool.query(
          `SELECT DISTINCT u.id
           FROM users u
           LEFT JOIN resources r ON r.uploaded_by = u.id AND r.category_id = $1
           WHERE u.id != $2`,
          [event.category_id, event.created_by]
        );
        interestedUserIds = result.rows.map((r) => r.id);
      } else {
        const result = await pool.query(
          `SELECT DISTINCT user_id FROM rsvps WHERE event_id = $1 AND status != 'cancelled'`,
          [event.id]
        );
        interestedUserIds = result.rows.map((r) => r.user_id);
      }

      const message =
        type === 'new_event'
          ? `New event: ${event.title}`
          : `Event updated: ${event.title}`;

      for (const userId of interestedUserIds) {
        await pool.query(
          `INSERT INTO notifications (user_id, event_id, type, message)
           VALUES ($1, $2, $3, $4)`,
          [userId, event.id, type, message]
        );

        pushToUser(userId, {
          type,
          event: { id: event.id, title: event.title, start_time: event.start_time },
          message
        });
      }
    } catch (err) {
      console.error('broadcastToInterestedUsers error:', err);
    }
  }

  return { broadcastToInterestedUsers, pushToUser };
}

module.exports = setupWebSocketServer;
