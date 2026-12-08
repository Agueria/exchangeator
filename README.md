# Mobile Currency Exchange System

NIMB2026 - Network Issues in Mobile Systems 2026/2027 - laboratory project
**Project A: Mobile Currency Exchange System** - group **L2026_13**
Supervisor: Marcin Kacprowicz

A mobile app that lets a user register, log in, fund a *simulated* PLN wallet,
view current and historical exchange rates from the National Bank of Poland (NBP)
API, buy and sell USD, EUR and GBP, and review their transaction history. The point of the
project is not the exchange itself: it is keeping the system **correct and honest
when the mobile connection is slow, interrupted, or lost**.

> All funding is **virtual**. No real money is involved and every balance in
> the app is labelled as simulated.

---

## Team

Main responsibilities as planned in M1 (report, section 7). Who implemented which
part at M2 is recorded in the M2 report (section 10.2).

| Name | Student ID | Main responsibility (M1 plan) |
|---|---|---|
| Cem Berk Çakır | 44463 | Mobile client (Expo): screens, offline cache, reconnection and synchronisation |
| Muhammed Huseyin Ugur | 58758 | Web service, database, authentication, NBP integration, transactions |
| Seyfettin Kerem Surupcu | 58567 | Requirements, UML/ERD diagrams, network-failure test matrix, report and presentation |

Lab 01, Lab 10 (timeout/retry touches both sides) and the final demonstration are
shared. The split is a proposal and can be changed in the implementation plan.

## Repository and demonstrated revision

- Repository: https://github.com/Agueria/exchangeator
- M1 (design): commit `fb7b35a`
- M2 (working client/server prototype): branch `m2`; the exact commit is given in
  the Moodle M2 submission and the M2 report (a commit cannot contain its own hash).
- Changes since the M1 design: [docs/design-changes.md](docs/design-changes.md);
  model as implemented: [docs/model-m2.md](docs/model-m2.md).

## Topic decision

We chose **Project A** over Project B (Smart City Parking) because:

1. **The external data source is given and simple.** The NBP API is public, needs
   no API key, and returns JSON. Project B would require inventing parking and
   location data and defining what "nearest" means.
2. **It shows the course's core problem in its purest form.** A buy request whose
   response is lost is an *uncertain outcome*: did the server execute the purchase
   or not? Everything in Labs 09-13 builds on that question.
3. **The supplied report template is written for Project A.** Project B would
   require adapting the template.

## Technology choices: one language, nothing to install but Node

| Layer | Choice | Why it is the simplest option that still meets the handbook |
|---|---|---|
| Mobile client | **Expo (React Native), JavaScript** | A real phone app. Runs on the phone through the free *Expo Go* app by scanning a QR code; no Android Studio, no emulator. |
| Web service | **Node.js + Express, JavaScript** | Same language as the client, so one skill set covers the whole project. A few small files. |
| Database | **SQLite** (`better-sqlite3`) | A single file inside the repository; no database server to install. Supports real transactions, which Lab 09 needs, and a `UNIQUE` constraint gives duplicate protection for free. |
| Authentication | Password hash (`bcryptjs`) + random **session token** stored in the database | Easy to explain: "the server looks the token up". No signing or key management. |
| External data | **NBP API**, Table C (bid/ask) | Official buy/sell rates; historical rates come from the same API. |
| Diagrams | draw.io (`.drawio` files in `docs/diagrams/`) | Editable diagram files are required at M1. |
| Version control | Git + GitHub | Required by the course. |

The handbook states that the frameworks and databases it names are **examples,
not mandatory technologies** ("Design choices", handbook chapter 2). The stack above
was chosen to minimise what a small team has to learn and to make the
network-failure demonstrations reproducible on any laptop.

## Architecture

```
[Expo app] ~~ Wi-Fi / LTE ~~ [Base station] ── Internet ── [Node/Express service] ── [SQLite file]
  (cache)   UNRELIABLE                                               │
                                                                  [NBP API]
```

