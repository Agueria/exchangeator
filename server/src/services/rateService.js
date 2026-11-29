const { ApiError } = require('../middleware/errors');
const { fromE4 } = require('../money');
const { parseTableC } = require('../rates/tableC');
const { now } = require('./walletService');

// The cached table is reused for 30 minutes before NBP is asked again
// (NBP publishes table C once per business day).
const MAX_AGE_MS = 30 * 60 * 1000;

function readCache(db) {
  return db.prepare('SELECT * FROM rate_cache ORDER BY code').all();
}

function saveCache(db, table, fetchedAt) {
  const upsert = db.prepare(
    `INSERT INTO rate_cache (code, table_no, effective_date, bid_e4, ask_e4, fetched_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (code) DO UPDATE SET table_no = excluded.table_no, effective_date = excluded.effective_date,
       bid_e4 = excluded.bid_e4, ask_e4 = excluded.ask_e4, fetched_at = excluded.fetched_at`
  );
  db.transaction(() => {
    for (const r of table.rates) upsert.run(r.code, table.tableNo, table.effectiveDate, r.bidE4, r.askE4, fetchedAt);
  })();
}

function toJson(rows, { stale, source }) {
  const order = ['USD', 'EUR', 'GBP'];
  const sorted = [...rows].sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
  return {
    table: sorted[0].table_no,
    effectiveDate: sorted[0].effective_date,
    fetchedAt: sorted.reduce((min, r) => (r.fetched_at < min ? r.fetched_at : min), sorted[0].fetched_at),
    stale,
    source,
    rates: sorted.map((r) => ({ code: r.code, bid: fromE4(r.bid_e4), ask: fromE4(r.ask_e4) })),
  };
}

/**
 * Current USD/EUR/GBP bid/ask (F5).
 * 1. Cache younger than 30 min -> answer from the database.
 * 2. Otherwise ask the rate source (NBP or the test substitute), store the table, answer.
 * 3. Source fails -> last cached table with "stale": true; no cache at all -> 503 RATE_UNAVAILABLE.
 */
async function getRates(db, source, { maxAgeMs = MAX_AGE_MS } = {}) {
  const cached = readCache(db);
  const fresh = cached.length === 3 && cached.every((r) => Date.now() - Date.parse(r.fetched_at) < maxAgeMs);
  if (fresh) return toJson(cached, { stale: false, source: 'cache' });

  try {
    const table = parseTableC(await source.fetchTableC());
    saveCache(db, table, now());
    return toJson(readCache(db), { stale: false, source: source.name });
  } catch (err) {
    console.warn(`rates: ${source.name} failed (${err.message})${cached.length === 3 ? ', serving cached table' : ''}`);
    if (cached.length === 3) return toJson(cached, { stale: true, source: 'cache' });
    throw new ApiError(503, 'RATE_UNAVAILABLE', 'Exchange rates are not available right now');
  }
}

module.exports = { getRates, MAX_AGE_MS };
