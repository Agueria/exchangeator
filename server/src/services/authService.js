const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { ApiError } = require('../middleware/errors');
const { now } = require('./walletService');

// Requirement F2: a session token is valid for 24 hours.
const SESSION_HOURS = 24;
const BCRYPT_ROUNDS = 10;
const CURRENCIES = ['PLN', 'USD', 'EUR', 'GBP'];

function isoIn(ms) {
  return new Date(Date.now() + ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Creates a user with four empty wallets (F1). One database transaction:
 * either the user and all four wallets exist, or nothing does.
 */
function register(db, email, password) {
  const hash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
  const createdAt = now();
  const run = db.transaction(() => {
    const taken = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (taken) throw new ApiError(409, 'EMAIL_TAKEN', 'This email is already registered');
    const info = db
      .prepare('INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)')
      .run(email, hash, createdAt);
    const addWallet = db.prepare(
      'INSERT INTO wallets (user_id, currency, balance_minor, updated_at) VALUES (?, ?, 0, ?)'
    );
    for (const c of CURRENCIES) addWallet.run(info.lastInsertRowid, c, createdAt);
    return Number(info.lastInsertRowid);
  });
  return run();
}

/**
 * Checks email + password and stores a new random session token (F2).
 * The token is an opaque random value; the server looks it up in `sessions`.
 * Wrong email and wrong password give the same answer on purpose.
 */
function login(db, email, password) {
  const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);
  // bcrypt.compareSync on a malformed hash returns false, so placeholder hashes never match.
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is wrong');
  }
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = isoIn(SESSION_HOURS * 3600 * 1000);
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?').run(user.id, now());
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);
  return { token, expiresAt, userId: user.id, email };
}

/** user id for a valid, not expired token, otherwise null */
function userIdForToken(db, token) {
  const row = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?').get(token);
  if (!row || row.expires_at <= now()) return null;
  return row.user_id;
}

function logout(db, token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

module.exports = { register, login, userIdForToken, logout, SESSION_HOURS };
