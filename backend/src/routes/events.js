// Event routes: browse, create, update, RSVP.
// This file also triggers WebSocket broadcasts when events change,
// which is how the real-time notification feature is wired in.

const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/events — browse upcoming events, optionally filtered by category
router.get('/', async (req, res) => {
  const { category, campus } = req.query;

  try {
    const conditions = ['e.start_time >= NOW()'];
    const params = [];

    if (category) {
      params.push(category);
      conditions.push(`c.name = $${params.length}`);
    }
    if (campus) {
      params.push(campus);
      conditions.push(`u.campus = $${params.length}`);
    }

    const query = `
      SELECT e.id, e.title, e.description, e.location, e.start_time, e.end_time,
             c.name AS category, u.name AS created_by_name,
             COUNT(r.id) FILTER (WHERE r.status = 'going') AS going_count
      FROM events e
      LEFT JOIN categories c ON e.category_id = c.id
      LEFT JOIN users u ON e.created_by = u.id
      LEFT JOIN rsvps r ON r.event_id = e.id
      WHERE ${conditions.join(' AND ')}
      GROUP BY e.id, c.name, u.name
      ORDER BY e.start_time ASC
      LIMIT 100
    `;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Fetch events error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/events/:id — single event detail
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT e.*, c.name AS category, u.name AS created_by_name
       FROM events e
       LEFT JOIN categories c ON e.category_id = c.id
       LEFT JOIN users u ON e.created_by = u.id
       WHERE e.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Fetch event error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/events — create a new event (auth required)
// Accepts a `broadcast` function (injected from server.js) so this route
// can push a real-time notification without importing the WS layer directly.
function createEventsRouter(broadcastToInterestedUsers) {
  router.post('/', authMiddleware, async (req, res) => {
    const { title, description, location, start_time, end_time, category_id } = req.body;

    if (!title || !start_time) {
      return res.status(400).json({ error: 'title and start_time are required' });
    }

    try {
      const result = await pool.query(
        `INSERT INTO events (title, description, location, start_time, end_time, category_id, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [title, description, location, start_time, end_time, category_id || null, req.user.id]
      );

      const event = result.rows[0];

      // Fire-and-forget: notify students who'd be interested (e.g. same category)
      // over WebSocket, and persist a notification row for offline users.
      broadcastToInterestedUsers(event).catch((err) =>
        console.error('Broadcast error:', err)
      );

      res.status(201).json(event);
    } catch (err) {
      console.error('Create event error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // PATCH /api/events/:id — update an event (only the creator can edit)
  router.patch('/:id', authMiddleware, async (req, res) => {
    const { title, description, location, start_time, end_time } = req.body;

    try {
      const existing = await pool.query('SELECT created_by FROM events WHERE id = $1', [req.params.id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Event not found' });
      }
      if (existing.rows[0].created_by !== req.user.id) {
        return res.status(403).json({ error: 'Only the event creator can edit this event' });
      }

      const result = await pool.query(
        `UPDATE events
         SET title = COALESCE($1, title),
             description = COALESCE($2, description),
             location = COALESCE($3, location),
             start_time = COALESCE($4, start_time),
             end_time = COALESCE($5, end_time),
             updated_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [title, description, location, start_time, end_time, req.params.id]
      );

      const event = result.rows[0];
      broadcastToInterestedUsers(event, 'event_updated').catch((err) =>
        console.error('Broadcast error:', err)
      );

      res.json(event);
    } catch (err) {
      console.error('Update event error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

// POST /api/events/:id/rsvp — RSVP to an event (auth required)
router.post('/:id/rsvp', authMiddleware, async (req, res) => {
  const { status } = req.body; // 'going' | 'interested' | 'cancelled'
  const validStatuses = ['going', 'interested', 'cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${validStatuses.join(', ')}` });
  }

  try {
    const result = await pool.query(
      `INSERT INTO rsvps (user_id, event_id, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, event_id)
       DO UPDATE SET status = $3
       RETURNING *`,
      [req.user.id, req.params.id, status]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('RSVP error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = { router, createEventsRouter };
