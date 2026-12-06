import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import db from './store.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

if (process.env.NODE_ENV === 'production') {
  const invalidConfiguration = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET === 'replace-with-a-long-random-secret') {
    invalidConfiguration.push('JWT_SECRET must be a unique random value of at least 32 characters');
  }
  if (!process.env.ADMIN_EMAIL || process.env.ADMIN_EMAIL === 'owner@example.com') {
    invalidConfiguration.push('ADMIN_EMAIL must be a real, owner-controlled address');
  }
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12 || process.env.ADMIN_PASSWORD === 'change-this-before-deploying') {
    invalidConfiguration.push('ADMIN_PASSWORD must be a unique value of at least 12 characters');
  }
  if (invalidConfiguration.length) {
    throw new Error(`Production configuration is incomplete: ${invalidConfiguration.join('; ')}.`);
  }
}

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(uploadDir));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 250, standardHeaders: true, legacyHeaders: false }));

const productInput = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(5).max(500),
  price: z.coerce.number().positive().max(10000000),
  image: z.string().trim().max(500).optional().default(''),
  sizes: z.array(z.string().trim().max(20)).max(20).default([]),
  colours: z.array(z.string().trim().max(30)).max(20).default([]),
  colourImages: z.record(z.string().trim().min(1).max(30), z.string().trim().min(1).max(500)).optional().default({}),
  stockQuantity: z.union([z.null(), z.coerce.number().int().min(0).max(1000000)]).optional().default(null),
}).superRefine((item, context) => {
  for (const colour of Object.keys(item.colourImages)) {
    if (!item.colours.includes(colour)) {
      context.addIssue({ code: 'custom', message: `Colour image "${colour}" must match a name in the Colours field.`, path: ['colourImages', colour] });
    }
  }
});
const contactInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().default(''),
  subject: z.string().trim().min(2).max(150),
  message: z.string().trim().min(10).max(3000),
});
const reviewInput = z.object({
  name: z.string().trim().min(2).max(80),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1000),
});
const newsletterInput = z.object({
  email: z.string().trim().email().max(200),
  consent: z.literal(true),
});
const orderInput = z.object({
  customerName: z.string().trim().max(100).optional().default(''),
  customerPhone: z.string().trim().max(30).optional().default(''),
  customerEmail: z.string().trim().email().max(200).optional().or(z.literal('')).default(''),
  county: z.string().trim().max(80).optional().default(''),
  town: z.string().trim().max(100).optional().default(''),
  deliveryAddress: z.string().trim().max(500).optional().default(''),
  deliveryInstructions: z.string().trim().max(500).optional().default(''),
  paymentMethod: z.enum(['whatsapp', 'mpesa', 'card']).optional().default('whatsapp'),
  items: z.array(z.object({
    productId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(50),
    size: z.string().trim().max(20).optional().default(''),
    colour: z.string().trim().max(30).optional().default(''),
  })).min(1).max(50),
});
const imageExtensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif' };
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${imageExtensions[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, Object.hasOwn(imageExtensions, file.mimetype)),
});

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token || !process.env.JWT_SECRET) return res.status(401).json({ error: 'Sign in is required.' });
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET);
    if (user.role !== 'admin') return res.status(403).json({ error: 'Administrator access is required.' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}
function authenticateCustomer(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token || !process.env.JWT_SECRET) return res.status(401).json({ error: 'Sign in is required.' });
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET);
    if (user.role !== 'customer') return res.status(403).json({ error: 'Customer account access is required.' });
    req.customer = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}
