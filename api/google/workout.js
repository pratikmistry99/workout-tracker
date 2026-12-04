// GET /api/google/workout?start=<ms>&end=<ms>
// Heart rate, calories and any watch-recorded exercise for a workout window.
import { accessTokenFor, listAll, json } from '../_lib.js';
import { summarize } from '../_health.js';

const SIX_HOURS = 6 * 3600 * 1000;
const iso = (t) => new Date(t).toISOString();
const civil = (t) => new Date(t).toISOString().slice(0, 10);

export async function GET(request) {
  const url = new URL(request.url);
  const start = Number(url.searchParams.get('start'));
  const end = Number(url.searchParams.get('end'));
  if (!(start > 0 && end > start && end - start <= SIX_HOURS)) {
    return json({ error: 'bad_range' }, 400);
  }

  const { token, error } = await accessTokenFor(request);
  if (error) return error;

  const hrFilter = `heart_rate.sample_time.physical_time >= "${iso(start)}" AND heart_rate.sample_time.physical_time < "${iso(end)}"`;
  // Exercise sessions only document a civil-time filter, so take a day either
  // side and match the window in code.
  const exFilter = `exercise.interval.civil_start_time >= "${civil(start - 86400000)}" AND exercise.interval.civil_start_time < "${civil(end + 2 * 86400000)}"`;
  const enFilter = `active_energy_burned.interval.start_time >= "${iso(start - 3600000)}" AND active_energy_burned.interval.start_time < "${iso(end)}"`;

  try {
    const [heartRate, exercises, energy] = await Promise.all([
      listAll(token, 'heart-rate', { filter: hrFilter, pageSize: '10000' }),
      listAll(token, 'exercise', { filter: exFilter, pageSize: '25' }, { maxPages: 4 }).catch(() => []),
      listAll(token, 'active-energy-burned', { filter: enFilter, pageSize: '10000' }).catch(() => []),
    ]);
    return json(summarize({ start, end, heartRate, exercises, energy }));
  } catch (e) {
    if (e.status === 401 || e.status === 403) return json({ error: 'reconnect', detail: e.reason }, 401);
    if (e.reason === 'ACCOUNT_NOT_LINKED') return json({ error: 'account_not_linked' }, 400);
    return json({ error: 'google_unavailable', detail: e.message }, 502);
  }
}