| Component | Responsibility | Owns (authoritative) |
|---|---|---|
| Mobile app | Screens, local cache with timestamps, list of pending `requestId`s | nothing - only copies |
| Web service | Validation, authorisation, buy/sell logic, NBP access, decides every outcome | the decision |
| SQLite database | Users, sessions, wallet balances, transactions | users, wallets, transactions |
| NBP API | Exchange rates | rates |

Rule: **the mobile app never decides an outcome; the service decides and the
database records it.** The app also never calls NBP directly; the service does
(lecture Week 06: the service shields the mobile client from external data).

Details and the request path: [docs/architecture.md](docs/architecture.md),
figure: [docs/diagrams/architecture.png](docs/diagrams/architecture.png),
editable: [docs/diagrams/architecture.drawio](docs/diagrams/architecture.drawio)

## Repository structure

```
.
├── mobile/          # Expo (React Native) client, Labs 06-08 (see mobile/README.md)
├── server/          # Node.js + Express service + SQLite, Labs 05, 07, 08 (see server/README.md)
│   └── src/db/schema.sql    # database schema, same model as the ERD (Lab 04)
├── docs/
│   ├── architecture.md      # components, data owners, request path
│   ├── user-journeys.md     # 2 normal + 2 interrupted journeys
│   ├── risks.md             # initial risk list
│   ├── requirements.md      # functional + non-functional requirements (Lab 02)
│   ├── network-scenarios.md # network scenario matrix with expected results (Lab 02)
│   ├── traceability.md      # requirement -> use case -> component (Lab 03)
│   ├── api.md               # API outline, duplicate protection, recovery (Lab 04)
│   ├── design-changes.md    # changes against the M1 design (from Lab 05)
│   ├── evidence/            # test runs and screenshots per lab
│   ├── diagrams/            # every diagram as .png + editable .drawio
│   └── report/              # M1 report: .docx (course template) and .pdf
└── README.md
```

## Getting started

Requirements: Node.js 22 or newer, a phone with the **Expo Go** app, phone and
laptop on the same Wi-Fi. No database server is needed: SQLite is a file that the
service creates itself.

**1. Web service + database** (creates `server/data/exchange.db` and the demo user on first start)

```
cd server
npm install
npm run dev
```

It prints the address for the phone, for example `reachable at http://192.168.1.11:3000`.
Run `npm test` for the automated tests (no network needed).

`better-sqlite3` ships prebuilt binaries for common systems; if `npm install`
has to compile it, a C++ toolchain is required (Xcode Command Line Tools on macOS,
`build-essential` on Linux).

**2. Mobile app**

```
cd mobile
copy .env.example .env      (macOS / Linux: cp .env.example .env)
```

Put the printed address in `mobile/.env` (`EXPO_PUBLIC_API_URL=...`), then:

```
npm install
npx expo start
```

Scan the QR code with Expo Go and log in with the demo account.
Details and troubleshooting: [server/README.md](server/README.md), [mobile/README.md](mobile/README.md).

### Demo account

| Email | Password |
|---|---|
| `test@exchangeator.local` | `test1234` |

Simulated test data only. More accounts can be created with `POST /auth/register`.

### Configuration (no secrets in Git)

Each component reads a local `.env` file that is **not** committed; `.env.example`
lists every variable with a safe default.

| Component | Variable | Default | Meaning |
|---|---|---|---|
| server | `PORT` | `3000` | Port, all network interfaces |
| server | `DATABASE_FILE` | `./data/exchange.db` | SQLite file |
| server | `RATES_SOURCE` | `nbp` | `nbp` = live NBP API, `fixture` = saved NBP answer, no network (test substitute) |
| server | `NBP_API_URL` | `https://api.nbp.pl/api` | NBP base URL (optional) |
| server | `RATES_FIXTURE_FILE` | `src/rates/fixtures/nbp-table-c.json` | Current table used by `RATES_SOURCE=fixture` (optional) |
| server | `RATES_FIXTURE_SERIES_FILE` | `src/rates/fixtures/nbp-series-c.json` | History used by `RATES_SOURCE=fixture` (optional) |
| mobile | `EXPO_PUBLIC_API_URL` | - | Address of the service, e.g. `http://192.168.1.11:3000` |