function validate(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) return { error: result.error.issues[0]?.message || 'Please check the submitted information.' };
  return { data: result.data };
}
function productListRow(row) {
  return {
    ...row,
    sizes: JSON.parse(row.sizes),
    colours: JSON.parse(row.colours),
    colourImages: JSON.parse(row.colour_images || '{}'),
    stockQuantity: row.stock_quantity ?? null,
    isSample: Boolean(row.is_sample),
  };
}
const adminLoginLimiter = rateLimit({ windowMs: 15 *  60 * 1000, limit: 8, message: { error: 'Too many sign-in attempts. Try again later.' } });
const configuredAdminPasswordHash = process.env.ADMIN_PASSWORD ? bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10) : '';

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
function businessSettings() {
  const saved = Object.fromEntries(db.prepare('SELECT key, value FROM business_settings').all().map(({ key, value }) => [key, value]));
  return {
    name: saved.name || process.env.BUSINESS_NAME || 'BAHATI FASHION HOUSE',
    phone: saved.phone || process.env.BUSINESS_PHONE || '+254110513073',
    whatsapp: (saved.whatsapp || process.env.WHATSAPP_PHONE || '254110513073').replace(/\D/g, ''),
    email: saved.email || process.env.BUSINESS_EMAIL || 'imbalajoy@gmail.com',
    instagram: saved.instagram || process.env.INSTAGRAM_URL || 'https://www.instagram.com/j0ey_ab.by/',
    address: saved.address || process.env.BUSINESS_ADDRESS || 'Kitale, Kenya',
    mapQuery: saved.mapQuery || process.env.BUSINESS_MAP_QUERY || 'Kitale, Kenya',
    hours: saved.hours || process.env.BUSINESS_HOURS || 'Contact us for current opening hours',
    deliveryFeeKes: saved.deliveryFeeKes ?? process.env.DELIVERY_FEE_KES ?? '',
  };
}
app.get('/api/business-settings', (_req, res) => res.json(businessSettings()));
app.get('/api/products', (req, res) => {
  const rows = req.query.category && req.query.category !== 'All'
    ? db.prepare('SELECT * FROM products WHERE category = ? ORDER BY id DESC').all(String(req.query.category))
    : db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  res.json(rows.map(productListRow));
});
app.get('/api/products/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Product not found.' });
  res.json(productListRow(row));
});
app.post('/api/orders', (req, res) => {
  const parsed = validate(orderInput, req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const order = parsed.data;
  const isCheckout = Boolean(order.county || order.town || order.deliveryAddress);
  if (isCheckout && (!order.customerName || !order.customerPhone || !order.customerEmail || !order.county || !order.town || !order.deliveryAddress)) {
    return res.status(400).json({ error: 'Provide your name, phone, email, county, town, and delivery address to check out.' });
  }
  if (order.customerPhone && !/^(?:\+?254|0)(?:1|7)\d{8}$/.test(order.customerPhone.replace(/[\s()-]/g, ''))) {
    return res.status(400).json({ error: 'Enter a valid Kenyan mobile phone number.' });
  }
  if (order.paymentMethod !== 'whatsapp') {
    return res.status(503).json({ error: 'Online payments are not configured. Choose WhatsApp ordering instead.' });
  }
  const configuredDeliveryFee = businessSettings().deliveryFeeKes;
  if (isCheckout && configuredDeliveryFee === '') {
    return res.status(503).json({ error: 'Delivery charges are not configured yet. Contact the business to confirm delivery costs.' });
  }
  const list = [];
  const stockRequests = new Map();
  for (const item of order.items) {
    const product = db.prepare('SELECT id, name, price, stock_quantity FROM products WHERE id = ?').get(item.productId);
    if (!product) return res.status(400).json({ error: 'An item in your cart is no longer available.' });
    const stockRequest = stockRequests.get(product.id) || { quantity: 0, stockQuantity: product.stock_quantity };
    stockRequest.quantity += item.quantity;
    if (stockRequest.stockQuantity !== null && stockRequest.quantity > stockRequest.stockQuantity) {
      return res.status(409).json({ error: `${product.name} does not have enough stock for this quantity.` });
    }
    stockRequests.set(product.id, stockRequest);
    list.push({ id: product.id, name: product.name, price: product.price, size: item.size, colour: item.colour, quantity: item.quantity, subtotal: product.price * item.quantity, stockTracked: product.stock_quantity !== null });
  }
  const subtotal = list.reduce((sum, item) => sum + item.subtotal, 0);
  const deliveryFee = Number(configuredDeliveryFee || 0);
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) return res.status(503).json({ error: 'Delivery pricing is not configured correctly. Please contact the business.' });
  const total = subtotal + deliveryFee;
  const orderNumber = `BHF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
  let customerId = null;
  const optionalToken = req.headers.authorization?.replace(/^Bearer /, '');
  if (optionalToken && process.env.JWT_SECRET) {
    try {
      const identity = jwt.verify(optionalToken, process.env.JWT_SECRET);
      if (identity.role === 'customer') customerId = db.prepare('SELECT id FROM customers WHERE id = ?').get(identity.id)?.id || null;
    } catch {
      return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    }
  }
  const result = db.transaction(() => {
    for (const [productId, stockRequest] of stockRequests) {
      if (stockRequest.stockQuantity === null) continue;
      const reserved = db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ? AND stock_quantity >= ?')
        .run(stockRequest.quantity, productId, stockRequest.quantity);
      if (!reserved.changes) {
        const reservationError = new Error('Stock changed while this order was being prepared. Please review your bag.');
        reservationError.statusCode = 409;
        throw reservationError;
      }
    }
    return db.prepare(`INSERT INTO orders
      (order_number, customer_id, customer_name, customer_phone, customer_email, county, town, delivery_address, delivery_instructions, delivery_fee, payment_method, items, total, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      orderNumber, customerId, order.customerName, order.customerPhone, order.customerEmail, order.county, order.town,
      order.deliveryAddress, order.deliveryInstructions, deliveryFee, order.paymentMethod,
      JSON.stringify(list), total, 'pending', new Date().toISOString(),
    );
  });
  res.status(201).json({ id: result.lastInsertRowid, orderNumber, subtotal, deliveryFee, total, paymentStatus: 'unpaid', items: list });
});
app.post('/api/contact', (req, res) => {
  const parsed = validate(contactInput, req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { name, email, phone, subject, message } = parsed.data;
  db.prepare('INSERT INTO inquiries (name, email, phone, subject, message, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    name, email, phone, subject, message, new Date().toISOString(),
  );
  res.status(201).json({ message: 'Your message has been received by the website. Email forwarding is not configured yet.' });
});
app.post('/api/newsletter', (req, res) => {
  const parsed = validate(newsletterInput, req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const result = db.prepare('INSERT OR IGNORE INTO newsletter_subscriptions (email, consent, created_at) VALUES (?, 1, ?)').run(parsed.data.email, new Date().toISOString());
  res.status(201).json({ message: result.changes ? 'Your interest has been recorded. Email confirmation is not configured yet.' : 'This email is already on the interest list. Email confirmation is not configured yet.' });
});
app.get('/api/reviews', (_req, res) => {
  const rows = db.prepare('SELECT id, name, rating, comment, created_at FROM reviews WHERE approved = 1 ORDER BY id DESC').all();
  res.json(rows);
});
app.post('/api/reviews', (req, res) => {
  const parsed = validate(reviewInput, req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { name, rating, comment } = parsed.data;
  db.prepare('INSERT INTO reviews (name, rating, comment, approved, created_at) VALUES (?, ?, ?, 0, ?)').run(name, rating, comment, new Date().toISOString());
  res.status(201).json({ message: 'Thank you. Your review has been submitted for approval.' });
});
app.post('/api/payment-intents', (_req, res) => res.status(503).json({
  error: 'Online payments are not configured. Please use WhatsApp ordering while the business connects a payment provider.',
}));
const customerAuthLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false });
app.post('/api/customer/register', customerAuthLimiter, (req, res) => {
  const parsed = validate(z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(200),
    phone: z.string().trim().regex(/^(?:\+?254|0)(?:1|7)\d{8}$/, 'Enter a valid Kenyan mobile number.'),
    password: z.string().min(10).max(128),
  }), req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  if (!process.env.JWT_SECRET) return res.status(503).json({ error: 'Customer accounts are not configured on this server.' });
  const { name, email, phone, password } = parsed.data;
  if (db.prepare('SELECT id FROM customers WHERE email = ? COLLATE NOCASE').get(email)) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }
  const result = db.prepare('INSERT INTO customers (name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, phone, bcrypt.hashSync(password, 12), new Date().toISOString());
  const customer = { id: result.lastInsertRowid, name, email: email.toLowerCase(), phone };
  const token = jwt.sign({ ...customer, role: 'customer' }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, customer });
});
app.post('/api/customer/login', customerAuthLimiter, (req, res) => {
  const parsed = validate(z.object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(128) }), req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  if (!process.env.JWT_SECRET) return res.status(503).json({ error: 'Customer accounts are not configured on this server.' });
  const customer = db.prepare('SELECT id, name, email, phone, password_hash FROM customers WHERE email = ? COLLATE NOCASE').get(parsed.data.email);
  if (!customer || !bcrypt.compareSync(parsed.data.password, customer.password_hash)) return res.status(401).json({ error: 'Email or password is incorrect.' });
  const profile = { id: customer.id, name: customer.name, email: customer.email, phone: customer.phone };
  const token = jwt.sign({ ...profile, role: 'customer' }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, customer: profile });
});
app.get('/api/customer/me', authenticateCustomer, (req, res) => {
  const customer = db.prepare('SELECT id, name, email, phone FROM customers WHERE id = ?').get(req.customer.id);
  if (!customer) return res.status(404).json({ error: 'Customer account not found.' });
  res.json(customer);
});
app.get('/api/customer/orders', authenticateCustomer, (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC').all(req.customer.id);
  res.json(orders.map((order) => ({ ...order, items: JSON.parse(order.items) })));
});
app.get('/api/customer/wishlist', authenticateCustomer, (req, res) => {
  const rows = db.prepare(`SELECT p.* FROM products p
    INNER JOIN wishlists w ON w.product_id = p.id WHERE w.customer_id = ? ORDER BY w.created_at DESC`).all(req.customer.id);
  res.json(rows.map(productListRow));
});
app.put('/api/customer/wishlist/:productId', authenticateCustomer, (req, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isSafeInteger(productId) || productId < 1) return res.status(400).json({ error: 'Invalid product.' });
  if (!db.prepare('SELECT id FROM products WHERE id = ?').get(productId)) return res.status(404).json({ error: 'Product not found.' });
  db.prepare('INSERT OR IGNORE INTO wishlists (customer_id, product_id, created_at) VALUES (?, ?, ?)').run(req.customer.id, productId, new Date().toISOString());
  res.status(204).end();
});
app.delete('/api/customer/wishlist/:productId', authenticateCustomer, (req, res) => {
  db.prepare('DELETE FROM wishlists WHERE customer_id = ? AND product_id = ?').run(req.customer.id, Number(req.params.productId));
  res.status(204).end();
});
app.post('/api/admin/login', adminLoginLimiter, asyncRoute(async (req, res) => {
  const email = z.string().email().safeParse(req.body?.email);
  const password = z.string().min(1).safeParse(req.body?.password);
  if (!email.success || !password.success) return res.status(400).json({ error: 'Enter a valid email and password.' });
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || !process.env.JWT_SECRET) {
    return res.status(503).json({ error: 'Admin sign-in is not configured. Set ADMIN_EMAIL, ADMIN_PASSWORD, and JWT_SECRET in the server environment.' });
  }
  const matches = email.data.toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase()
    && await bcrypt.compare(password.data, configuredAdminPasswordHash);
  if (!matches) return res.status(401).json({ error: 'Email or password is incorrect.' });
  const token = jwt.sign({ role: 'admin', email: email.data }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token });
}));
app.get('/api/admin/products', authenticate, (_req, res) => {
  res.json(db.prepare('SELECT * FROM products ORDER BY id DESC').all().map(productListRow));
});
app.post('/api/admin/products', authenticate, (req, res) => {
  const parsed = validate(productInput, req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const item = parsed.data;
  const result = db.prepare('INSERT INTO products (name, category, description, price, image, sizes, colours, colour_images, stock_quantity, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)')
    .run(item.name, item.category, item.description, item.price, item.image, JSON.stringify(item.sizes), JSON.stringify(item.colours), JSON.stringify(item.colourImages), item.stockQuantity);
  res.status(201).json(productListRow(db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid)));
});
app.put('/api/admin/products/:id', authenticate, (req, res) => {
  const parsed = validate(productInput, req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const item = parsed.data;
  const result = db.prepare('UPDATE products SET name=?, category=?, description=?, price=?, image=?, sizes=?, colours=?, colour_images=?, stock_quantity=?, is_sample=0 WHERE id=?')
    .run(item.name, item.category, item.description, item.price, item.image, JSON.stringify(item.sizes), JSON.stringify(item.colours), JSON.stringify(item.colourImages), item.stockQuantity, Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: 'Product not found.' });
  res.json(productListRow(db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id))));
});
app.delete('/api/admin/products/:id', authenticate, (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: 'Product not found.' });
  res.status(204).end();
});
app.post('/api/admin/upload', authenticate, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Upload a JPEG, PNG, WebP, or AVIF image under 5 MB.' });
  res.status(201).json({ image: `/uploads/${req.file.filename}` });
});
app.get('/api/admin/orders', authenticate, (_req, res) => {
  res.json(db.prepare('SELECT * FROM orders ORDER BY id DESC').all().map((order) => ({ ...order, items: JSON.parse(order.items) })));
});
app.get('/api/admin/summary', authenticate, (_req, res) => {
  const summary = db.prepare(`SELECT
    COUNT(*) AS orderCount,
    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingOrderCount,
    SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) AS paidOrderCount,
    COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total ELSE 0 END), 0) AS verifiedRevenueKes
    FROM orders`).get();
  res.json(Object.fromEntries(Object.entries(summary).map(([key, value]) => [key, Number(value || 0)])));
});
app.patch('/api/admin/orders/:id', authenticate, (req, res) => {
  const status = z.enum(['pending', 'confirmed', 'shipped', 'completed', 'cancelled']).safeParse(req.body?.status);
  if (!status.success) return res.status(400).json({ error: 'Choose a valid order status.' });
  const order = db.prepare('SELECT status, items FROM orders WHERE id=?').get(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.status === status.data) return res.json({ message: 'Order status is unchanged.' });
  if (status.data === 'cancelled' && ['shipped', 'completed'].includes(order.status)) {
    return res.status(409).json({ error: 'An order cannot be cancelled after it has shipped or completed.' });
  }
  const items = JSON.parse(order.items);
  db.transaction(() => {
    if (status.data === 'cancelled') {
      for (const item of items) {
        if (!item.stockTracked) continue;
        db.prepare('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ? AND stock_quantity IS NOT NULL')
          .run(item.quantity, item.id);
      }
    } else if (order.status === 'cancelled') {
      for (const item of items) {
        if (!item.stockTracked) continue;
        const product = db.prepare('SELECT stock_quantity FROM products WHERE id = ?').get(item.id);
        if (!product || product.stock_quantity === null) continue;
        if (product.stock_quantity < item.quantity) {
          const reservationError = new Error('There is not enough stock to reopen this cancelled order.');
          reservationError.statusCode = 409;
          throw reservationError;
        }
        db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ? AND stock_quantity >= ?')
          .run(item.quantity, item.id, item.quantity);
      }
    }
    db.prepare('UPDATE orders SET status=? WHERE id=?').run(status.data, Number(req.params.id));
  });
  res.json({ message: 'Order status updated.' });
});
app.get('/api/admin/reviews', authenticate, (_req, res) => {
  res.json(db.prepare('SELECT * FROM reviews ORDER BY id DESC').all());
});
app.patch('/api/admin/reviews/:id', authenticate, (req, res) => {
  const approved = z.boolean().safeParse(req.body?.approved);
  if (!approved.success) return res.status(400).json({ error: 'Review approval must be true or false.' });
  const result = db.prepare('UPDATE reviews SET approved=? WHERE id=?').run(approved.data ? 1 : 0, Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: 'Review not found.' });
  res.json({ message: 'Review updated.' });
});
app.get('/api/admin/inquiries', authenticate, (_req, res) => {
  res.json(db.prepare('SELECT id, name, email, phone, subject, message, created_at FROM inquiries ORDER BY id DESC').all());
});
app.get('/api/admin/business-settings', authenticate, (_req, res) => res.json(businessSettings()));
app.put('/api/admin/business-settings', authenticate, (req, res) => {
  const parsed = validate(z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(9).max(30),
    whatsapp: z.string().trim().regex(/^\d{10,15}$/),
    email: z.string().trim().email().max(200),
    instagram: z.string().trim().url().max(300).refine((value) => value.startsWith('https://'), 'Instagram profile must use HTTPS.'),
    address: z.string().trim().min(2).max(200),
    mapQuery: z.string().trim().min(2).max(300),
    hours: z.string().trim().min(2).max(200),
    deliveryFeeKes: z.string().trim().max(20),
  }), req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  if (parsed.data.deliveryFeeKes && (!/^\d+(?:\.\d{1,2})?$/.test(parsed.data.deliveryFeeKes) || Number(parsed.data.deliveryFeeKes) > 100000)) {
    return res.status(400).json({ error: 'Delivery charge must be a non-negative KES amount.' });
  }
  const upsert = db.prepare('INSERT INTO business_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  for (const [key, value] of Object.entries(parsed.data)) upsert.run(key, value);
  res.json(businessSettings());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON.' });
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  if (err.statusCode === 409) return res.status(409).json({ error: err.message });
  res.status(500).json({ error: 'The request could not be completed. Please try again.' });
});
app.listen(port, () => console.log(`Bahati API listening on http://localhost:${port}`));
