// Turns an NBP table C answer into the service's own format and checks it.
// NBP JSON: [ { "table": "C", "no": "231/C/NBP/2026", "effectiveDate": "2026-11-27",
//              "rates": [ { "code": "USD", "bid": 4.0381, "ask": 4.1197 }, ... ] } ]
// Rates are stored as INTEGER x 10 000 (4.0381 -> 40381), like everywhere else.

const CODES = ['USD', 'EUR', 'GBP'];

function toE4(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 10000);
}

/** Returns { tableNo, effectiveDate, rates: [{ code, bidE4, askE4 }] } or throws. */
function parseTableC(json) {
  const table = Array.isArray(json) ? json[0] : json;
  if (!table || table.table !== 'C' || typeof table.no !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(table.effectiveDate || '')) {
    throw new Error('NBP answer is not a table C');
  }
  const rates = CODES.map((code) => {
    const r = (table.rates || []).find((x) => x.code === code);
    const bidE4 = r && toE4(r.bid);
    const askE4 = r && toE4(r.ask);
    if (!bidE4 || !askE4) throw new Error(`NBP table C has no valid bid/ask for ${code}`);
    return { code, bidE4, askE4 };
  });
  return { tableNo: table.no, effectiveDate: table.effectiveDate, rates };
}

module.exports = { parseTableC, CODES };