### Implemented functions (milestone M2)

| Function | Where | Requirement | Evidence |
|---|---|---|---|
| Service reachability | `GET /health` | N3, N9 | tests |
| Registration | `POST /auth/register`: bcrypt hash, four empty wallets in one DB transaction, `409 EMAIL_TAKEN`; app "Create account" screen (logs in afterwards) | F1 | tests, screenshots |
| Login | `POST /auth/login`: bcrypt check, random 256-bit session token stored in `sessions`, valid 24 h; app Login screen | F2 | tests, screenshots |
| Logout | `POST /auth/logout` deletes the token; app "Log out" | F3 | tests, curl transcript (`POST /auth/logout 204`) |
| Authorisation at the service | `Authorization: Bearer <token>` on every endpoint except `/health` and `/auth/register|login`; missing, unknown or expired token -> `401 UNAUTHORIZED`, checked in the service whatever the app shows | F2, F3 | tests, curl transcript |
| Users connected to their own records | the user id comes only from the token; every wallet/transaction query is filtered by it; another user's `requestId` -> `404` | F9-F11 | `auth.test.js` |
| Authenticated read | `GET /wallet`: the logged-in user's four simulated balances; app Wallet screen | F9 | tests, screenshots |
| Database-backed write | `POST /wallet/fund`: transaction row + balance in one SQLite transaction; app Add PLN screen | F4 | tests, screenshots, SQLite rows |
| Duplicate protection | same `requestId` -> one effect, `200 replayed`; different content -> `409` | N6 | tests |
| Transaction history / status | `GET /transactions`, `GET /transactions/{requestId}` (own operations only; no app screen yet) | F10, F11 (API) | tests |
| Current exchange rates (external data) | `GET /rates`: NBP table C bid/ask for USD, EUR, GBP via an adapter; cached 30 min in `rate_cache`; app Rates screen with table number, effective date and fetch time | F5 | tests, screenshots |
| Historical exchange rates (external data) | `GET /rates/{code}/history?days=1..90` or `?from&to`: NBP table C series, stored in `rate_history`; app history view (7/30/90 days) | F6 | `history.test.js`, screenshots |
| External-data failure in the client | NBP down: saved data with `stale: true` and a "Rates may be out of date" banner with the save time; nothing saved: `503 RATE_UNAVAILABLE` and "Exchange rates unavailable" | F5, F6, N11 (display part) | tests, screenshots 13-15 |
| External-data test substitute | `RATES_SOURCE=fixture`: saved real NBP answers (current table and 90-day series); tests also use fake adapters and block network access | - | `rates.test.js`, `history.test.js` |
| Mobile error handling | 10 s timeout, network vs. validation vs. auth errors, 401 -> back to login, `requestId` reused on retry, last confirmed data kept when a refresh fails | N2, N6 | screenshots 11, 12, 16 |

### Authorisation model (Lab 07)

- **Caller identity:** `POST /auth/login` returns an opaque random token; the service
  looks it up in `sessions` (not expired) and takes the user id from there
  (`server/src/middleware/auth.js`). A user id sent by the app is never trusted.
- **Access checks:** wallets and transactions are always read and written with
  `WHERE user_id = <user from the token>`; `UNIQUE (user_id, request_id)` keeps two
  users' request ids apart. Rates are shared public data but still require login.
- **Administrative functions:** Project A has none, so there is no admin role.
- **Rejection at the service:** requests without a valid token get `401` in the
  service, independently of what the app hides or shows (tested with direct HTTP
  requests in `auth.test.js`).

### Signed-in view during connection loss (Lab 07)

