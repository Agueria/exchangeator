const express = require('express');
const { getRates, getHistory } = require('../services/rateService');
const { ApiError } = require('../middleware/errors');
const { CODES } = require('../rates/tableC');

const MAX_DAYS = 90;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 3600 * 1000;

// NBP dates are Polish calendar days.
function todayInPoland() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw' }).format(new Date());
}

function isRealDate(s) {
  return DATE.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
}

function addDays(date, n) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** ?days=30 (default) or ?from=YYYY-MM-DD&to=YYYY-MM-DD, at most 90 days, not in the future. */
function rangeFrom(query) {
  const today = todayInPoland();
  if (query.from !== undefined || query.to !== undefined) {
    const from = String(query.from || '');
    const to = String(query.to || today);
    if (!isRealDate(from) || !isRealDate(to)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'from and to must be dates like 2026-11-01');
    }
    if (from > to) throw new ApiError(400, 'VALIDATION_ERROR', 'from must not be after to');
    if (to > today) throw new ApiError(400, 'VALIDATION_ERROR', 'to must not be in the future');
    if ((Date.parse(to) - Date.parse(from)) / DAY_MS + 1 > MAX_DAYS) {
      throw new ApiError(400, 'VALIDATION_ERROR', `the range must be at most ${MAX_DAYS} days`);
    }
    return { from, to };
  }
  const days = query.days === undefined ? 30 : Number(query.days);
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
    throw new ApiError(400, 'VALIDATION_ERROR', `days must be a whole number from 1 to ${MAX_DAYS}`);
  }
  return { from: addDays(today, -(days - 1)), to: today };
}

function ratesRouter(db, source) {
  const router = express.Router();

  // GET /rates (F5): current NBP table C bid/ask for USD, EUR, GBP
  router.get('/', (req, res, next) => {
    getRates(db, source).then((body) => res.json(body), next);
  });

  // GET /rates/{code}/history?days=30 or ?from=&to= (F6): NBP table C series of one currency
  router.get('/:code/history', (req, res, next) => {
    const code = String(req.params.code).toUpperCase();
    if (!CODES.includes(code)) {
      throw new ApiError(400, 'VALIDATION_ERROR', `code must be one of ${CODES.join(', ')}`);
    }
    const { from, to } = rangeFrom(req.query);
    getHistory(db, source, code, from, to).then((body) => res.json(body), next);
  });

  return router;
}

module.exports = { ratesRouter, rangeFrom, todayInPoland };
