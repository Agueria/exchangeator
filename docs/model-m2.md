# Model as implemented at M2 (compared with the M1 design)

Lab 07 asks to "update README and model where implementation differs". The M1
drawings (`docs/diagrams/*.drawio`, revision `fb7b35a`) are kept unchanged as the
submitted design. This page shows the **implemented** model at M2 and lists every
difference. Diagram sources are Mermaid files in `docs/diagrams/m2/` (GitHub shows
them directly; the PNGs were rendered with `@mermaid-js/mermaid-cli`).

## Data model (ERD) as implemented

![ERD as implemented](diagrams/m2/erd-implemented.png)

Source: [`diagrams/m2/erd-implemented.mmd`](diagrams/m2/erd-implemented.mmd);
SQL: [`server/src/db/schema.sql`](../server/src/db/schema.sql).

| Entity | M1 ERD | M2 implementation |
|---|---|---|
| `users`, `sessions`, `wallets`, `transactions`, `rate_cache` | designed | implemented as designed (same columns, keys and checks) |
| `rate_history` | not in M1 | **new**: `(code, effective_date)` primary key, `table_no`, `bid_e4`, `ask_e4`, `fetched_at`; no relations. Stores NBP history so it can be shown when NBP is unreachable (F6). |

## Components as implemented

![Components as implemented](diagrams/m2/components-implemented.png)

Source: [`diagrams/m2/components-implemented.mmd`](diagrams/m2/components-implemented.mmd).
The app talks only to the web service; only `server/src/rates/nbpSource.js` calls
`api.nbp.pl` (the service shields the app from direct external rate access).

### Mobile side: M1 class diagram vs. code

| M1 class | M2 status | Where |
|---|---|---|
| Screens: LoginScreen, RegisterScreen, RatesScreen, RateHistoryScreen, FundScreen | implemented (plus WalletScreen); plain state navigation instead of Expo Router | `mobile/src/screens/`, `mobile/App.js` |
| Screens: TradeScreen, HistoryScreen, PendingScreen | not yet (buy/sell Lab 09, recovery Lab 10) | - |
| ApiClient (10 s timeout, error kinds) | implemented as functions; read retries (N4) not yet | `mobile/src/api/client.js`, `endpoints.js` |
| Session (token, expiresAt) | implemented in memory only (no `save/load` across restarts) | `mobile/src/api/session.js` |
| Components: FreshnessLabel | implemented as text on the screens ("Confirmed by the server at", "Fetched from NBP by the server") and `RateNotice` (stale / unavailable) | `mobile/src/components/RateNotice.js` |
| Components: OfflineBanner, PendingOperationCard; ConnectivityMonitor, CacheStore, PendingRequests, SyncService, PendingOperation, OperationStatus | not yet (Labs 10-12); the funding screen already reuses the `requestId` after no answer | - |

### Service side: M1 class diagram vs. code

| M1 class | M2 status | Where |
|---|---|---|
| AuthMiddleware | implemented (`requireAuth`: Bearer token -> user id, else 401) | `server/src/middleware/auth.js` |
| Routes | implemented: `/auth`, `/wallet`, `/transactions`, `/rates`, `/health` | `server/src/routes/` |
| AuthService | implemented: register, login (24 h), logout, userIdForToken | `server/src/services/authService.js` |
| WalletService | implemented: getWallet, fund (one DB transaction, duplicate protection) | `server/src/services/walletService.js` |
| TransactionService | list and find-by-requestId implemented inside `walletService`; buy/sell not yet (Lab 09) | - |
| RateService | implemented: getRates (30 min cache, stale, 503), getHistory (stored history, stale, 503); `assertFresh` / 7-day rule waits for trading (Lab 09) | `server/src/services/rateService.js` |
| NbpClient | implemented as the `nbpSource` adapter (`fetchTableC`, `fetchSeriesC`) behind an interface; **new** `fixtureSource` adapter as the documented test substitute | `server/src/rates/` |
| FaultInjector (development only) | not yet (Lab 10/13) | - |

## Main sequences as implemented

Login, authenticated read and database-backed write:

![Auth, read, write](diagrams/m2/sequence-auth-read-write.png)

Rates through the external-data boundary, with stale and unavailable sources:

![Rates boundary](diagrams/m2/sequence-rates-boundary.png)

The full list of design changes with reasons: [design-changes.md](design-changes.md).