The app never invents a successful operation. When the service cannot be reached
while logged in:

- Wallet keeps the balances the server last confirmed, with "Confirmed by the
  server at HH:MM", and says they could not be refreshed (screenshot 11).
- Add PLN shows "No connection to the server" or "No answer yet" and never
  "Added"; a retry reuses the same `requestId`, so the money is added at most once
  (screenshot 12).
- If the token is rejected (`401`, e.g. expired), the app forgets it and shows the
  login screen with "Session ended" (screenshot 16).
- The token is kept in memory only, so the user stays signed in while the app is open.
  Offline cache across restarts and the full recovery flow are Labs 10-13.

### Known gaps (planned for later labs / M3)

- Buy and sell (`POST /transactions/buy`, `/sell`, F7, F8) and the 7-day rate freshness rule that refuses trades (N11): Lab 09.
- No transaction history screen in the app yet (F10; the API exists).
- The app keeps the session token in memory only: closing the app logs the user out. No offline cache on the device, no automatic retries of reads (N4), no "Status unknown - checking" recovery flow or synchronisation after reconnect (N5, N7-N9): Labs 10-13.
- Plain HTTP on the local network (demo setup), no login rate limiting.
- The editable M1 draw.io diagrams are not redrawn; the implemented model (ERD with `rate_history`, components, sequences) is in [docs/model-m2.md](docs/model-m2.md) with Mermaid sources, and every difference is listed in [docs/design-changes.md](docs/design-changes.md).
- The M2 app was checked as an Expo web build against the real service (screenshots in [docs/evidence/m2/](docs/evidence/m2/)) and bundled for Android with `npx expo export --platform android`; a run in Expo Go on a phone is still to be done.
- The fixture history covers 2026-08-31..2026-11-27 only; `?days=N` in fixture mode returns the saved days that fall in the range.

### Progress

| Lab | What works | Evidence |
|---|---|---|
| 05 | Service + SQLite: `GET /wallet` (read), `POST /wallet/fund` (write) with validation and duplicate protection, 8 automated tests | [docs/evidence/lab05.md](docs/evidence/lab05.md) |
| 06 | Expo app: Wallet and Add PLN screens over HTTP; loading, success and error states; validation error vs. no connection; 10 s timeout | [docs/evidence/lab06/](docs/evidence/lab06/) |
| 07 | Registration and login with bcrypt hashes and 24 h session tokens in SQLite; every wallet/transaction/rates endpoint needs the token; users see only their own records; Create account, Login and Log out in the app | [docs/evidence/m2/](docs/evidence/m2/) |
| 08 | Current and historical NBP table C rates behind an adapter (`GET /rates`, `GET /rates/{code}/history`), stored in SQLite, stale fallback and 503, fixture test substitute; Rates and history screens show stale / unavailable data; 36 automated tests | [docs/evidence/m2/](docs/evidence/m2/) |

Changes against the M1 design: [docs/design-changes.md](docs/design-changes.md)
(Labs 05-08, changes 1-23), implemented model: [docs/model-m2.md](docs/model-m2.md).

## External data assumptions (NBP API)

- Base URL `https://api.nbp.pl/api/`, public, no API key.
- **Table C** gives bid (we buy from the user) and ask (we sell to the user) rates,
  for example `GET /exchangerates/rates/C/USD/?format=json`.
- Historical rates: `GET /exchangerates/rates/C/USD/{from}/{to}/?format=json`.
- NBP publishes on **business days only**. On weekends and holidays the last
  published table is used and its `effectiveDate` is shown to the user.
- If NBP is unreachable the service serves its last cached table with the fetch
  time; it refuses trades when that cache is older than the agreed limit (trade
  refusal comes with buy/sell in Lab 09).
- Only the web service calls NBP; the mobile app never does (it has no NBP URL).
  Rates are shared read-only information; a purchase will always be an individual
  server-side transaction.

### Test-data assumptions

