// Revokes the Google grant and forgets the token.
import { REVOKE_URL, TOKEN_COOKIE, env, readCookie, unseal, clearCookie, json } from '../_lib.js';

export async function POST(request) {
  const cfg = env();
  const sealed = readCookie(request, TOKEN_COOKIE);
  const refresh = cfg && sealed && unseal(sealed, cfg.secret);
  if (refresh) {
    await fetch(REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: refresh }),
    }).catch(() => {});
  }
  return json({ connected: false }, 200, { 'Set-Cookie': clearCookie(TOKEN_COOKIE) });
}
