# Design changes since M1

Changes between the M1 design (revision `fb7b35a`) and the implementation.
Each entry says what changed and why.

## Lab 05 - Web service and database foundation

| # | Change | Reason |
|---|---|---|
| 1 | Until login exists, every request acts as the seeded test user (`DEV_USER_ID`, middleware `devUser`). | Login and session tokens are Lab 07. The planned `AuthMiddleware` replaces `devUser` without changing the routes. |
| 2 | Express 4 instead of an unspecified Express version; Node's own `process.loadEnvFile()` reads `.env` instead of the `dotenv` package. | Stable version; one dependency less. |
| 3 | `GET /transactions` and `GET /transactions/{requestId}` were implemented already in Lab 05 (planned for Labs 09-10). | They are small read paths and make the duplicate-protection test complete. |
| 4 | A request log prints one line per request (method, path, status, time, client address). | Shows that a request from the phone reached the service (Lab 06 evidence). |
| 5 | The database uses WAL journal mode. | Readers do not block the writer; safer when the app reads while a write is running. |
| 6 | Test data: `server/src/db/seed.sql` creates one test user with four empty wallets. | Lab 05 asks for simulated or test data; the password hash is a placeholder until Lab 07. |

No change to the ERD, the tables or the API contract.

## Lab 06 - Mobile client and service communication

| # | Change | Reason |
|---|---|---|
| 7 | Navigation is a simple two-tab state in `App.js` instead of Expo Router. | Only two screens exist so far; fewer dependencies for the first version. Expo Router can be added when more screens arrive (Labs 07-09). |
| 8 | The class diagram's `ApiClient` is implemented as functions in `src/api/client.js` and `src/api/endpoints.js`. | Same responsibilities (timeout, error kinds); plain functions are simpler in React Native. |
| 9 | The funding screen already keeps the `requestId` when no answer arrived and reuses it on retry. | Cheap to add now; it is the client half of duplicate protection (N6). The full pending-operation flow is still planned for Lab 10. |
| 10 | Commas are accepted in amounts ("100,50" becomes "100.50"). | Polish keyboards use a comma as the decimal separator. |

These changes are recorded in the M2 report (section 13) and in
`docs/model-m2.md`, which compares the implemented classes with the M1 diagrams.
The editable draw.io class diagram (`docs/diagrams/class-mobile.drawio`) still
shows the M1 design.

## Lab 07 - Authentication

| # | Change | Reason |
|---|---|---|
| 11 | `devUser` and `DEV_USER_ID` are removed; `AuthMiddleware` (`server/src/middleware/auth.js`) maps `Authorization: Bearer <token>` to the user. Routes are unchanged. | As planned in Lab 05 (change 1). |
| 12 | The login answer also contains `userId` and `email`. | The app shows who is logged in; no extra request. |
| 13 | The seeded test user gets a real bcrypt hash (password `test1234`); an existing Lab 05 database is upgraded on start. | Demo account for the lab and M2; no manual database edits. |
| 14 | The app keeps the token in memory only (no secure storage yet). | Keeps M2 small; persistent storage comes with the offline cache (Labs 10-13). |

## Lab 08 - External data (NBP)

| # | Change | Reason |
|---|---|---|
| 15 | NBP access is an adapter with one method (`fetchTableC`); `RATES_SOURCE=nbp` uses the live API, `RATES_SOURCE=fixture` a saved real answer. | Documented test substitute: tests and an offline demo never depend on the network. |
| 16 | `GET /rates` also returns `source` (`nbp`, `fixture` or `cache`). | Makes the boundary visible in the demo. |
| 17 | The whole table C is requested (`/exchangerates/tables/C/`) instead of one request per currency. | One request gives USD, EUR and GBP with the same table number and date. |
| 18 | The app's fourth screen (Rates) was added to the two-tab navigation as a third tab. | Still no router needed. |
| 19 | New table `rate_history (code, effective_date, table_no, bid_e4, ask_e4, fetched_at)`, primary key `(code, effective_date)`. | Historical rates (F6) can be shown when NBP is unreachable; the ERD gets one more entity without relations. |
| 20 | `GET /rates/{code}/history` also accepts `?from&to` and returns `from`, `to`, `fetchedAt`, `stale`, `source` and the NBP table number per point. | Reproducible tests with the saved series; the client can say when the data was obtained. |
| 21 | NBP `404 "Brak danych"` for a range is treated as an empty history, not as a failure. | NBP answers 404 for weekend-only ranges. |
| 22 | The rate history is a view inside the Rates tab (tap a currency), not a separate tab. | Keeps navigation simple. |
| 23 | Registration screen in the app; after `201` it logs in with the same credentials. | Lab 07 asks for registration and login in the client. |

The ERD (`docs/diagrams/erd.drawio`) and the class diagrams still show the M1
design and are to be redrawn with changes 7-23.
