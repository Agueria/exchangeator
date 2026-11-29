// Test substitute for the NBP API (documented in server/README.md).
// Returns a saved, real NBP table C answer from a file instead of calling the network.
// Used by the automated tests and selectable with RATES_SOURCE=fixture
// (offline demo, no internet in the lab).

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_FILE = path.join(__dirname, 'fixtures', 'nbp-table-c.json');

function createFixtureSource({ file = DEFAULT_FILE } = {}) {
  return {
    name: 'fixture',
    async fetchTableC() {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    },
  };
}

module.exports = { createFixtureSource, DEFAULT_FILE };
