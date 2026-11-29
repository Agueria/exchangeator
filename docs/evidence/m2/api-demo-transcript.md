# Exchangeator M2 - API demo transcript (2026-11-29 11:08 +03, recorded on Linux, Node v24.22.1)

## A. Live NBP mode (RATES_SOURCE=nbp), fresh database
Exchangeator service on port 3000, database /tmp/tx/exchange.db, rates from nbp

$ curl -s http://localhost:3000/health
{"status":"ok","time":"2026-11-29T08:08:25Z"}

### 1. No token -> 401
$ curl -s -i http://localhost:3000/wallet | sed -n '1p;$p'
HTTP/1.1 401 Unauthorized
{"error":{"code":"UNAUTHORIZED","message":"Log in first: missing, invalid or expired session token"}}

### 2. Wrong password -> 401 INVALID_CREDENTIALS
$ curl -s -i -X POST http://localhost:3000/auth/login -H 'Content-Type: application/json' -d '{"email":"test@exchangeator.local","password":"wrong-pass"}' | sed -n '1p;$p'
HTTP/1.1 401 Unauthorized
{"error":{"code":"INVALID_CREDENTIALS","message":"Email or password is wrong"}}

### 3. Login with the demo user -> token
$ curl -s -X POST http://localhost:3000/auth/login -H 'Content-Type: application/json' -d '{"email":"test@exchangeator.local","password":"test1234"}' | tee /tmp/tx-login.json
{"token":"d1e54683e3497a250f80646b97598b68c97ed811e99a208e7e43b38547a2b0b6","expiresAt":"2026-11-30T08:08:25Z","userId":1,"email":"test@exchangeator.local"}

$ TOKEN=<token from the answer above>

### 4. Authenticated read
$ curl -s http://localhost:3000/wallet -H "Authorization: Bearer $TOKEN"
{"asOf":"2026-11-29T08:08:25Z","simulated":true,"balances":[{"currency":"PLN","amount":"0.00"},{"currency":"USD","amount":"0.00"},{"currency":"EUR","amount":"0.00"},{"currency":"GBP","amount":"0.00"}]}

### 5. Database-backed write (201), then the same requestId again (200, replayed)
$ curl -s -i -X POST http://localhost:3000/wallet/fund -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"requestId":"2b8f0c1e-4d7a-4f43-9a51-0c6e3f2d9b17","amount":"250.00"}' | sed -n '1p;$p'
HTTP/1.1 201 Created
{"replayed":false,"transaction":{"requestId":"2b8f0c1e-4d7a-4f43-9a51-0c6e3f2d9b17","type":"FUND","currency":"PLN","amount":"250.00","rate":null,"pln":"250.00","createdAt":"2026-11-29T08:08:25Z"},"wallet":{"asOf":"2026-11-29T08:08:25Z","simulated":true,"balances":[{"currency":"PLN","amount":"250.00"},{"currency":"USD","amount":"0.00"},{"currency":"EUR","amount":"0.00"},{"currency":"GBP","amount":"0.00"}]}}

$ curl -s -i -X POST http://localhost:3000/wallet/fund -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"requestId":"2b8f0c1e-4d7a-4f43-9a51-0c6e3f2d9b17","amount":"250.00"}' | sed -n '1p;$p'
HTTP/1.1 200 OK
{"replayed":true,"transaction":{"requestId":"2b8f0c1e-4d7a-4f43-9a51-0c6e3f2d9b17","type":"FUND","currency":"PLN","amount":"250.00","rate":null,"pln":"250.00","createdAt":"2026-11-29T08:08:25Z"},"wallet":{"asOf":"2026-11-29T08:08:25Z","simulated":true,"balances":[{"currency":"PLN","amount":"250.00"},{"currency":"USD","amount":"0.00"},{"currency":"EUR","amount":"0.00"},{"currency":"GBP","amount":"0.00"}]}}

