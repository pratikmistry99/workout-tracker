// Google redirects here after consent. Exchanges the code for tokens, checks
// the account is linked to Google Health, and stores the sealed refresh token.
import { TOKEN_URL, API, STATE_COOKIE, TOKEN_COOKIE, env, redirectUri, readCookie, cookie, clearCookie, seal } from '../_lib.js';

const SIX_MONTHS = 60 * 60 * 24 * 180;

function back(request, params, cookies = []) {
  const h = new Headers({ Location: `${new URL(request.url).origin}/?${new URLSearchParams(params)}` });
  cookies.forEach((c) => h.append('Set-Cookie', c));
  h.append('Set-Cookie', clearCookie(STATE_COOKIE));
  return new Response(null, { status: 302, headers: h });
}

export async function GET(request) {
  const cfg = env();
  if (!cfg) return back(request, { google: 'error', reason: 'not_configured' });

  const url = new URL(request.url);
  if (url.searchParams.get('error')) return back(request, { google: 'error', reason: url.searchParams.get('error') });
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state || state !== readCookie(request, STATE_COOKIE)) {
    return back(request, { google: 'error', reason: 'state_mismatch' });
  }

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: redirectUri(request),
      grant_type: 'authorization_code',
    }),
  });
  const tokens = await res.json().catch(() => ({}));
  if (!res.ok || !tokens.refresh_token) {
    return back(request, { google: 'error', reason: tokens.error || 'no_refresh_token' });
  }

  // Google Health returns ACCOUNT_NOT_LINKED until the account is set up in the app.
  const id = await fetch(`${API}/identity`, { headers: { Authorization: `Bearer ${tokens.access_token}`, Accept: 'application/json' } });
  if (!id.ok) {
    const body = await id.json().catch(() => ({}));
    const reason = JSON.stringify(body).includes('ACCOUNT_NOT_LINKED') ? 'account_not_linked' : `identity_${id.status}`;
    return back(request, { google: 'error', reason });
  }

  return back(request, { google: 'connected' }, [cookie(TOKEN_COOKIE, seal(tokens.refresh_token, cfg.secret), { maxAge: SIX_MONTHS })]);
}
