// GET /api/google/readiness?today=YYYY-MM-DD   (the phone's local date)
// Estimated readiness from HRV, resting heart rate and sleep vs a 30-day baseline.
import { accessTokenFor, listAll, json } from '../_lib.js';
import { computeReadiness } from '../_health.js';

const shift = (date, days) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export async function GET(request) {
  const today = new URL(request.url).searchParams.get('today');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today || '')) return json({ error: 'bad_date' }, 400);

  const { token, error } = await accessTokenFor(request);
  if (error) return error;

  const from = shift(today, -31);
  const to = shift(today, 1);
  const daily = (type) => `${type}.date >= "${from}" AND ${type}.date < "${to}"`;
  let missingSleepScope = false;

  try {
    const [hrv, rhr, sleep] = await Promise.all([
      listAll(token, 'daily-heart-rate-variability', { filter: daily('daily_heart_rate_variability'), pageSize: '100' }),
      listAll(token, 'daily-resting-heart-rate', { filter: daily('daily_resting_heart_rate'), pageSize: '100' }),
      listAll(token, 'sleep', { filter: `sleep.interval.civil_end_time >= "${from}" AND sleep.interval.civil_end_time < "${to}"`, pageSize: '25' }, { maxPages: 3 })
        .catch((e) => {
          // Connections made before sleep access was added lack the scope.
          if (e.status === 403) missingSleepScope = true;
          return [];
        }),
    ]);
    return json({ ...computeReadiness({ today, hrv, rhr, sleep }), missingSleepScope, fetchedAt: Date.now() });
  } catch (e) {
    if (e.status === 401 || e.status === 403) return json({ error: 'reconnect', detail: e.reason }, 401);
    if (e.reason === 'ACCOUNT_NOT_LINKED') return json({ error: 'account_not_linked' }, 400);
    return json({ error: 'google_unavailable', detail: e.message }, 502);
  }
}
