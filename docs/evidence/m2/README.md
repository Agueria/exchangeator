# M2 evidence - working client/server prototype (Labs 07-08)

Recorded on 29.11.2026 on a Linux machine with Node.js 24 (the project needs Node 22+).

## Handbook checklist

| Handbook item | Where it is shown |
|---|---|
| Lab 07: registration and login | `POST /auth/register`, `/auth/login`; screenshots 01-04; `auth.test.js` |
| Lab 07: how the service identifies a caller and checks access | README "Authorisation model"; `server/src/middleware/auth.js` |
| Lab 07: connect users to their own records | screenshot 04 (new user, empty wallet); transcript 7c; test "each user is connected only to their own wallet and transactions" |
| Lab 07: reject an unauthorised request at the service | transcript 1 and 8 (401); tests "protected endpoints answer 401 ..." and "history and rates are also rejected ..." |
| Lab 07: signed-in view during connection loss, no invented success | README "Signed-in view during connection loss"; screenshots 11, 12, 16 |
| Lab 07: valid and rejected access paths | screenshots 02, 03, 05, 16; transcript 1-3, 8 |
| Lab 07: update README and model where implementation differs | README, `docs/design-changes.md` (changes 11-23), `docs/model-m2.md` (implemented ERD, components, sequences) |
| Lab 08: current and historical NBP rates | `GET /rates`, `GET /rates/{code}/history`; screenshots 08-10; transcript 7, 7b |
| Lab 08: external-data failure shown in the client | screenshots 13-15 (stale banner, 503 message) |
| Lab 08: authenticated read and database-backed write | screenshots 05-07; transcript 4-6 (SQLite rows) |
| M2: app, service and database together | screenshots (real service + SQLite + live NBP); service log below |
| M2: Git revision, startup notes, function list, known gaps | README "Getting started", "Implemented functions", "Known gaps"; Moodle text |
| M2: external-data boundary or documented test substitute, unavailable sources | README "External-data boundary and test substitute", "Unavailable sources"; screenshot 17; transcript B, C |

## Automated tests

`cd server && npm test`: **36 tests, 36 passed, 0 failed**, full output in
[test-output.txt](test-output.txt). In-memory database, NBP test substitute or
fake adapters; real network access is blocked inside the tests.

## API demo (curl)

[api-demo-transcript.md](api-demo-transcript.md): 401 without a token, wrong
password, login, authenticated `GET /wallet`, `POST /wallet/fund` (201, then 200
replayed), SQLite rows, current and historical rates from the live NBP API,
registration (409 for a taken email) and a second user who sees only their own
data, logout; the fixture substitute; NBP unreachable (stale data, then 503).

## App screenshots

The Expo app was run as a web build in headless Chrome (390 x 844) against the
real service, SQLite and the live NBP API, because no phone was available on the
recording machine. The same code was also bundled for Android with
`npx expo export --platform android` without errors; a run in Expo Go on a
phone has not been verified yet. The web build needed
`react-dom`, `react-native-web` and `@expo/metro-runtime`, installed only
temporarily and not added to `package.json`. "Service unreachable" (11, 12) was
produced by stopping the service; "NBP unreachable" (13-15) by pointing
`NBP_API_URL` to a closed port.

| File | What it shows |
|---|---|
| `01-login.png` | Login screen, link to registration, demo account hint |
| `02-login-wrong-password.png` | Wrong password: `401 INVALID_CREDENTIALS`, no token |
| `03-register-email-taken.png` | Registration with a taken email: `409 EMAIL_TAKEN` |
| `04-register-new-user-own-empty-wallet.png` | New user registered and logged in: only their own, empty wallet |
| `05-wallet-authenticated-read.png` | Demo user: `GET /wallet` with the Bearer token |
| `06-fund-db-write.png` | 250.00 PLN added with `POST /wallet/fund` (201); after success the amount field is cleared, so it shows its grey placeholder "100.00" again |
| `07-wallet-after-fund.png` | Wallet after the write, confirmed by the server |
| `08-rates-nbp-live.png` | Current NBP table C via `GET /rates`, with fetch time |
| `09-history-usd-30-days.png` | USD history, 30 days, `GET /rates/USD/history?days=30` |
| `10-history-usd-7-days.png` | USD history, 7 days |
| `11-signed-in-offline-wallet-keeps-confirmed-data.png` | Service unreachable: last confirmed balances kept, refresh failure explained |
| `12-signed-in-offline-fund-not-claimed.png` | Service unreachable: funding shown as "No connection", not as added |
| `13-rates-stale-nbp-unreachable.png` | NBP unreachable: saved table with "Rates may be out of date" |
| `14-history-stale-nbp-unreachable.png` | NBP unreachable: saved history with the same warning |
| `15-rates-unavailable-503.png` | NBP unreachable, nothing saved: "Exchange rates unavailable" (503) |
| `16-token-rejected-session-ended.png` | Token unknown to the service (401): back to login, "Session ended" |
| `17-rates-fixture-substitute.png` | `RATES_SOURCE=fixture`: rates from the saved NBP answer |

Service log during the screenshots (excerpt):

```
POST /auth/login 401
POST /auth/register 409
POST /auth/register 201
POST /auth/login 200
GET /wallet 200
POST /auth/logout 204
POST /auth/login 200
GET /wallet 200
POST /wallet/fund 201
GET /wallet 200
GET /rates 200
GET /rates/USD/history?days=30 200
GET /rates/USD/history?days=7 200
  (service stopped: screenshots 11, 12; restarted with NBP unreachable)
rates: nbp failed (fetch failed), serving cached table
GET /rates 200
rates history: nbp failed (fetch failed), serving stored points
GET /rates/USD/history?days=7 200
  (new database, NBP unreachable)
rates: nbp failed (fetch failed)
GET /rates 503
  (new database, RATES_SOURCE=fixture)
GET /rates 401
POST /auth/login 200
GET /rates 200
```
