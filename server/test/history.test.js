const { test, beforeEach, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { openDb } = require('../src/db/db');
const { createApp } = require('../src/app');
const { createNbpSource, createFixtureSource } = require('../src/rates');
const { rangeFrom, todayInPoland } = require('../src/routes/rates');

// No real network in tests.
const realFetch = globalThis.fetch;
before(() => {
  globalThis.fetch = () => {
    throw new Error('network access in tests is not allowed');
  };
});
after(() => {
  globalThis.fetch = realFetch;
});

let db;
let token;
const failing = {
  name: 'nbp',
  fetchTableC: async () => { throw new Error('ECONNREFUSED'); },
  fetchSeriesC: async () => { throw new Error('ECONNREFUSED'); },
};

async function appWith(rates) {
  const app = createApp({ db, log: false, rates });
  const res = await request(app).post('/auth/login').send({ email: 'test@exchangeator.local', password: 'test1234' });
  token = res.body.token;
  return app;
}
const get = (app, path) => request(app).get(path).set({ Authorization: `Bearer ${token}` });

beforeEach(() => {
  db = openDb(':memory:');
});

test('GET /rates/{code}/history needs a session token', async () => {
  const app = await appWith(createFixtureSource());
  await request(app).get('/rates/USD/history?from=2026-11-20&to=2026-11-27').expect(401);
});

test('history via the test substitute: NBP table C series for the date range, stored in rate_history', async () => {
  const app = await appWith(createFixtureSource());
  const res = await get(app, '/rates/usd/history?from=2026-11-20&to=2026-11-27').expect(200);
  assert.equal(res.body.code, 'USD');
  assert.equal(res.body.from, '2026-11-20');
  assert.equal(res.body.to, '2026-11-27');
  assert.equal(res.body.stale, false);
  assert.equal(res.body.source, 'fixture');
  // 2026-11-21/22 is a weekend: NBP publishes on business days only.
  assert.deepEqual(res.body.points.map((p) => p.date), ['2026-11-20', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']);
  assert.deepEqual(res.body.points[0], { date: '2026-11-20', table: '226/C/NBP/2026', bid: '3.9838', ask: '4.0642' });
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM rate_history WHERE code = 'USD'").get();
  assert.equal(n, 6);
});

test('a range without any NBP table gives an empty list, not an error', async () => {
  const app = await appWith(createFixtureSource());
  const res = await get(app, '/rates/EUR/history?from=2026-11-21&to=2026-11-22').expect(200);
  assert.deepEqual(res.body.points, []);
});

test('history input is validated at the service', async () => {
  const app = await appWith(createFixtureSource());
  const bad = [
    '/rates/CHF/history',
    '/rates/USD/history?days=0',
    '/rates/USD/history?days=91',
    '/rates/USD/history?days=abc',
    '/rates/USD/history?from=2026-11-31&to=2026-12-01',
    '/rates/USD/history?from=2026-11-27&to=2026-11-20',
    '/rates/USD/history?from=2026-01-01&to=2026-11-27',
    '/rates/USD/history?from=2026-11-01&to=2999-01-01',
  ];
  for (const path of bad) {
    const res = await get(app, path).expect(400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR', path);
  }
});

test('?days=N means the last N Polish calendar days up to today', () => {
  const today = todayInPoland();
  assert.deepEqual(rangeFrom({}).to, today);
  const r = rangeFrom({ days: '30' });
  assert.equal((Date.parse(r.to) - Date.parse(r.from)) / 86400000, 29);
  assert.deepEqual(rangeFrom({ days: '1' }), { from: today, to: today });
});

test('NBP unreachable: stored history points are served with stale: true', async () => {
  await get(await appWith(createFixtureSource()), '/rates/GBP/history?from=2026-11-20&to=2026-11-27').expect(200);
  const res = await get(await appWith(failing), '/rates/GBP/history?from=2026-11-20&to=2026-11-27').expect(200);
  assert.equal(res.body.stale, true);
  assert.equal(res.body.source, 'cache');
  assert.equal(res.body.points.length, 6);
});

test('NBP unreachable and nothing stored for the range: 503 RATE_UNAVAILABLE', async () => {
  const res = await get(await appWith(failing), '/rates/USD/history?from=2026-11-20&to=2026-11-27').expect(503);
  assert.equal(res.body.error.code, 'RATE_UNAVAILABLE');
});

test('an invalid NBP series is refused and not stored', async () => {
  const bad = { name: 'nbp', fetchSeriesC: async () => ({ code: 'USD', rates: [{ no: 'x', effectiveDate: '2026-11-27', bid: -1, ask: 4 }] }) };
  await get(await appWith(bad), '/rates/USD/history?from=2026-11-20&to=2026-11-27').expect(503);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM rate_history').get().n, 0);
});

test('live NBP adapter: series URL, 404 "Brak danych" = empty series, other errors fail (fake fetch)', async () => {
  const urls = [];
  const ok = createNbpSource({
    fetchImpl: async (url) => {
      urls.push(url);
      return { ok: true, status: 200, json: async () => ({ table: 'C', code: 'USD', rates: [] }) };
    },
  });
  await ok.fetchSeriesC('USD', '2026-11-01', '2026-11-27');
  assert.equal(urls[0], 'https://api.nbp.pl/api/exchangerates/rates/C/USD/2026-11-01/2026-11-27/?format=json');

  const empty = createNbpSource({ fetchImpl: async () => ({ ok: false, status: 404, json: async () => null }) });
  assert.deepEqual(await empty.fetchSeriesC('EUR', '2026-11-21', '2026-11-22'), { table: 'C', code: 'EUR', rates: [] });

  const down = createNbpSource({ fetchImpl: async () => ({ ok: false, status: 500, json: async () => null }) });
  await assert.rejects(down.fetchSeriesC('EUR', '2026-11-01', '2026-11-27'), /NBP answered 500/);
});
