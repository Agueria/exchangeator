# Mobile client

Expo (React Native, SDK 58), JavaScript. Runs on a phone through the **Expo Go**
app; no Android Studio is needed.

## Start

1. Start the web service first (see [server/README.md](../server/README.md)) and
   note the address it prints, for example `http://192.168.1.11:3000`.
2. Copy `.env.example` to `.env` and put that address in `EXPO_PUBLIC_API_URL`.
3. Install and start:

```
cd mobile
npm install
npx expo start
```

4. Scan the QR code with Expo Go (Android) or the camera app (iPhone).

The phone and the laptop must be on the **same Wi-Fi**. If the university
network blocks traffic between devices, use the phone's hotspot for the laptop.
On Windows, allow Node.js through the firewall for private networks when asked;
otherwise the phone cannot reach port 3000.

After changing `.env`, restart `npx expo start` so the new address is used.

## What works (Labs 06-08, milestone M2)

| Screen | Request | States shown |
|---|---|---|
| Log in | `POST /auth/login` (no token) | sending, wrong email or password, no connection; demo account shown under the form |
| Wallet | `GET /wallet` (token) | loading, balances with the time confirmed by the server, error with "Try again", pull to refresh |
| Add PLN | `POST /wallet/fund` (token, with a `requestId`) | sending, added, input error under the field, no connection, no answer within 10 s |
| Rates | `GET /rates` (token) | loading, NBP table C bid/ask with table number and effective date, "may be out of date" when the server serves a stale cache, error with "Try again" |

- Demo account: `test@exchangeator.local` / `test1234` (created by the service on first start).
- After login every request carries `Authorization: Bearer <token>`. If the service
  answers `401` (token missing or expired) the app forgets the token and shows the
  login screen with "Session ended". "Log out" in the header calls `POST /auth/logout`.
- The token is kept in memory only: closing the app logs the user out (known gap for M2).
- The app never calls NBP itself; the service fetches and caches the rates.
- A tap only sends the request; the screen shows the result the service confirmed.
- A validation error (wrong amount) and a network problem (no connection, timeout)
  are shown differently.
- Every request is cancelled after 10 seconds (N2).
- If the answer did not arrive, a retry of the same amount reuses the same
  `requestId`, so the money cannot be added twice (N6). The full recovery flow
  ("Status unknown - checking") comes in Lab 10.

## Folder structure

```
App.js                  header with log out, login gate, three tabs, shared wallet state
src/config.js           service address and timeout
src/api/client.js       fetch with timeout, error kinds (network, timeout, validation, server)
src/api/session.js      session token in memory, 401 -> back to login
src/api/endpoints.js    login, logout, getWallet, fundWallet, getRates
src/screens/            LoginScreen, WalletScreen, FundScreen, RatesScreen
src/components/         Notice (coloured message box)
```