### 6. Rows in SQLite
$ node -e "const D=require('better-sqlite3');const d=new D('/tmp/tx/exchange.db',{readonly:true});console.table(d.prepare('SELECT user_id,request_id,type,amount_minor,created_at FROM transactions').all());console.table(d.prepare('SELECT user_id,currency,balance_minor FROM wallets').all());console.table(d.prepare('SELECT user_id,substr(token,1,8) AS token_prefix,expires_at FROM sessions').all())"
┌─────────┬─────────┬────────────────────────────────────────┬────────┬──────────────┬────────────────────────┐
│ (index) │ user_id │ request_id                             │ type   │ amount_minor │ created_at             │
├─────────┼─────────┼────────────────────────────────────────┼────────┼──────────────┼────────────────────────┤
│ 0       │ 1       │ '2b8f0c1e-4d7a-4f43-9a51-0c6e3f2d9b17' │ 'FUND' │ 25000        │ '2026-11-29T08:08:25Z' │
└─────────┴─────────┴────────────────────────────────────────┴────────┴──────────────┴────────────────────────┘
┌─────────┬─────────┬──────────┬───────────────┐
│ (index) │ user_id │ currency │ balance_minor │
├─────────┼─────────┼──────────┼───────────────┤
│ 0       │ 1       │ 'PLN'    │ 25000         │
│ 1       │ 1       │ 'USD'    │ 0             │
│ 2       │ 1       │ 'EUR'    │ 0             │
│ 3       │ 1       │ 'GBP'    │ 0             │
└─────────┴─────────┴──────────┴───────────────┘
┌─────────┬─────────┬──────────────┬────────────────────────┐
│ (index) │ user_id │ token_prefix │ expires_at             │
├─────────┼─────────┼──────────────┼────────────────────────┤
│ 0       │ 1       │ 'd1e54683'   │ '2026-11-30T08:08:25Z' │
└─────────┴─────────┴──────────────┴────────────────────────┘


### 7. Rates from the live NBP API (first call: source nbp, second: source cache)
$ curl -s http://localhost:3000/rates -H "Authorization: Bearer $TOKEN"
{"table":"231/C/NBP/2026","effectiveDate":"2026-11-27","fetchedAt":"2026-11-29T08:08:26Z","stale":false,"source":"nbp","rates":[{"code":"USD","bid":"4.0381","ask":"4.1197"},{"code":"EUR","bid":"4.4338","ask":"4.5234"},{"code":"GBP","bid":"5.2941","ask":"5.4011"}]}

$ curl -s http://localhost:3000/rates -H "Authorization: Bearer $TOKEN"
{"table":"231/C/NBP/2026","effectiveDate":"2026-11-27","fetchedAt":"2026-11-29T08:08:26Z","stale":false,"source":"cache","rates":[{"code":"USD","bid":"4.0381","ask":"4.1197"},{"code":"EUR","bid":"4.4338","ask":"4.5234"},{"code":"GBP","bid":"5.2941","ask":"5.4011"}]}

$ node -e "const D=require('better-sqlite3');const d=new D('/tmp/tx/exchange.db',{readonly:true});console.table(d.prepare('SELECT * FROM rate_cache').all())"
┌─────────┬───────┬──────────────────┬────────────────┬────────┬────────┬────────────────────────┐
│ (index) │ code  │ table_no         │ effective_date │ bid_e4 │ ask_e4 │ fetched_at             │
├─────────┼───────┼──────────────────┼────────────────┼────────┼────────┼────────────────────────┤
│ 0       │ 'USD' │ '231/C/NBP/2026' │ '2026-11-27'   │ 40381  │ 41197  │ '2026-11-29T08:08:26Z' │
│ 1       │ 'EUR' │ '231/C/NBP/2026' │ '2026-11-27'   │ 44338  │ 45234  │ '2026-11-29T08:08:26Z' │
│ 2       │ 'GBP' │ '231/C/NBP/2026' │ '2026-11-27'   │ 52941  │ 54011  │ '2026-11-29T08:08:26Z' │
└─────────┴───────┴──────────────────┴────────────────┴────────┴────────┴────────────────────────┘


