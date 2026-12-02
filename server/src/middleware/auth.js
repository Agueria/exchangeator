// AuthMiddleware (Lab 07, replaces the Lab 05 devUser):
// "Authorization: Bearer <token>" -> look the token up in `sessions` -> req.userId.
// Missing, unknown or expired token -> 401 UNAUTHORIZED.

const { ApiError } = require('./errors');
const { userIdForToken } = require('../services/authService');

function requireAuth(db) {
  return function auth(req, res, next) {
    const header = req.get('Authorization') || '';
    const match = /^Bearer ([0-9a-f]{64})$/i.exec(header.trim());
    const userId = match ? userIdForToken(db, match[1].toLowerCase()) : null;
    if (!userId) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Log in first: missing, invalid or expired session token'));
    }
    req.userId = userId;
    req.token = match[1].toLowerCase();
    return next();
  };
}

module.exports = { requireAuth };
