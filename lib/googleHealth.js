// Client for the /api/google/* functions. Credentials stay server-side in an
// HttpOnly cookie; the browser only sees summaries.

async function call(path, opts) {
  try {
    const res = await fetch(path, { credentials: 'same-origin', ...opts });
    const body = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, ...body } : { ok: false, error: body.error || `http_${res.status}` };
  } catch {
    return { ok: false, error: 'offline' };
  }
}

export const googleStatus = () => call('/api/google/status');
export const googleDisconnect = () => call('/api/google/disconnect', { method: 'POST' });
export const googleConnect = () => { window.location.href = '/api/google/connect'; };

// Pads the window a little: watches often start/stop recording a moment
// before or after the app does.
export function fetchWorkoutHealth(startedAt, finishedAt) {
  const start = startedAt - 2 * 60000;
  const end = finishedAt + 2 * 60000;
  return call(`/api/google/workout?start=${start}&end=${end}`);
}

export const ERROR_TEXT = {
  reconnect: 'Google sign-in expired. Reconnect in More.',
  not_connected: 'Google Health is not connected.',
  not_configured: 'Google Health is not set up on the server yet.',
  account_not_linked: 'Open the Google Health app once to finish setting up your account.',
  offline: "You're offline. Try again when you have signal.",
  google_unavailable: 'Google Health did not respond. Try again shortly.',
  access_denied: 'Permission was not granted.',
  state_mismatch: 'Sign-in expired. Please try again.',
};

const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const READY_KEY = 'workout-readiness-v1';
export function cachedReadiness() {
  try {
    const c = JSON.parse(localStorage.getItem(READY_KEY));
    return c?.date === localDate() ? c : null;
  } catch {
    return null;
  }
}

// Today's estimated readiness; cached for 30 minutes per day.
export async function fetchReadiness({ force = false } = {}) {
  const cached = cachedReadiness();
  if (!force && cached && Date.now() - cached.fetchedAt < 30 * 60000) return { ok: true, ...cached };
  const r = await call(`/api/google/readiness?today=${localDate()}`);
  if (r.ok) localStorage.setItem(READY_KEY, JSON.stringify({ ...r, date: localDate() }));
  return r;
}

// Heart-rate samples ([[ms, bpm]]) uploaded since `since`.
export const fetchHeartRate = (since) => call(`/api/google/heartrate?since=${Math.round(since)}`);
