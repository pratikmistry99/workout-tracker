// Starts Google sign-in. A random state value in a short-lived cookie guards
// the callback against forged requests.
import crypto from 'node:crypto';
import { AUTH_URL, SCOPES, STATE_COOKIE, env, redirectUri, cookie } from '../_lib.js';

export function GET(request) {
  const cfg = env();
  if (!cfg) return Response.redirect(`${new URL(request.url).origin}/?google=error&reason=not_configured`, 302);
  const state = crypto.randomBytes(16).toString('base64url');
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri(request),
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent', // always issue a refresh token
    include_granted_scopes: 'true',
    scope: SCOPES.join(' '),
    state,
  });
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), 'Set-Cookie': cookie(STATE_COOKIE, state, { maxAge: 600 }) },
  });
}
