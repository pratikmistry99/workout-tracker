// Shared helpers for the Google Health functions. Files starting with "_" in
// /api are not deployed as routes.
//
// No database: the user's Google refresh token is encrypted with TOKEN_SECRET
// (AES-256-GCM) and kept in an HttpOnly cookie that only these functions read.
import crypto from 'node:crypto';

export const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
export const API = 'https://health.googleapis.com/v4/users/me';
export const SCOPES = [
  'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly',
  'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
  'https://www.googleapis.com/auth/googlehealth.sleep.readonly',
];
export const TOKEN_COOKIE = 'gh_rt';
export const STATE_COOKIE = 'gh_state';

export function env() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, TOKEN_SECRET } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !TOKEN_SECRET) return null;
  return { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, secret: TOKEN_SECRET };
}

export const redirectUri = (request) => `${new URL(request.url).origin}/api/google/callback`;

// ---- encryption ----
const keyFrom = (secret) => crypto.createHash('sha256').update(secret).digest();

export function seal(text, secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString('base64url')).join('.');
}

export function unseal(token, secret) {
  try {
    const [iv, tag, body] = token.split('.').map((p) => Buffer.from(p, 'base64url'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', keyFrom(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

// ---- cookies ----
export function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

export function cookie(name, value, { maxAge, path = '/api/google' } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, 'HttpOnly', 'Secure', 'SameSite=Lax'];
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  return parts.join('; ');
}

export const clearCookie = (name, path) => cookie(name, '', { maxAge: 0, path });

export function json(body, status = 200, headers = {}) {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  for (const [k, v] of Object.entries(headers)) {
    for (const val of [].concat(v)) h.append(k, val);
  }
  return new Response(JSON.stringify(body), { status, headers: h });
}

// ---- OAuth ----
export async function refreshAccessToken(refreshToken, cfg) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error_description || body.error || 'Token refresh failed');
    err.reconnect = body.error === 'invalid_grant'; // expired (7 days in testing mode) or revoked
    throw err;
  }
  return body.access_token;
}

// Access token for this request from the cookie, or a Response to return.
export async function accessTokenFor(request) {
  const cfg = env();
  if (!cfg) return { error: json({ error: 'not_configured' }, 503) };
  const sealed = readCookie(request, TOKEN_COOKIE);
  const refresh = sealed && unseal(sealed, cfg.secret);
  if (!refresh) return { error: json({ error: 'not_connected' }, 401) };
  try {
    return { token: await refreshAccessToken(refresh, cfg), refresh, cfg };
  } catch (e) {
    if (e.reconnect) {
      return { error: json({ error: 'reconnect' }, 401, { 'Set-Cookie': clearCookie(TOKEN_COOKIE) }) };
    }
    return { error: json({ error: 'google_unavailable', detail: e.message }, 502) };
  }
}

// GET a Health API list endpoint, following pagination.
export async function listAll(token, dataType, params, { maxPages = 10 } = {}) {
  const points = [];
  let pageToken;
  for (let i = 0; i < maxPages; i++) {
    const qs = new URLSearchParams({ ...params, ...(pageToken ? { pageToken } : {}) });
    const res = await fetch(`${API}/dataTypes/${dataType}/dataPoints?${qs}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(body.error?.message || `Health API ${res.status}`);
      err.status = res.status;
      err.reason = body.error?.details?.find?.((d) => d.reason)?.reason || body.error?.status;
      throw err;
    }
    points.push(...(body.dataPoints || []));
    pageToken = body.nextPageToken;
    if (!pageToken) break;
  }
  return points;
}
