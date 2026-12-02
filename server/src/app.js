const express = require('express');
const health = require('./routes/health');
const { authRouter } = require('./routes/auth');
const { walletRouter } = require('./routes/wallet');
const { transactionsRouter } = require('./routes/transactions');
const { ratesRouter } = require('./routes/rates');
const { createFixtureSource } = require('./rates');
const { requireAuth } = require('./middleware/auth');
const { requestLog } = require('./middleware/requestLog');
const { notFound, errorHandler } = require('./middleware/errors');

// rates: the external-data adapter (see src/rates/index.js). index.js passes the one
// chosen by RATES_SOURCE; without it the offline test substitute is used, so a test
// can never reach the real NBP API by accident.
function createApp({ db, log = true, rates = createFixtureSource() }) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));
  if (log) app.use(requestLog);

  app.use('/health', health);
  app.use('/auth', authRouter(db));

  // Everything below needs a valid session token (Authorization: Bearer <token>).
  const auth = requireAuth(db);
  app.use('/wallet', auth, walletRouter(db));
  app.use('/transactions', auth, transactionsRouter(db));
  app.use('/rates', auth, ratesRouter(db, rates));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
