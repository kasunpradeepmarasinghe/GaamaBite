-- RasaBox database schema — MySQL / MariaDB
-- Run: mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS rasabox CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rasabox;

-- Registered customers
CREATE TABLE IF NOT EXISTS clients (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(150) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  phone         VARCHAR(30),
  address       VARCHAR(255),
  district      VARCHAR(80),
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products, with image path + stock quantity
CREATE TABLE IF NOT EXISTS products (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  slug        VARCHAR(80) NOT NULL UNIQUE,
  name        VARCHAR(150) NOT NULL,
  tag         VARCHAR(50),
  price       DECIMAL(10,2) NOT NULL,
  description TEXT,
  image_path  VARCHAR(255),
  stock_qty   INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Orders (client_id is NULL for guest checkout)
CREATE TABLE IF NOT EXISTS orders (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  client_id        INT NULL,
  guest_name       VARCHAR(150),
  guest_email      VARCHAR(150),
  delivery_address VARCHAR(255) NOT NULL,
  total_amount     DECIMAL(10,2) NOT NULL,
  status           ENUM('pending','paid','failed','shipped','delivered','cancelled') DEFAULT 'pending',
  payment_method   VARCHAR(40),
  payment_ref      VARCHAR(120),
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
);

-- Line items per order
CREATE TABLE IF NOT EXISTS order_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  order_id   INT NOT NULL,
  product_id INT NOT NULL,
  qty        INT NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Seed the six existing RasaBox products so the storefront isn't empty on first run
INSERT INTO products (slug, name, tag, price, description, image_path, stock_qty) VALUES
('murukku',  'Murukku Twist',    'crunch',  9.50, 'Rice-flour spirals fried till they snap, dusted with chili salt.', NULL, 100),
('kadala',   'Kadala Badun',     'roasted', 8.00, 'Slow-roasted chickpea mixture with curry leaf and coconut sambol.', NULL, 100),
('achcharu', 'Achcharu Mix',     'tangy',  10.50, 'Sun-dried fruit pickled in chili and vinegar — sweet, sour, sharp.', NULL, 100),
('kokis',    'Kokis Rosette',    'festive',11.00, 'Rice-flour rosettes fried in coconut oil, New Year table classic.', NULL, 100),
('cashew',   'Devilled Cashew',  'roasted',13.50, 'Whole cashews tossed in a dry chili-onion glaze, no oil pooling.', NULL, 100),
('spicebox', 'Spice Rub Trio',   'pantry', 16.00, 'Three tins — roasted curry powder, chili flakes, rampe salt.', NULL, 100)
ON DUPLICATE KEY UPDATE name=VALUES(name);
