// Live adapter: the only place in the service that talks to the NBP API.
// GET https://api.nbp.pl/api/exchangerates/tables/C/?format=json (public, no key).

const DEFAULT_URL = 'https://api.nbp.pl/api';
const TIMEOUT_MS = 5000;

function createNbpSource({ baseUrl = DEFAULT_URL, timeoutMs = TIMEOUT_MS, fetchImpl = fetch } = {}) {
  const url = `${baseUrl.replace(/\/+$/, '')}/exchangerates/tables/C/?format=json`;
  return {
    name: 'nbp',
    async fetchTableC() {
      const res = await fetchImpl(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`NBP answered ${res.status}`);
      return res.json();
    },
  };
}

module.exports = { createNbpSource, DEFAULT_URL };
