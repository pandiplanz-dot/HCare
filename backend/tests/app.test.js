// API tests that do not need a database: routing, auth, roles, validation.
// Run: npm test   (uses Node's built-in test runner - no extra packages)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:1/none';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { pool } = require('../src/db/pool');

let server;
let baseUrl;
const tokenFor = (id, role) => jwt.sign({ role }, 'test-secret', { subject: String(id), expiresIn: '5m' });

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await pool.end();
});

const api = (path, options = {}) =>
  fetch(baseUrl + path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });

test('GET /api/health returns ok', async () => {
  const res = await api('/api/health');
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'ok');
});

test('unknown route returns 404 JSON', async () => {
  const res = await api('/api/nope');
  assert.equal(res.status, 404);
  assert.match((await res.json()).error.message, /Route not found/);
});

test('protected route without token returns 401', async () => {
  const res = await api('/api/appointments');
  assert.equal(res.status, 401);
});

test('invalid token returns 401', async () => {
  const res = await api('/api/appointments', { headers: { Authorization: 'Bearer not-a-real-token' } });
  assert.equal(res.status, 401);
});

test('patient cannot create medical records (403)', async () => {
  const res = await api('/api/records', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenFor(1, 'patient')}` },
    body: JSON.stringify({}),
  });
  assert.equal(res.status, 403);
});

test('non-admin cannot reach admin routes (403)', async () => {
  const res = await api('/api/admin/stats', { headers: { Authorization: `Bearer ${tokenFor(2, 'doctor')}` } });
  assert.equal(res.status, 403);
});

test('register validates input (400 with field details)', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: 'bad', password: 'short', fullName: 'A' }),
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  const fields = body.error.details.map((d) => d.field);
  assert.ok(fields.includes('email'));
  assert.ok(fields.includes('password'));
});

test('malformed JSON returns 400', async () => {
  const res = await api('/api/auth/login', { method: 'POST', body: '{bad json' });
  assert.equal(res.status, 400);
});

test('stripe webhook without configuration returns 503', async () => {
  const res = await api('/api/payments/webhook', { method: 'POST', body: '{}' });
  assert.equal(res.status, 503);
});
