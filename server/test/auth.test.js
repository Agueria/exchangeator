const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const request = require('supertest');
const { openDb } = require('../src/db/db');
const { createApp } = require('../src/app');

let db;
let app;

beforeEach(() => {
  db = openDb(':memory:');
  app = createApp({ db, log: false });
});

const DEMO = { email: 'test@exchangeator.local', password: 'test1234' };
const login = (body) => request(app).post('/auth/login').send(body);
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

test('login with the seeded demo user returns a 24 h session token stored in the database', async () => {
  const res = await login(DEMO).expect(200);
  assert.match(res.body.token, /^[0-9a-f]{64}$/);
  const hours = (Date.parse(res.body.expiresAt) - Date.now()) / 3600000;
  assert.ok(hours > 23.9 && hours <= 24, `expiresAt should be ~24 h ahead, got ${hours}`);
  const row = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(res.body.token);
  assert.equal(row.user_id, 1);
});

test('passwords are stored as bcrypt hashes, never in plain text', () => {
  const { password_hash: hash } = db.prepare('SELECT password_hash FROM users WHERE id = 1').get();
  assert.match(hash, /^\$2[aby]\$10\$/);
  assert.ok(!hash.includes(DEMO.password));
});

test('login with a wrong password or unknown email gives 401 INVALID_CREDENTIALS', async () => {
  for (const body of [{ ...DEMO, password: 'wrong-password' }, { email: 'nobody@example.com', password: 'test1234' }]) {
    const res = await login(body).expect(401);
    assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
  }
  await login({ email: DEMO.email }).expect(400);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM sessions').get();
  assert.equal(n, 0, 'no session may be created for a failed login');
});

test('protected endpoints answer 401 without a token, with a bad token and with an expired token', async () => {
  const paths = [
    ['get', '/wallet'],
    ['post', '/wallet/fund'],
    ['get', '/transactions'],
  ];
  for (const [method, path] of paths) {
    const res = await request(app)[method](path).expect(401);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
    await request(app)[method](path).set(bearer('0'.repeat(64))).expect(401);
    await request(app)[method](path).set({ Authorization: 'Basic abc' }).expect(401);
  }

  const { body } = await login(DEMO).expect(200);
  db.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00Z' WHERE token = ?").run(body.token);
  await request(app).get('/wallet').set(bearer(body.token)).expect(401);
});

test('unauthenticated fund request writes nothing to the database', async () => {
  await request(app).post('/wallet/fund').send({ requestId: crypto.randomUUID(), amount: '100.00' }).expect(401);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM transactions').get();
  assert.equal(n, 0);
});

test('authenticated read then database-backed write with the same token', async () => {
  const { body } = await login(DEMO).expect(200);
  const before = await request(app).get('/wallet').set(bearer(body.token)).expect(200);
  assert.equal(before.body.balances[0].amount, '0.00');

  const requestId = crypto.randomUUID();
  await request(app).post('/wallet/fund').set(bearer(body.token)).send({ requestId, amount: '250.00' }).expect(201);

  const row = db
    .prepare('SELECT t.user_id, t.amount_minor, w.balance_minor FROM transactions t JOIN wallets w ON w.user_id = t.user_id AND w.currency = ? WHERE t.request_id = ?')
    .get('PLN', requestId);
  assert.deepEqual({ ...row }, { user_id: 1, amount_minor: 25000, balance_minor: 25000 });

  const after = await request(app).get('/wallet').set(bearer(body.token)).expect(200);
  assert.equal(after.body.balances[0].amount, '250.00');
});