- All money is simulated. The seeded demo user `test@exchangeator.local` /
  `test1234` starts with four empty wallets; new users get the same via registration.
- The NBP test substitute uses real NBP answers saved on 29.11.2026: table
  `231/C/NBP/2026` (effective 2026-11-27) and USD/EUR/GBP series 2026-08-31..2026-11-27.
- Automated tests use an in-memory SQLite database; nothing is shared between tests.
- No secrets are needed: `.env.example` files list every setting with a safe
  default, `.env` and `*.db` are ignored by Git, and NBP needs no API key.

### External-data boundary and test substitute (implemented in Lab 08)

Only `server/src/rates/` knows where rates come from. The rest of the service uses
one interface, `fetchTableC()` and `fetchSeriesC(code, from, to)`, and gets one of
two adapters at start-up:

| `RATES_SOURCE` | Adapter | Used for |
|---|---|---|
| `nbp` (default) | `nbpSource.js`: `GET https://api.nbp.pl/api/exchangerates/tables/C/?format=json` and `.../rates/C/{code}/{from}/{to}/?format=json`, 5 s timeout | normal running, live demo |
| `fixture` | `fixtureSource.js`: saved, real NBP answers (`src/rates/fixtures/nbp-table-c.json`, `nbp-series-c.json` with USD/EUR/GBP 2026-08-31..2026-11-27), filtered by date like NBP | automated tests, offline demo |

`rateService.js` validates every answer (table C, USD/EUR/GBP present, positive
bid/ask, valid dates) before storing it: the current table in `rate_cache` (reused
for 30 minutes), history points in `rate_history`. NBP's `404 "Brak danych"` for a
range without any table (weekend, holiday) is an empty list, not an error. The
tests use the fixture or fake adapters and replace `fetch` with a function that
throws, so `npm test` never reaches the network.

### Unavailable sources

| Situation | Service answer | What the app shows |
|---|---|---|
| NBP reachable | fresh data, `"stale": false`, `source` = `nbp` (or `cache` within 30 min for the current table) | rates with table number, effective date and the time the server fetched them |
| NBP unreachable, timeout (5 s), HTTP error or an invalid answer; data saved earlier | saved data, `"stale": true`, `source` = `cache`, `fetchedAt` = when it was saved | yellow "Rates may be out of date" with the save time |
| NBP unreachable and nothing saved for this request | `503 RATE_UNAVAILABLE` | red "Exchange rates unavailable" and "Try again"; no numbers are invented |
| No internet in the lab | start with `RATES_SOURCE=fixture` | same screens, data from the saved NBP answers (`source` = `fixture`) |
| The service itself unreachable | - | "Could not load the rates" / "Cannot reach the server" (network error, not a rate problem) |

NBP publishes table C on Polish business days only; the newest table may be from
an earlier day, which is why the effective date is always shown.

## Network behaviour policies (confirmed in Lab 02)

Full list with IDs: [docs/requirements.md](docs/requirements.md). Scenarios that
test them: [docs/network-scenarios.md](docs/network-scenarios.md).

| Policy | Value | Requirement |
|---|---|---|
| Response time target | 9 of 10 reads within 1 s, 9 of 10 buy/sell within 2 s (demo network) | N1 |
| Request timeout | 10 s | N2 |
| Offline detection | banner within 3 s | N3 |
| Retry of reads (rates, wallet, history) | automatic, max 2 retries (after 1 s and 2 s) | N4 |
| Retry of writes (funding, buy, sell) | **never blind**: the app asks `GET /transactions/{requestId}` first and resends with the same `requestId` only if the server never received it | N5, N6 |
| Offline rule | reads from cache with "last updated" label; **funding, buy and sell blocked** (not queued) | N7, N8 |
| Synchronisation | within 5 s of reconnecting: resolve pending requests, then refresh wallet, history and rates; server data wins | N9 |
| Rate freshness for trading | trade refused if the newest NBP table is older than 7 days | N11 |
| Session token lifetime | 24 h | F2 |

