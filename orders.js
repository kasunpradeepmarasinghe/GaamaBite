const express = require('express');
const pool = require('../db');

const router = express.Router();

// POST /api/orders — create an order from cart items
// body: { client_id?, guest_name, guest_email, delivery_address, items: [{product_id, qty}] }
router.post('/', async (req, res) => {
  const { client_id, guest_name, guest_email, delivery_address, items } = req.body;
  if (!delivery_address) return res.status(400).json({ error: 'delivery_address is required' });
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'No items in order' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let total = 0;
    const lines = [];
    for (const it of items) {
      const [rows] = await conn.query('SELECT price, stock_qty FROM products WHERE id=? FOR UPDATE', [it.product_id]);
      if (!rows.length) throw new Error(`Product ${it.product_id} not found`);
      const product = rows[0];
      if (product.stock_qty < it.qty) throw new Error(`Insufficient stock for product ${it.product_id}`);
      total += Number(product.price) * it.qty;
      lines.push({ ...it, unit_price: product.price });
    }

    const [orderResult] = await conn.query(
      'INSERT INTO orders (client_id, guest_name, guest_email, delivery_address, total_amount, status) VALUES (?,?,?,?,?,?)',
      [client_id || null, guest_name || null, guest_email || null, delivery_address, total, 'pending']
    );
    const orderId = orderResult.insertId;

    for (const line of lines) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, qty, unit_price) VALUES (?,?,?,?)',
        [orderId, line.product_id, line.qty, line.unit_price]
      );
      await conn.query('UPDATE products SET stock_qty = stock_qty - ? WHERE id=?', [line.qty, line.product_id]);
    }

    await conn.commit();
    res.status(201).json({ order_id: orderId, total });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// GET /api/orders/:id — order + line items
router.get('/:id', async (req, res) => {
  const [orderRows] = await pool.query('SELECT * FROM orders WHERE id=?', [req.params.id]);
  if (!orderRows.length) return res.status(404).json({ error: 'Order not found' });
  const [items] = await pool.query(
    `SELECT oi.*, p.name, p.image_path FROM order_items oi
     JOIN products p ON p.id = oi.product_id WHERE oi.order_id=?`,
    [req.params.id]
  );
  res.json({ ...orderRows[0], items });
});

module.exports = router;
