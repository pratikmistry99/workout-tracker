// GET /api/google/heartrate?since=<ms>
// Heart-rate samples recorded since a moment in the last six hours, for the
// live display during a workout. Only as fresh as the watch's last upload.
import { accessTokenFor, listAll, json } from '../_lib.js';
import { hrSamples } from '../_health.js';

const SIX_HOURS = 6 * 3600 * 1000;
const iso = (t) => new Date(t).toISOString();

export async function GET(request) {
  const since = Number(new URL(request.url).searchParams.get('since'));
  const now = Date.now();
  if (!(since > now - SIX_HOURS && since < now)) return json({ error: 'bad_range' }, 400);

  const { token, error } = await accessTokenFor(request);
  if (error) return error;

  const filter = `heart_rate.sample_time.physical_time >= "${iso(since)}" AND heart_rate.sample_time.physical_time < "${iso(now + 60000)}"`;
  try {
    const points = await listAll(token, 'heart-rate', { filter, pageSize: '10000' }, { maxPages: 3 });
    return json({ samples: hrSamples(points), fetchedAt: now });
  } catch (e) {
    if (e.status === 401 || e.status === 403) return json({ error: 'reconnect', detail: e.reason }, 401);
    if (e.reason === 'ACCOUNT_NOT_LINKED') return json({ error: 'account_not_linked' }, 400);
    return json({ error: 'google_unavailable', detail: e.message }, 502);
  }
}