## Network-failure demonstration

The full test matrix (no connection before a request, loss after a buy reaches
the server, timeout, slow response, retry, offline cache, reconnection and
synchronisation) is Labs 10-13. What can already be reproduced at M2:

| Scenario | How to reproduce | Expected and observed (M2) |
|---|---|---|
| Service unreachable while logged in | stop `npm run dev`, then refresh Wallet or tap "Add PLN" | Wallet keeps the last balances confirmed by the server with their time; funding shows "No connection to the server", never "Added" (screenshots 11, 12) |
| Repeated funding request (same `requestId`) | send the same `POST /wallet/fund` twice (curl in `server/README.md`) | first `201`, then `200 "replayed": true`; one row in `transactions`, balance changed once (test + transcript) |
| Token missing, wrong or expired | call `/wallet` without the header, or restart with a new database | `401 UNAUTHORIZED`; the app returns to login with "Session ended" (screenshot 16) |
| NBP unreachable, data saved earlier | start with `NBP_API_URL=http://127.0.0.1:9/api npm run dev` after rates were loaded once and are older than 30 min | `"stale": true`, yellow "Rates may be out of date" with the save time (screenshots 13, 14) |
| NBP unreachable, nothing saved | same, with a new database (`DATABASE_FILE=./data/empty.db`) | `503 RATE_UNAVAILABLE`, red "Exchange rates unavailable" (screenshot 15) |
| No internet at all | `RATES_SOURCE=fixture npm run dev` | rates from the saved NBP answers (screenshot 17) |

Inspect the authoritative state in the SQLite file (`server/data/exchange.db`):

```
cd server
node -e "const D=require('better-sqlite3');const d=new D('data/exchange.db',{readonly:true});console.table(d.prepare('SELECT * FROM transactions').all());console.table(d.prepare('SELECT * FROM wallets').all())"
```

Step-by-step commands and screenshots: [docs/evidence/m2/](docs/evidence/m2/).

## Milestones

| Milestone | When | Content | Git revision | Status |
|---|---|---|---|---|
| M1 | before the 5th meeting | PDF report (Labs 1-4), editable UML + ERD, API outline, failure scenarios, repo link | commit `fb7b35a` | submitted |
| M2 | after Week 8 | Working client/server prototype: Expo app, web service, SQLite, login + authenticated read, database-backed write, NBP boundary with test substitute | branch `m2`, commit in the Moodle submission | ready for submission |
| M3 | after Week 13 | Network-resilient application + test matrix | _TBD_ | planned |
| M4 | Week 15 | Final system, report, user manual, presentation, live demo | _TBD_ | planned |

## Documentation

- [Architecture and request path](docs/architecture.md)
- [User journeys](docs/user-journeys.md)
- [Initial risk list](docs/risks.md)
- [Requirements](docs/requirements.md)
- [Network scenario matrix](docs/network-scenarios.md)
- [Traceability](docs/traceability.md)
- [API outline](docs/api.md)
- [Design changes since M1](docs/design-changes.md)
- [Model as implemented at M2 (ERD, components, sequences)](docs/model-m2.md)
- [M2 evidence: tests, curl transcript, screenshots](docs/evidence/m2/)
- [Database schema](server/src/db/schema.sql)
- M1 report: [PDF](docs/report/Project_Documentation_M1.pdf),
  [Word source (course template)](docs/report/Project_Documentation_M1_draft.docx)

### Diagrams (`docs/diagrams/`, each as `.png` and editable `.drawio`)

| Diagram | File |
|---|---|
| Architecture | `architecture` |
| Use case | `use-case` |
| Class diagram, mobile side | `class-mobile` |
| Class diagram, service side | `class-service` |
| Entity-relationship diagram | `erd` |
| Data flow: normal read | `dataflow-read` |
| Data flow: buy | `dataflow-buy` |
| Data flow: recovery after a lost response | `dataflow-recovery` |
