// Reports whether a working Google Health connection exists. Refreshing the
// token is the real check: testing-mode tokens expire after 7 days.
import { env, readCookie, TOKEN_COOKIE, json, accessTokenFor } from '../_lib.js';

export async function GET(request) {
  if (!env()) return json({ configured: false, connected: false });
  if (!readCookie(request, TOKEN_COOKIE)) return json({ configured: true, connected: false });
  const { error } = await accessTokenFor(request);
  if (error) {
    const body = await error.clone().json();
    return json({ configured: true, connected: false, reason: body.error }, 200, Object.fromEntries(
      error.headers.get('set-cookie') ? [['Set-Cookie', error.headers.get('set-cookie')]] : []
    ));
  }
  return json({ configured: true, connected: true });
}
