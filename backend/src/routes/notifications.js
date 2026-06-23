// Routes for fetching persisted notifications (e.g. on app load,
// before/regardless of WebSocket connection) and marking them read.

const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/notifications — current user's notifications, most recent first
router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT n.id, n.type, n.message, n.is_read, n.created_at,
              e.id AS event_id, e.title AS event_title, e.start_time AS event_start_time
       FROM notifications n
       LEFT JOIN events e ON n.event_id = e.id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Fetch notifications error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/notifications/:id/read — mark a single notification as read
router.patch('/:id/read', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE notifications SET is_read = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Mark read error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
