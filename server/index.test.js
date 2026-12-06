import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { after, before, test } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let temporaryDirectory;
let serverProcess;
let baseUrl;

async function request(endpoint, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return {
    status: response.status,
    data: response.status === 204 ? null : await response.json(),
  };
}

before(async () => {
  temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'bahati-api-test-'));
  const portProbe = createServer();
  await new Promise((resolve, reject) => {
    portProbe.once('error', reject);
    portProbe.listen(0, '127.0.0.1', resolve);
  });
  const { port } = portProbe.address();
  await new Promise((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()));
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    stdio: 'ignore',
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_PATH: path.join(temporaryDirectory, 'audit.sqlite'),
      JWT_SECRET: 'test-only-secret-that-is-never-used-outside-tests-123456',
      ADMIN_EMAIL: 'owner-test@example.test',
      ADMIN_PASSWORD: 'Test-only-owner-password-123!',
      NODE_ENV: 'test',
    },
  });
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (serverProcess.exitCode !== null) throw new Error(`Test API exited with code ${serverProcess.exitCode}.`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Test API did not become ready.');
});

after(async () => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill();
    await new Promise((resolve) => serverProcess.once('exit', resolve));
  }
  if (temporaryDirectory) await fs.rm(temporaryDirectory, { recursive: true, force: true });
});

