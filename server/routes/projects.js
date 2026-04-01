const express = require('express');
const { v4: uuid } = require('uuid');
const crypto = require('crypto');
const { z } = require('zod');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

const ProjectSchema = z.object({
  name: z.string().min(1).max(200),
  domain: z.string().optional(),
});

// List projects for current user
router.get('/', (req, res) => {
  const projects = db.prepare(`
    SELECT p.*, 
      (SELECT COUNT(*) FROM events WHERE project_id = p.id) as event_count,
      (SELECT COUNT(DISTINCT session_id) FROM events WHERE project_id = p.id AND created_at > datetime('now','-24 hours')) as sessions_today
    FROM projects p
    LEFT JOIN project_members pm ON pm.project_id = p.id
    WHERE p.owner_id = ? OR pm.user_id = ?
    GROUP BY p.id
    ORDER BY p.created_at DESC
  `).all(req.user.id, req.user.id);
  res.json({ projects });
});

// Create project
router.post('/', (req, res) => {
  try {
    const data = ProjectSchema.parse(req.body);
    const id = uuid();
    const apiKey = `pk_${crypto.randomBytes(24).toString('hex')}`;

    db.prepare('INSERT INTO projects (id, name, domain, owner_id, api_key) VALUES (?, ?, ?, ?, ?)')
      .run(id, data.name, data.domain || null, req.user.id, apiKey);

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    res.status(201).json({ project });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors });
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// Get single project
router.get('/:id', (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json({ project });
});

// Delete project
router.delete('/:id', (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (project.owner_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not authorized' });
  }
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Rotate API key
router.post('/:id/rotate-key', (req, res) => {
  const newKey = `pk_${crypto.randomBytes(24).toString('hex')}`;
  db.prepare('UPDATE projects SET api_key = ? WHERE id = ?').run(newKey, req.params.id);
  res.json({ api_key: newKey });
});

module.exports = router;