### 7b. Historical rates from the live NBP API (USD, last 7 days)
$ curl -s 'http://localhost:3000/rates/USD/history?days=7' -H "Authorization: Bearer $TOKEN"
{"code":"USD","from":"2026-11-23","to":"2026-11-29","fetchedAt":"2026-11-29T08:08:26Z","stale":false,"source":"nbp","points":[{"date":"2026-11-23","table":"227/C/NBP/2026","bid":"4.0115","ask":"4.0925"},{"date":"2026-11-24","table":"228/C/NBP/2026","bid":"4.0269","ask":"4.1083"},{"date":"2026-11-25","table":"229/C/NBP/2026","bid":"4.0198","ask":"4.1010"},{"date":"2026-11-26","table":"230/C/NBP/2026","bid":"4.0522","ask":"4.1340"},{"date":"2026-11-27","table":"231/C/NBP/2026","bid":"4.0381","ask":"4.1197"}]}

$ curl -s -i 'http://localhost:3000/rates/CHF/history' -H "Authorization: Bearer $TOKEN" | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"code":"VALIDATION_ERROR","message":"code must be one of USD, EUR, GBP"}}

### 7c. Registration and own records: a new user sees only an empty wallet and no transactions
$ curl -s -i -X POST http://localhost:3000/auth/register -H 'Content-Type: application/json' -d '{"email":"test@exchangeator.local","password":"secret123"}' | sed -n '1p;$p'
HTTP/1.1 409 Conflict
{"error":{"code":"EMAIL_TAKEN","message":"This email is already registered"}}

$ curl -s -X POST http://localhost:3000/auth/register -H 'Content-Type: application/json' -d '{"email":"anna@example.com","password":"secret123"}'
{"userId":2}

$ ANNA=<login token of anna@example.com>

$ curl -s http://localhost:3000/wallet -H "Authorization: Bearer $ANNA"
{"asOf":"2026-11-29T08:08:26Z","simulated":true,"balances":[{"currency":"PLN","amount":"0.00"},{"currency":"USD","amount":"0.00"},{"currency":"EUR","amount":"0.00"},{"currency":"GBP","amount":"0.00"}]}

$ curl -s http://localhost:3000/transactions -H "Authorization: Bearer $ANNA"
{"asOf":"2026-11-29T08:08:26Z","transactions":[]}

$ curl -s -i http://localhost:3000/transactions/2b8f0c1e-4d7a-4f43-9a51-0c6e3f2d9b17 -H "Authorization: Bearer $ANNA" | sed -n '1p;$p'
HTTP/1.1 404 Not Found
{"error":{"code":"NOT_FOUND","message":"No operation with this requestId"}}

### 8. Logout -> token no longer accepted
$ curl -s -i -X POST http://localhost:3000/auth/logout -H "Authorization: Bearer $TOKEN" | sed -n '1p'
HTTP/1.1 204 No Content


$ curl -s -i http://localhost:3000/wallet -H "Authorization: Bearer $TOKEN" | sed -n '1p;$p'
HTTP/1.1 401 Unauthorized
{"error":{"code":"UNAUTHORIZED","message":"Log in first: missing, invalid or expired session token"}}

## B. Test substitute (RATES_SOURCE=fixture): no network, saved NBP answer
Exchangeator service on port 3000, database /tmp/tx2/exchange.db, rates from fixture

$ TOKEN=<login as above>

$ curl -s http://localhost:3000/rates -H "Authorization: Bearer $TOKEN"
{"table":"231/C/NBP/2026","effectiveDate":"2026-11-27","fetchedAt":"2026-11-29T08:08:28Z","stale":false,"source":"fixture","rates":[{"code":"USD","bid":"4.0381","ask":"4.1197"},{"code":"EUR","bid":"4.4338","ask":"4.5234"},{"code":"GBP","bid":"5.2941","ask":"5.4011"}]}