test('register creates a separate user who cannot see the demo user\'s data', async () => {
  const reg = await request(app).post('/auth/register').send({ email: 'Anna@Example.com', password: 'secret123' }).expect(201);
  assert.equal(typeof reg.body.userId, 'number');
  await request(app).post('/auth/register').send({ email: 'anna@example.com', password: 'secret123' }).expect(409);
  await request(app).post('/auth/register').send({ email: 'not-an-email', password: 'secret123' }).expect(400);
  await request(app).post('/auth/register').send({ email: 'bob@example.com', password: 'short' }).expect(400);

  const demo = (await login(DEMO).expect(200)).body.token;
  const anna = (await login({ email: 'anna@example.com', password: 'secret123' }).expect(200)).body.token;
  const requestId = crypto.randomUUID();
  await request(app).post('/wallet/fund').set(bearer(demo)).send({ requestId, amount: '10.00' }).expect(201);

  const annaWallet = await request(app).get('/wallet').set(bearer(anna)).expect(200);
  assert.equal(annaWallet.body.balances[0].amount, '0.00');
  await request(app).get(`/transactions/${requestId}`).set(bearer(anna)).expect(404);
});

test('logout deletes the session token', async () => {
  const { body } = await login(DEMO).expect(200);
  await request(app).post('/auth/logout').set(bearer(body.token)).expect(204);
  await request(app).get('/wallet').set(bearer(body.token)).expect(401);
});

test('a Lab 05 database with the placeholder hash gets the demo password on start', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'exch-')), 'old.db');
  const old = openDb(file);
  old.prepare("UPDATE users SET password_hash = 'not-set-until-lab-07' WHERE id = 1").run();
  old.close();
  const upgraded = openDb(file);
  const { password_hash: hash } = upgraded.prepare('SELECT password_hash FROM users WHERE id = 1').get();
  upgraded.close();
  assert.match(hash, /^\$2[aby]\$/);
});

test('each user is connected only to their own wallet and transactions (same requestId too)', async () => {
  await request(app).post('/auth/register').send({ email: 'bob@example.com', password: 'secret123' }).expect(201);
  const demo = (await login(DEMO).expect(200)).body.token;
  const bob = (await login({ email: 'bob@example.com', password: 'secret123' }).expect(200)).body.token;

  // The same requestId used by two users is two separate operations (UNIQUE (user_id, request_id)).
  const requestId = crypto.randomUUID();
  await request(app).post('/wallet/fund').set(bearer(demo)).send({ requestId, amount: '100.00' }).expect(201);
  const bobFund = await request(app).post('/wallet/fund').set(bearer(bob)).send({ requestId, amount: '7.00' }).expect(201);
  assert.equal(bobFund.body.replayed, false);

  const demoList = await request(app).get('/transactions').set(bearer(demo)).expect(200);
  const bobList = await request(app).get('/transactions').set(bearer(bob)).expect(200);
  assert.deepEqual(demoList.body.transactions.map((t) => t.amount), ['100.00']);
  assert.deepEqual(bobList.body.transactions.map((t) => t.amount), ['7.00']);

  const bobOne = await request(app).get(`/transactions/${requestId}`).set(bearer(bob)).expect(200);
  assert.equal(bobOne.body.transaction.amount, '7.00');

  const demoWallet = await request(app).get('/wallet').set(bearer(demo)).expect(200);
  const bobWallet = await request(app).get('/wallet').set(bearer(bob)).expect(200);
  assert.equal(demoWallet.body.balances[0].amount, '100.00');
  assert.equal(bobWallet.body.balances[0].amount, '7.00');

  // The user id comes only from the token: a userId in the body is ignored.
  await request(app).post('/wallet/fund').set(bearer(bob)).send({ requestId: crypto.randomUUID(), amount: '1.00', userId: 1 }).expect(201);
  const demoAfter = await request(app).get('/wallet').set(bearer(demo)).expect(200);
  assert.equal(demoAfter.body.balances[0].amount, '100.00');
});

test('history and rates are also rejected at the service without a token, whatever the app shows', async () => {
  for (const path of ['/rates', '/rates/USD/history', '/transactions/' + crypto.randomUUID()]) {
    const res = await request(app).get(path).expect(401);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  }
  await request(app).post('/auth/logout').expect(401);
});
