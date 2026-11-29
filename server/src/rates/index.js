// External-data boundary. The rest of the service only knows the interface
//   { name: string,
//     fetchTableC(): Promise<NBP table C JSON>,
//     fetchSeriesC(code, from, to): Promise<NBP table C series JSON> }
// and gets one of these adapters:
//   RATES_SOURCE=nbp      live NBP API (default when the service runs)
//   RATES_SOURCE=fixture  saved NBP answer from a file, no network (tests, offline demo)

const { createNbpSource } = require('./nbpSource');
const { createFixtureSource } = require('./fixtureSource');

function createRateSource(env = process.env) {
  const kind = (env.RATES_SOURCE || 'nbp').toLowerCase();
  if (kind === 'nbp') return createNbpSource({ baseUrl: env.NBP_API_URL || undefined });
  if (kind === 'fixture') {
    return createFixtureSource({
      file: env.RATES_FIXTURE_FILE || undefined,
      seriesFile: env.RATES_FIXTURE_SERIES_FILE || undefined,
    });
  }
  throw new Error(`RATES_SOURCE must be "nbp" or "fixture", not "${env.RATES_SOURCE}"`);
}

module.exports = { createRateSource, createNbpSource, createFixtureSource };
