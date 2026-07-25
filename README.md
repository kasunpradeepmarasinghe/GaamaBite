# RasaBox Backend — MySQL/MariaDB + PayHere

This is a Node.js + Express API that gives the RasaBox storefront a real database:
product catalog with images, client registration/login, orders with stock tracking,
and PayHere payment processing.

I can't host a live MySQL server for you from here — this project runs on your own
machine or hosting. Follow the steps below in order.

---

## 1. Install prerequisites

- **Node.js** 18+ — check with `node -v`
- **MySQL** or **MariaDB** server running locally or on your host
  - Windows/Mac: install [XAMPP](https://www.apachefriends.org/) or [MySQL Community Server](https://dev.mysql.com/downloads/mysql/)
  - Linux: `sudo apt install mysql-server` (or `mariadb-server`)

## 2. Create the database

```bash
mysql -u root -p < schema.sql
```

This creates a `rasabox` database with `clients`, `products`, `orders`, and
`order_items` tables, and seeds the 6 existing RasaBox products so the shop
isn't empty.

## 3. Configure the backend

```bash
cd rasabox-backend
npm install
cp .env.example .env
```

Open `.env` and fill in:
- `DB_USER` / `DB_PASSWORD` — your MySQL credentials
- `JWT_SECRET` — any long random string (used to sign login tokens)
- `CLIENT_ORIGIN` — the URL your frontend is served from (e.g. `http://localhost:5500`,
  or `*` while testing locally, but lock this down before going live)
- Leave the `PAYHERE_*` values for now — set up in step 6

## 4. Run the server

```bash
npm start
```

You should see `RasaBox API listening on http://localhost:4000`.
Check it's alive: open `http://localhost:4000/api/health` in a browser — it should
return `{"ok":true,...}`.

## 5. Point the frontend at the API

In `rasabox-shop.html`, near the top of the `<script>` block, set:

```js
const API_BASE = 'http://localhost:4000/api';
```

Change this to your real domain once deployed (e.g. `https://api.rasabox.lk/api`).
Open `rasabox-shop.html` in a browser (or serve it with any static server) —
products now load from MySQL, and checkout writes real orders + decrements stock.

### What's wired up in the frontend
- **Products** — fetched from `GET /api/products` on load instead of a hardcoded list
- **Checkout** — `POST /api/orders` creates the order, checks stock inside a DB
  transaction, and decrements it
- **Client registration** — the checkout form now has an optional "save my details"
  step that calls `POST /api/clients/register` so repeat customers don't retype
  everything
- **Payment** — the "Pay" button calls PayHere's checkout instead of the old fake
  card form (see step 6)

## 6. Set up the PayHere payment gateway

PayHere is the standard card-payment gateway for Sri Lankan businesses (LKR, with
COD supported separately in your own checkout flow if you still want it).

1. Sign up at **https://www.payhere.lk** as a merchant. You'll need business/bank
   details to get approved for live payments — while that's pending, you can build
   and test everything in **sandbox mode** for free.
2. In the PayHere dashboard: **Merchant Dashboard → Integrations → Add Domain/App**
   - Add your domain (or `localhost` while testing)
   - Note your **Merchant ID**
   - Generate a **Merchant Secret**
3. Still in Integrations, set your **Notify URL** to:
   `https://your-domain.com/api/payments/payhere/notify`
   (must be a public HTTPS URL in production — PayHere can't reach `localhost`;
   use a tool like [ngrok](https://ngrok.com) to test webhooks locally)
4. Put the Merchant ID and Secret into your backend's `.env`:
   ```
   PAYHERE_MERCHANT_ID=your_merchant_id
   PAYHERE_MERCHANT_SECRET=your_merchant_secret
   PAYHERE_MODE=sandbox
   ```
5. Test a payment with PayHere's sandbox test cards (listed on their docs) — you'll
   see the order's `status` flip from `pending` to `paid` in the `orders` table once
   the notify webhook fires.
6. When you're ready to go live: get merchant approval from PayHere, switch
   `PAYHERE_MODE=live`, and swap in your live Merchant ID/Secret.

**Important:** the merchant secret must only ever live in the backend `.env` file.
It's never sent to the browser — the frontend only receives the pre-computed hash
from `POST /api/payments/payhere/hash`.

## 7. Deploying for real

Pick one:
- **Shared/VPS hosting with Node + MySQL** (e.g. Hostinger, DigitalOcean droplet):
  install Node and MySQL there, copy this folder up, run `npm install && npm start`
  behind a process manager like `pm2`, and put Nginx in front for HTTPS.
- **Managed platforms**: Railway or Render (Node app) + PlanetScale or their
  built-in MySQL add-on for the database — usually the fastest path to a public
  HTTPS URL, which you need anyway for the PayHere notify webhook.

Once deployed, update `API_BASE` in the frontend and `PAYHERE` notify URL to your
live domain.

## API reference

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/products` | List all products |
| GET | `/api/products/:idOrSlug` | Single product |
| POST | `/api/products` | Create product (multipart, `image` file field) |
| PUT | `/api/products/:id` | Update product (image optional) |
| DELETE | `/api/products/:id` | Remove product |
| POST | `/api/clients/register` | Register a client, returns JWT |
| POST | `/api/clients/login` | Login, returns JWT |
| GET | `/api/clients/me` | Current client (needs `Authorization: Bearer <token>`) |
| POST | `/api/orders` | Create order from cart items, decrements stock |
| GET | `/api/orders/:id` | Order + line items |
| POST | `/api/payments/payhere/hash` | Get signed hash before opening PayHere checkout |
| POST | `/api/payments/payhere/notify` | PayHere webhook — marks order paid |
