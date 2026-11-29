// Test substitute for the NBP API (documented in server/README.md).
// Returns a saved, real NBP table C answer from a file instead of calling the network.
// Used by the automated tests and selectable with RATES_SOURCE=fixture
// (offline demo, no internet in the lab).

const fs = require('node:fs');
const path = require('node:path');

//
// Files (real NBP answers saved on 29.11.2026):
//   nbp-table-c.json   current table C (231/C/NBP/2026, effective 2026-11-27)
//   nbp-series-c.json  USD, EUR, GBP table C series 2026-08-31 .. 2026-11-27
// History requests are filtered by date like NBP does; a range outside the saved
// days gives an empty series.

const DEFAULT_FILE = path.join(__dirname, 'fixtures', 'nbp-table-c.json');
const DEFAULT_SERIES_FILE = path.join(__dirname, 'fixtures', 'nbp-series-c.json');

function createFixtureSource({ file = DEFAULT_FILE, seriesFile = DEFAULT_SERIES_FILE } = {}) {
  return {
    name: 'fixture',
    async fetchTableC() {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    },
    async fetchSeriesC(code, from, to) {
      const all = JSON.parse(fs.readFileSync(seriesFile, 'utf8'))[code];
      if (!all) return { table: 'C', code, rates: [] };
      return { ...all, rates: all.rates.filter((r) => r.effectiveDate >= from && r.effectiveDate <= to) };
    },
  };
}

module.exports = { createFixtureSource, DEFAULT_FILE, DEFAULT_SERIES_FILE };
