const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// POST /api/clients/register
router.post('/register', async (req, res) => {
  try {
    const { full_name, email, phone, address, district, password } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ error: 'full_name, email and password are required' });
    }
    const [existing] = await pool.query('SELECT id FROM clients WHERE email=?', [email]);
    if (existing.length) return res.status(409).json({ error: 'This email is already registered' });

    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO clients (full_name, email, phone, address, district, password_hash) VALUES (?,?,?,?,?,?)',
      [full_name, email, phone || null, address || null, district || null, password_hash]
    );
    const token = jwt.sign({ id: result.insertId, email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, client: { id: result.insertId, full_name, email } });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/clients/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM clients WHERE email=?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid email or password' });

    const client = rows[0];
    const ok = await bcrypt.compare(password, client.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid email or password' });

    const token = jwt.sign({ id: client.id, email: client.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, client: { id: client.id, full_name: client.full_name, email: client.email } });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/clients/me — requires Authorization: Bearer <token>
router.get('/me', requireAuth, async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, full_name, email, phone, address, district, created_at FROM clients WHERE id=?',
    [req.user.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Not found' });
  res.json(rows[0]);
});

module.exports = router;
