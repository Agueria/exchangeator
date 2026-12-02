const express = require('express');
const auth = require('../services/authService');
const { ApiError } = require('../middleware/errors');
const { requireAuth } = require('../middleware/auth');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function credentialsFrom(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!EMAIL.test(email) || email.length > 254) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'email must be a valid email address');
  }
  if (password.length < 8 || password.length > 72) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'password must be 8 to 72 characters');
  }
  return { email, password };
}

function authRouter(db) {
  const router = express.Router();

  // POST /auth/register (F1)
  router.post('/register', (req, res) => {
    const { email, password } = credentialsFrom(req.body);
    res.status(201).json({ userId: auth.register(db, email, password) });
  });

  // POST /auth/login (F2): 200 { token, expiresAt } or 401 INVALID_CREDENTIALS
  router.post('/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'email and password are required');
    }
    res.json(auth.login(db, email, password));
  });

  // POST /auth/logout (F3): deletes the session token
  router.post('/logout', requireAuth(db), (req, res) => {
    auth.logout(db, req.token);
    res.status(204).end();
  });

  return router;
}

module.exports = { authRouter };
