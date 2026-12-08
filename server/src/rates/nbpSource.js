// Live adapter: the only place in the service that talks to the NBP API.
// GET https://api.nbp.pl/api/exchangerates/tables/C/?format=json            current table
// GET https://api.nbp.pl/api/exchangerates/rates/C/{code}/{from}/{to}/?format=json   history
// Public, no key. NBP answers 404 "Brak danych" when no table was published in the range.

const DEFAULT_URL = 'https://api.nbp.pl/api';
const TIMEOUT_MS = 5000;

function createNbpSource({ baseUrl = DEFAULT_URL, timeoutMs = TIMEOUT_MS, fetchImpl = fetch } = {}) {
  const base = baseUrl.replace(/\/+$/, '');
  const get = (url) =>
    fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
  return {
    name: 'nbp',
    async fetchTableC() {
      const res = await get(`${base}/exchangerates/tables/C/?format=json`);
      if (!res.ok) throw new Error(`NBP answered ${res.status}`);
      return res.json();
    },
    async fetchSeriesC(code, from, to) {
      const res = await get(`${base}/exchangerates/rates/C/${code}/${from}/${to}/?format=json`);
      // 404 = no table published in this range (weekend, holiday): an empty series, not a failure.
      if (res.status === 404) return { table: 'C', code, rates: [] };
      if (!res.ok) throw new Error(`NBP answered ${res.status}`);
      return res.json();
    },
  };
}

module.exports = { createNbpSource, DEFAULT_URL };
