// Resource routes: students share study materials (notes, links, files).
// Kept simpler than events since there's no RSVP/notification complexity here.

const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/resources — browse, optionally filtered by course code or category
router.get('/', async (req, res) => {
  const { course_code, category } = req.query;

  try {
    const conditions = ['1=1'];
    const params = [];

    if (course_code) {
      params.push(course_code);
      conditions.push(`r.course_code = $${params.length}`);
    }
    if (category) {
      params.push(category);
      conditions.push(`c.name = $${params.length}`);
    }

    const result = await pool.query(
      `SELECT r.id, r.title, r.description, r.file_url, r.course_code, r.created_at,
              c.name AS category, u.name AS uploaded_by_name
       FROM resources r
       LEFT JOIN categories c ON r.category_id = c.id
       LEFT JOIN users u ON r.uploaded_by = u.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.created_at DESC
       LIMIT 100`,
      params
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Fetch resources error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/resources — share a new resource (auth required)
router.post('/', authMiddleware, async (req, res) => {
  const { title, description, file_url, course_code, category_id } = req.body;

  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO resources (title, description, file_url, course_code, category_id, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [title, description, file_url, course_code, category_id || null, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create resource error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/resources/:id — only uploader can delete
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM resources WHERE id = $1 AND uploaded_by = $2 RETURNING id',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found or not owned by you' });
    }
    res.status(204).send();
  } catch (err) {
    console.error('Delete resource error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
