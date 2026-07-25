const express = require('express');
const crypto = require('crypto');
const pool = require('../db');

const router = express.Router();

// POST /api/payments/payhere/hash
// The frontend calls this right before opening the PayHere checkout popup.
// The merchant secret NEVER goes to the browser — only the resulting hash does.
router.post('/payhere/hash', (req, res) => {
  const { order_id, amount, currency } = req.body;
  if (!order_id || !amount) return res.status(400).json({ error: 'order_id and amount are required' });

  const merchantId = process.env.PAYHERE_MERCHANT_ID;
  const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;
  const amountFormatted = Number(amount).toFixed(2);
  const currencyCode = currency || 'LKR';

  const secretHash = crypto.createHash('md5').update(merchantSecret).digest('hex').toUpperCase();
  const hash = crypto
    .createHash('md5')
    .update(merchantId + order_id + amountFormatted + currencyCode + secretHash)
    .digest('hex')
    .toUpperCase();

  res.json({ merchant_id: merchantId, hash, amount: amountFormatted, currency: currencyCode });
});

// POST /api/payments/payhere/notify
// PayHere calls this server-to-server after a payment attempt (set as "Notify URL"
// in your PayHere merchant dashboard). It must be a publicly reachable HTTPS URL
// in production — PayHere cannot reach localhost.
router.post('/payhere/notify', express.urlencoded({ extended: true }), async (req, res) => {
  const {
    merchant_id, order_id, payhere_amount, payhere_currency,
    status_code, md5sig, payment_id
  } = req.body;

  const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;
  const secretHash = crypto.createHash('md5').update(merchantSecret).digest('hex').toUpperCase();
  const localSig = crypto
    .createHash('md5')
    .update(merchant_id + order_id + payhere_amount + payhere_currency + status_code + secretHash)
    .digest('hex')
    .toUpperCase();

  if (localSig !== md5sig) {
    console.warn('PayHere signature mismatch for order', order_id);
    return res.status(400).send('Invalid signature');
  }

  // status_code: 2 = success, 0 = pending, -1 = cancelled, -2 = failed, -3 = chargedback
  const newStatus = status_code === '2' ? 'paid' : status_code === '0' ? 'pending' : 'failed';
  await pool.query(
    'UPDATE orders SET status=?, payment_method=?, payment_ref=? WHERE id=?',
    [newStatus, 'payhere', payment_id || null, order_id]
  );

  res.status(200).send('OK');
});

module.exports = router;
