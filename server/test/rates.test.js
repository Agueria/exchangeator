const { test, beforeEach, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { openDb } = require('../src/db/db');
const { createApp } = require('../src/app');
const { createRateSource, createNbpSource, createFixtureSource } = require('../src/rates');

// The tests must never reach the real NBP API: any real network call fails loudly.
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

/** Wraps a rate source and counts how often the service asked it. */
function counting(source) {
  const s = { name: source.name, calls: 0 };
  s.fetchTableC = async () => {
    s.calls += 1;
    return source.fetchTableC();
  };
  return s;
}
const failing = { name: 'nbp', fetchTableC: async () => { throw new Error('ECONNREFUSED'); } };

async function appWith(rates) {
  const app = createApp({ db, log: false, rates });
  const res = await request(app).post('/auth/login').send({ email: 'test@exchangeator.local', password: 'test1234' });
  token = res.body.token;
  return app;
}
const getRates = (app) => request(app).get('/rates').set({ Authorization: `Bearer ${token}` });

beforeEach(() => {
  db = openDb(':memory:');
});

test('GET /rates needs a session token', async () => {
  const app = await appWith(createFixtureSource());
  await request(app).get('/rates').expect(401);
});

test('GET /rates via the test substitute returns USD, EUR, GBP bid/ask and stores them in rate_cache', async () => {
  const app = await appWith(createFixtureSource());
  const res = await getRates(app).expect(200);
  assert.equal(res.body.table, '231/C/NBP/2026');
  assert.equal(res.body.effectiveDate, '2026-11-27');
  assert.equal(res.body.stale, false);
  assert.equal(res.body.source, 'fixture');
  assert.deepEqual(res.body.rates, [
    { code: 'USD', bid: '4.0381', ask: '4.1197' },
    { code: 'EUR', bid: '4.4338', ask: '4.5234' },
    { code: 'GBP', bid: '5.2941', ask: '5.4011' },
  ]);
  const rows = db.prepare('SELECT code, bid_e4, ask_e4 FROM rate_cache ORDER BY code').all();
  assert.deepEqual(rows.map((r) => ({ ...r })), [
    { code: 'EUR', bid_e4: 44338, ask_e4: 45234 },
    { code: 'GBP', bid_e4: 52941, ask_e4: 54011 },
    { code: 'USD', bid_e4: 40381, ask_e4: 41197 },
  ]);
});

test('a second request within 30 minutes is answered from the database cache', async () => {
  const source = counting(createFixtureSource());
  const app = await appWith(source);
  await getRates(app).expect(200);
  const second = await getRates(app).expect(200);
  assert.equal(source.calls, 1);
  assert.equal(second.body.source, 'cache');

  db.prepare("UPDATE rate_cache SET fetched_at = '2026-01-01T00:00:00Z'").run();
  const third = await getRates(app).expect(200);
  assert.equal(source.calls, 2, 'an old cache must be refreshed');
  assert.equal(third.body.source, 'fixture');
});

test('NBP unreachable: the last cached table is served with stale: true', async () => {
  await getRates(await appWith(createFixtureSource())).expect(200);
  db.prepare("UPDATE rate_cache SET fetched_at = '2026-01-01T00:00:00Z'").run();
  const res = await getRates(await appWith(failing)).expect(200);
  assert.equal(res.body.stale, true);
  assert.equal(res.body.fetchedAt, '2026-01-01T00:00:00Z');
  assert.equal(res.body.rates.length, 3);
});

test('NBP unreachable and nothing cached: 503 RATE_UNAVAILABLE', async () => {
  const res = await getRates(await appWith(failing)).expect(503);
  assert.equal(res.body.error.code, 'RATE_UNAVAILABLE');
});

test('an answer that is not a valid table C is refused and not cached', async () => {
  const bad = { name: 'nbp', fetchTableC: async () => [{ table: 'A', no: 'x', effectiveDate: '2026-11-27', rates: [] }] };
  await getRates(await appWith(bad)).expect(503);
  const missingGbp = {
    name: 'nbp',
    fetchTableC: async () => [{ table: 'C', no: '1/C/NBP/2026', effectiveDate: '2026-11-27', rates: [{ code: 'USD', bid: 4, ask: 4.1 }] }],
  };
  await getRates(await appWith(missingGbp)).expect(503);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM rate_cache').get().n, 0);
});

test('live NBP adapter asks the table C URL and reports HTTP errors (fake fetch, no network)', async () => {
  const urls = [];
  const fixture = await createFixtureSource().fetchTableC();
  const ok = createNbpSource({
    fetchImpl: async (url) => {
      urls.push(url);
      return { ok: true, status: 200, json: async () => fixture };
    },
  });
  assert.equal(ok.name, 'nbp');
  assert.deepEqual(await ok.fetchTableC(), fixture);
  assert.equal(urls[0], 'https://api.nbp.pl/api/exchangerates/tables/C/?format=json');

  const down = createNbpSource({ fetchImpl: async () => ({ ok: false, status: 404, json: async () => null }) });
  await assert.rejects(down.fetchTableC(), /NBP answered 404/);
});

test('RATES_SOURCE selects the adapter', () => {
  assert.equal(createRateSource({}).name, 'nbp');
  assert.equal(createRateSource({ RATES_SOURCE: 'nbp' }).name, 'nbp');
  assert.equal(createRateSource({ RATES_SOURCE: 'fixture' }).name, 'fixture');
  assert.throws(() => createRateSource({ RATES_SOURCE: 'random' }), /RATES_SOURCE/);
});
