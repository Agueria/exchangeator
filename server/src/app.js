const express = require('express');
const health = require('./routes/health');
const { authRouter } = require('./routes/auth');
const { walletRouter } = require('./routes/wallet');
const { transactionsRouter } = require('./routes/transactions');
const { requireAuth } = require('./middleware/auth');
const { requestLog } = require('./middleware/requestLog');
const { notFound, errorHandler } = require('./middleware/errors');

function createApp({ db, log = true }) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));
  if (log) app.use(requestLog);

  app.use('/health', health);
  app.use('/auth', authRouter(db));

  // Everything below needs a valid session token (Authorization: Bearer <token>).
  const auth = requireAuth(db);
  app.use('/wallet', auth, walletRouter(db));
  app.use('/transactions', auth, transactionsRouter(db));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
