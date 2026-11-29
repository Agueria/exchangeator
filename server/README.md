# Web service

Node.js 22 + Express 4 with a SQLite database file (`better-sqlite3`).

## Start

```
cd server
npm install
npm run dev
```

On first start the service creates `data/exchange.db` from `src/db/schema.sql`
and adds the demo user from `src/db/seed.sql` (`test@exchangeator.local` /
`test1234`, stored as a bcrypt hash). A database created in Lab 05 gets the demo
password automatically on the next start. The console prints the address a
phone on the same Wi-Fi can use, for example:

```
Exchangeator service on port 3000, database ./data/exchange.db, rates from nbp
  reachable at http://192.168.1.11:3000
```

To start again from an empty database, stop the service and delete the `data` folder.

## Configuration

Optional. Copy `.env.example` to `.env` (not committed) and change the values:

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port, listening on all network interfaces |
| `DATABASE_FILE` | `./data/exchange.db` | SQLite file |
| `RATES_SOURCE` | `nbp` | `nbp` = live NBP API; `fixture` = saved NBP answer, no network (test substitute, offline demo) |
| `NBP_API_URL` | `https://api.nbp.pl/api` | NBP base URL |
| `RATES_FIXTURE_FILE` | `src/rates/fixtures/nbp-table-c.json` | Answer used by `RATES_SOURCE=fixture` |

## Tests

```
npm test
```

The tests use an in-memory database and never touch the network (25 tests):

- `wallet.test.js`: health check, read path, write path, repeated `requestId`
  (one operation only), conflicting `requestId`, invalid input, broken JSON,
  transaction lookup (all logged in as the demo user).
- `auth.test.js`: login success (token stored, 24 h), bcrypt hashes, wrong
  password / unknown email (401, no session), 401 without / with a bad / with an
  expired token, no write without a token, authenticated read + database-backed
  write, registration and user isolation, logout, upgrade of a Lab 05 database.
- `rates.test.js`: `/rates` needs a token, rates via the fixture substitute and
  stored in `rate_cache`, 30 min cache, stale cache when NBP fails, 503 without a
  cache, invalid NBP answers refused, live adapter URL with a fake `fetch`,
  `RATES_SOURCE` selection. Real `fetch` is replaced by a function that throws.

## Endpoints implemented so far

| Method and path | Token | Lab | Notes |
|---|---|---|---|
| `GET /health` | - | 05 | Is the service reachable |
| `POST /auth/register` | - | 07 | `{ email, password }` (8-72 characters) -> `201 { userId }`; `409 EMAIL_TAKEN` |
| `POST /auth/login` | - | 07 | `{ email, password }` -> `{ token, expiresAt, userId, email }`; `401 INVALID_CREDENTIALS` |
| `POST /auth/logout` | yes | 07 | Deletes the token, `204` |
| `GET /wallet` | yes | 05 | Read path: four simulated balances of the logged-in user |
| `POST /wallet/fund` | yes | 05 | Write path: add 1.00 to 10 000.00 PLN, needs a `requestId` (UUID) |
| `GET /transactions` | yes | 05 | History, newest first |
| `GET /transactions/{requestId}` | yes | 05 | Result of one operation, 404 if it never arrived |
| `GET /rates` | yes | 08 | NBP table C bid/ask for USD, EUR, GBP; `source` = `nbp`, `fixture` or `cache`; `stale: true` if NBP failed; `503 RATE_UNAVAILABLE` |

"Token" means the header `Authorization: Bearer <token>`; without a valid,
unexpired token the answer is `401 UNAUTHORIZED`.

Full contract: [docs/api.md](../docs/api.md).

## Try it by hand (macOS / Linux terminal; on Windows use Git Bash)

```
curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"email":"test@exchangeator.local","password":"test1234"}'
TOKEN=<token from the answer>

curl http://localhost:3000/wallet -H "Authorization: Bearer $TOKEN"

curl -X POST http://localhost:3000/wallet/fund -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"requestId":"2b8f0c1e-4d7a-4f43-9a51-0c6e3f2d9b17","amount":"250.00"}'

curl http://localhost:3000/rates -H "Authorization: Bearer $TOKEN"
```

Send the same fund POST twice: the first answer is `201`, the second is `200` with
`"replayed": true`, and the balance changes only once. Without the header every
call except `/health` and `/auth/*` answers `401`.

## Folder structure

```
src/
  index.js              start the service
  app.js                Express app and routes
  money.js              "100.00" <-> minor units
  db/                   schema.sql, seed.sql, db.js
  middleware/           errors, request log, auth (Bearer token -> user)
  routes/               health, auth, wallet, transactions, rates, input validation
  services/             authService, walletService (one database transaction per change), rateService (cache)
  rates/                external-data boundary: nbpSource (live), fixtureSource (test substitute), tableC parser
test/                   node --test + supertest
```
