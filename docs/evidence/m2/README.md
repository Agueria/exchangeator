# M2 evidence - runnable client, service and database, login, NBP boundary

Recorded on 29.11.2026 on a Linux machine with Node.js 24 (the project needs Node 22+).

## Automated tests

`cd server && npm test`: **25 tests, 25 passed, 0 failed**, full output in
[test-output.txt](test-output.txt). The tests use an in-memory database and the
NBP test substitute; real network access is blocked inside the tests.

## API demo (curl)

[api-demo-transcript.md](api-demo-transcript.md): 401 without a token, wrong
password, login, authenticated `GET /wallet`, `POST /wallet/fund` (201, then 200
replayed with the same `requestId`), the rows in SQLite, `GET /rates` from the live
NBP API (then from the cache), logout; then the test substitute
(`RATES_SOURCE=fixture`) and NBP unreachable (stale cache, then 503).

## App screenshots

The Expo app was run as a web build in a headless Chrome (390 x 780 viewport)
against the real service with the live NBP API, because no phone was available
on the recording machine. The same code runs in Expo Go on a phone. The web build
needed `react-dom`, `react-native-web` and `@expo/metro-runtime`, installed only
temporarily and not added to `package.json`.

| File | What it shows |
|---|---|
| `01-login.png` | Login screen with the demo account hint |
| `02-login-wrong-password.png` | Wrong password: `401 INVALID_CREDENTIALS`, no token |
| `03-wallet-authenticated-read.png` | Wallet loaded with `GET /wallet` and the Bearer token |
| `04-fund-db-write.png` | 250.00 PLN added with `POST /wallet/fund` (201) |
| `05-wallet-after-fund.png` | Wallet after the write, balance confirmed by the server |
| `06-rates-nbp.png` | Rates from NBP table C via the service (`GET /rates`) |
| `07-logged-out.png` | After "Log out" (`POST /auth/logout`) the login screen is shown |
| `08-rates-stale-nbp-unreachable.png` | NBP unreachable: cached table with the "may be out of date" warning |

Service log during the screenshots:

```
POST /auth/login 401
POST /auth/login 200
GET /wallet 200
POST /wallet/fund 201
GET /wallet 200
GET /rates 200
POST /auth/logout 204
```

Stored state afterwards (`transactions`): one `FUND` row of 25000 minor units for
user 1; `wallets`: PLN balance 25000.
