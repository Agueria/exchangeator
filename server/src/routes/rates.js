const express = require('express');
const { getRates } = require('../services/rateService');

function ratesRouter(db, source) {
  const router = express.Router();

  // GET /rates (F5): current NBP table C bid/ask for USD, EUR, GBP
  router.get('/', (req, res, next) => {
    getRates(db, source).then((body) => res.json(body), next);
  });

  return router;
}

module.exports = { ratesRouter };
