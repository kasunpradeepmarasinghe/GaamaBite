const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../db');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '');
    cb(null, `${Date.now()}-${safeName}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Only image uploads are allowed'));
    cb(null, true);
  }
});

// GET /api/products — list all
router.get('/', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM products ORDER BY created_at DESC');
  res.json(rows);
});

// GET /api/products/:idOrSlug — single product
router.get('/:idOrSlug', async (req, res) => {
  const { idOrSlug } = req.params;
  const [rows] = await pool.query('SELECT * FROM products WHERE id = :v OR slug = :v LIMIT 1', { v: idOrSlug });
  if (!rows.length) return res.status(404).json({ error: 'Product not found' });
  res.json(rows[0]);
});

// POST /api/products — create (multipart/form-data with an "image" file field)
router.post('/', upload.single('image'), async (req, res) => {
  try {
    const { slug, name, tag, price, description, stock_qty } = req.body;
    if (!slug || !name || !price) return res.status(400).json({ error: 'slug, name and price are required' });
    const image_path = req.file ? `/uploads/${req.file.filename}` : null;
    const [result] = await pool.query(
      'INSERT INTO products (slug, name, tag, price, description, image_path, stock_qty) VALUES (?,?,?,?,?,?,?)',
      [slug, name, tag || null, price, description || null, image_path, stock_qty || 0]
    );
    res.status(201).json({ id: result.insertId, image_path });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/products/:id — update (image optional)
router.put('/:id', upload.single('image'), async (req, res) => {
  try {
    const { name, tag, price, description, stock_qty } = req.body;
    const sets = ['name=?', 'tag=?', 'price=?', 'description=?', 'stock_qty=?'];
    const values = [name, tag || null, price, description || null, stock_qty];
    if (req.file) {
      sets.push('image_path=?');
      values.push(`/uploads/${req.file.filename}`);
    }
    values.push(req.params.id);
    await pool.query(`UPDATE products SET ${sets.join(', ')} WHERE id=?`, values);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/products/:id
router.delete('/:id', async (req, res) => {
  await pool.query('DELETE FROM products WHERE id=?', [req.params.id]);
  res.json({ ok: true });
});

module.exports = router;