test('authenticated inventory, checkout reservation, customer history, and payment fail-closed behavior', async () => {
  let catalogueResponse = await request('/api/products');
  assert.equal(catalogueResponse.status, 200);
  assert.equal(catalogueResponse.data.length, 207, 'fresh databases seed a balanced demonstration catalogue');
  assert.equal(new Set(catalogueResponse.data.map((product) => product.name)).size, 207, 'sample product names must be unique');
  const sampleCounts = new Map();
  const catalogueColours = new Set();
  for (const product of catalogueResponse.data) {
    assert.equal(product.isSample, true, 'seeded catalogue entries must be labelled as samples');
    assert.equal(product.stockQuantity, null, 'sample products must not claim verified stock');
    sampleCounts.set(product.category, (sampleCounts.get(product.category) || 0) + 1);
    product.colours.forEach((colour) => catalogueColours.add(colour));
  }
  assert.equal(sampleCounts.size, 9);
  assert.ok([...sampleCounts.values()].every((count) => count === 23), 'each category must have the same number of demonstration products');
  for (const colour of ['Black', 'White', 'Blue', 'Navy Blue', 'Light Blue', 'Green', 'Dark Green', 'Red', 'Pink', 'Yellow', 'Orange', 'Purple', 'Brown', 'Grey', 'Beige', 'Cream', 'Maroon']) {
    assert.ok(catalogueColours.has(colour), `sample catalogue should include ${colour}`);
  }
  catalogueResponse = await request(`/api/products?category=${encodeURIComponent("Men's Wear")}`);
  assert.equal(catalogueResponse.data.length, 23);
  assert.ok(catalogueResponse.data.every((product) => product.category === "Men's Wear"));

  let response = await request('/api/admin/summary');
  assert.equal(response.status, 401, 'admin summary must require authorization');

  response = await request('/api/admin/login', {
    method: 'POST',
    body: { email: 'owner-test@example.test', password: 'Test-only-owner-password-123!' },
  });
  assert.equal(response.status, 200);
  const adminToken = response.data.token;

  response = await request('/api/admin/business-settings', { token: adminToken });
  response.data.deliveryFeeKes = '350';
  response = await request('/api/admin/business-settings', { method: 'PUT', token: adminToken, body: response.data });
  assert.equal(response.status, 200);

  response = await request('/api/customer/register', {
    method: 'POST',
    body: { name: 'Test Customer', email: 'invalid-phone@example.test', phone: '123456789', password: 'Test-customer-password-123!' },
  });
  assert.equal(response.status, 400, 'registration must reject invalid Kenyan phone numbers');

  response = await request('/api/customer/register', {
    method: 'POST',
    body: { name: 'Test Customer', email: 'test-customer@example.test', phone: '0110513073', password: 'Test-customer-password-123!' },
  });
  assert.equal(response.status, 201);
  response = await request('/api/customer/login', {
    method: 'POST',
    body: { email: 'test-customer@example.test', password: 'Test-customer-password-123!' },
  });
  assert.equal(response.status, 200, 'customer can sign in with a hashed password');
  const customerToken = response.data.token;

  const product = {
    name: 'Tracked Test Product',
    category: "Men's Wear",
    description: 'Temporary product for inventory integration tests.',
    price: 1000,
    image: '',
    sizes: ['M'],
    colours: ['Black'],
    colourImages: { Black: '/uploads/black-shirt.jpg' },
    stockQuantity: 3,
  };
  response = await request('/api/admin/products', { method: 'POST', token: adminToken, body: product });
  assert.equal(response.status, 201);
  const productId = response.data.id;
  assert.equal(response.data.stockQuantity, 3, 'product create must persist stock');
  assert.deepEqual(response.data.colourImages, { Black: '/uploads/black-shirt.jpg' }, 'product create must persist the matching colour image');

  response = await request('/api/admin/products', {
    method: 'POST',
    token: adminToken,
    body: { ...product, name: 'Invalid Colour Image Product', colourImages: { White: '/uploads/white-shirt.jpg' } },
  });
  assert.equal(response.status, 400, 'colour image keys must match available product colours');

  product.stockQuantity = 4;
  response = await request(`/api/admin/products/${productId}`, { method: 'PUT', token: adminToken, body: product });
  assert.equal(response.status, 200);
  assert.equal(response.data.stockQuantity, 4, 'product edit must persist stock');
  assert.deepEqual(response.data.colourImages, { Black: '/uploads/black-shirt.jpg' }, 'product edit must retain colour image mappings');

  const checkout = {
    customerName: 'Test Customer',
    customerPhone: '0110513073',
    customerEmail: 'test-customer@example.test',
    county: 'Trans Nzoia',
    town: 'Kitale',
    deliveryAddress: 'Test address, Kitale',
    items: [{ productId, quantity: 3, size: 'M', colour: 'Black' }],
  };
  response = await request('/api/orders', { method: 'POST', token: customerToken, body: checkout });
  assert.equal(response.status, 201);
  assert.equal(response.data.total, 3350, 'server must calculate catalogue and configured delivery prices');
  const orderId = response.data.id;

  response = await request(`/api/products/${productId}`);
  assert.equal(response.data.stockQuantity, 1, 'order must reserve tracked stock');
  response = await request('/api/orders', {
    method: 'POST',
    body: { ...checkout, items: [{ productId, quantity: 2, size: 'M', colour: 'Black' }] },
  });
  assert.equal(response.status, 409, 'checkout must reject quantities above available stock');

  response = await request(`/api/admin/orders/${orderId}`, { method: 'PATCH', token: adminToken, body: { status: 'cancelled' } });
  assert.equal(response.status, 200);
  response = await request(`/api/products/${productId}`);
  assert.equal(response.data.stockQuantity, 4, 'eligible cancellation must restore stock');
  response = await request(`/api/admin/orders/${orderId}`, { method: 'PATCH', token: adminToken, body: { status: 'pending' } });
  assert.equal(response.status, 200, 'reopening a cancelled order must re-reserve available stock');
  response = await request(`/api/admin/orders/${orderId}`, { method: 'PATCH', token: adminToken, body: { status: 'shipped' } });
  assert.equal(response.status, 200);
  response = await request(`/api/admin/orders/${orderId}`, { method: 'PATCH', token: adminToken, body: { status: 'cancelled' } });
  assert.equal(response.status, 409, 'shipped orders must not be cancelled');

  response = await request(`/api/customer/orders`, { token: customerToken });
  assert.equal(response.status, 200);
  assert.equal(response.data.length, 1, 'customer must see signed-in order history');

  response = await request('/api/admin/summary', { token: adminToken });
  assert.equal(response.status, 200);
  assert.equal(response.data.orderCount, 1);
  assert.equal(response.data.verifiedRevenueKes, 0, 'unpaid orders must not count as paid sales');

  response = await request('/api/payment-intents', { method: 'POST', body: { amount: 3350 } });
  assert.equal(response.status, 503, 'unconfigured payments must fail closed');
});
