-- Test data for development. Runs only when the users table is empty.
-- Demo login: test@exchangeator.local / test1234 (bcrypt hash below, cost 10).

INSERT INTO users (id, email, password_hash, created_at)
VALUES (1, 'test@exchangeator.local', '$2b$10$2NN4joP/OwYmNB2GzWHuh.I9B7TGaX4RNRyGRq/0JEIo3ePHuT4Wi', '2026-11-18T00:00:00Z');

INSERT INTO wallets (user_id, currency, balance_minor, updated_at) VALUES
  (1, 'PLN', 0, '2026-11-18T00:00:00Z'),
  (1, 'USD', 0, '2026-11-18T00:00:00Z'),
  (1, 'EUR', 0, '2026-11-18T00:00:00Z'),
  (1, 'GBP', 0, '2026-11-18T00:00:00Z');
