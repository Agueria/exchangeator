// Holds the session token from POST /auth/login while the app runs.
// Kept in memory only for M2: closing the app logs the user out
// (secure storage on the device is planned together with the offline cache).

let session = null; // { token, expiresAt, email }
let onExpired = () => {};

export function setSession(value) {
  session = value;
}

export function getToken() {
  return session ? session.token : null;
}

export function clearSession() {
  session = null;
}

/** App.js registers what happens when the service answers 401 (back to the login screen). */
export function setOnExpired(fn) {
  onExpired = fn;
}

export function notifyExpired() {
  session = null;
  onExpired();
}
