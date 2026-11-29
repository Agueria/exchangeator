import { request } from './client';

// Login (F2): { token, expiresAt }. Sent without a token.
export function login(email, password) {
  return request('POST', '/auth/login', { email, password }, { auth: false });
}

// Logout (F3): deletes the token on the server.
export function logout() {
  return request('POST', '/auth/logout');
}

// Read path (F9)
export function getWallet() {
  return request('GET', '/wallet');
}

// Write path (F4). The same requestId must be used if the request is repeated (N6).
export function fundWallet(requestId, amount) {
  return request('POST', '/wallet/fund', { requestId, amount });
}

// Current NBP table C rates (F5), fetched and cached by the service.
export function getRates() {
  return request('GET', '/rates');
}