$ curl -s 'http://localhost:3000/rates/EUR/history?from=2026-11-20&to=2026-11-27' -H "Authorization: Bearer $TOKEN"
{"code":"EUR","from":"2026-11-20","to":"2026-11-27","fetchedAt":"2026-11-29T08:08:28Z","stale":false,"source":"fixture","points":[{"date":"2026-11-20","table":"226/C/NBP/2026","bid":"4.3798","ask":"4.4682"},{"date":"2026-11-23","table":"227/C/NBP/2026","bid":"4.4052","ask":"4.4942"},{"date":"2026-11-24","table":"228/C/NBP/2026","bid":"4.4006","ask":"4.4896"},{"date":"2026-11-25","table":"229/C/NBP/2026","bid":"4.4113","ask":"4.5005"},{"date":"2026-11-26","table":"230/C/NBP/2026","bid":"4.4328","ask":"4.5224"},{"date":"2026-11-27","table":"231/C/NBP/2026","bid":"4.4338","ask":"4.5234"}]}

## C. NBP unreachable: stale cache, then 503 without a cache
(cache from B is made 1 hour old, NBP_API_URL points to a closed port)
$ curl -s http://localhost:3000/rates -H "Authorization: Bearer $TOKEN"
{"table":"231/C/NBP/2026","effectiveDate":"2026-11-27","fetchedAt":"2026-11-29T06:00:00Z","stale":true,"source":"cache","rates":[{"code":"USD","bid":"4.0381","ask":"4.1197"},{"code":"EUR","bid":"4.4338","ask":"4.5234"},{"code":"GBP","bid":"5.2941","ask":"5.4011"}]}

$ curl -s 'http://localhost:3000/rates/EUR/history?from=2026-11-20&to=2026-11-27' -H "Authorization: Bearer $TOKEN"
{"code":"EUR","from":"2026-11-20","to":"2026-11-27","fetchedAt":"2026-11-29T06:00:00Z","stale":true,"source":"cache","points":[{"date":"2026-11-20","table":"226/C/NBP/2026","bid":"4.3798","ask":"4.4682"},{"date":"2026-11-23","table":"227/C/NBP/2026","bid":"4.4052","ask":"4.4942"},{"date":"2026-11-24","table":"228/C/NBP/2026","bid":"4.4006","ask":"4.4896"},{"date":"2026-11-25","table":"229/C/NBP/2026","bid":"4.4113","ask":"4.5005"},{"date":"2026-11-26","table":"230/C/NBP/2026","bid":"4.4328","ask":"4.5224"},{"date":"2026-11-27","table":"231/C/NBP/2026","bid":"4.4338","ask":"4.5234"}]}

$ curl -s -i http://localhost:3000/rates -H "Authorization: Bearer $TOKEN" | sed -n '1p;$p'
HTTP/1.1 503 Service Unavailable
{"error":{"code":"RATE_UNAVAILABLE","message":"Exchange rates are not available right now"}}

$ curl -s -i 'http://localhost:3000/rates/USD/history?days=7' -H "Authorization: Bearer $TOKEN" | sed -n '1p;$p'
HTTP/1.1 503 Service Unavailable
{"error":{"code":"RATE_UNAVAILABLE","message":"Historical rates are not available right now"}}

Server log of C:
Exchangeator service on port 3000, database /tmp/tx3/exchange.db, rates from nbp
  reachable at http://172.30.0.2:3000
2026-11-29T08:08:33.011Z POST /auth/login 200 73ms 127.0.0.1
rates: nbp failed (fetch failed)
2026-11-29T08:08:33.038Z GET /rates 503 18ms 127.0.0.1
rates history: nbp failed (fetch failed)
2026-11-29T08:08:33.058Z GET /rates/USD/history?days=7 503 13ms 127.0.0.1
