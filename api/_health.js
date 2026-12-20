// Turns raw Google Health data points into a compact summary for one workout
// window. Pure function, so it can be tested without network access.

const seconds = (d) => (d ? parseFloat(String(d)) || 0 : 0); // "3.5s" -> 3.5
const ms = (iso) => (iso ? Date.parse(iso) : NaN);

export function summarize({ start, end, heartRate = [], exercises = [], energy = [] }) {
  // Heart rate samples inside the workout.
  const samples = heartRate
    .map((p) => ({ t: ms(p.heartRate?.sampleTime?.physicalTime), bpm: parseInt(p.heartRate?.beatsPerMinute, 10) }))
    .filter((s) => s.t >= start && s.t <= end && s.bpm > 0)
    .sort((a, b) => a.t - b.t);

  let hr = null;
  if (samples.length) {
    const bpms = samples.map((s) => s.bpm);
    // Downsample to one point per minute (average) for a light chart payload.
    const buckets = new Map();
    for (const s of samples) {
      const k = Math.floor((s.t - start) / 60000);
      const b = buckets.get(k) || { sum: 0, n: 0 };
      b.sum += s.bpm;
      b.n += 1;
      buckets.set(k, b);
    }
    hr = {
      avg: Math.round(bpms.reduce((a, b) => a + b, 0) / bpms.length),
      max: Math.max(...bpms),
      min: Math.min(...bpms),
      samples: samples.length,
      series: [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([m, b]) => [m, Math.round(b.sum / b.n)]),
    };
  }

  // The watch-recorded exercise session that overlaps the workout the most.
  let best = null;
  let bestOverlap = 0;
  for (const p of exercises) {
    const e = p.exercise;
    const s = ms(e?.interval?.startTime);
    const f = ms(e?.interval?.endTime);
    if (!(s < f)) continue;
    const overlap = Math.min(f, end) - Math.max(s, start);
    if (overlap > bestOverlap) { bestOverlap = overlap; best = { e, s, f }; }
  }
  let exercise = null;
  if (best) {
    const m = best.e.metricsSummary || {};
    const z = m.heartRateZoneDurations || {};
    exercise = {
      type: best.e.exerciseType || 'OTHER',
      name: best.e.displayName || null,
      start: best.s,
      end: best.f,
      activeSeconds: seconds(best.e.activeDuration) || Math.round((best.f - best.s) / 1000),
      calories: m.caloriesKcal != null ? Math.round(m.caloriesKcal) : null,
      avgHr: m.averageHeartRateBeatsPerMinute ? parseInt(m.averageHeartRateBeatsPerMinute, 10) : null,
      zones: {
        light: seconds(z.lightTime),
        moderate: seconds(z.moderateTime),
        vigorous: seconds(z.vigorousTime),
        peak: seconds(z.peakTime),
      },
      activeZoneMinutes: m.activeZoneMinutes != null ? Number(m.activeZoneMinutes) : null,
    };
  }

  // Calories: the watch session's own figure, else active energy in the window.
  let calories = exercise?.calories ?? null;
  if (calories == null && energy.length) {
    let kcal = 0;
    for (const p of energy) {
      const a = p.activeEnergyBurned;
      const s = ms(a?.interval?.startTime);
      const f = ms(a?.interval?.endTime) || s;
      if (!(s < end && f > start)) continue;
      // Count only the part of each interval that falls inside the workout.
      const frac = f > s ? (Math.min(f, end) - Math.max(s, start)) / (f - s) : 1;
      kcal += (Number(a.kcal) || 0) * frac;
    }
    calories = kcal > 0 ? Math.round(kcal) : null;
  }

  return {
    synced: !!(hr || exercise),
    fetchedAt: Date.now(),
    heartRate: hr,
    exercise,
    calories,
  };
}

// ---------------------------------------------------------------------------
// Readiness. The Google Health API has no readiness score, so this estimates
// one the way readiness scores generally work: compare last night's HRV,
// resting heart rate and sleep with the user's own recent baseline.

const ymd = (d) => {
  if (!d) return null;
  if (typeof d === 'string') return d.slice(0, 10);
  if (d.year) return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
  return null;
};

// Local calendar date a sleep ended on, using the recorded UTC offset.
function sleepDate(sl) {
  const civil = ymd(sl?.interval?.civilEndTime?.date || sl?.interval?.civilEndTime);
  if (civil) return civil;
  const end = ms(sl?.interval?.endTime);
  if (!end) return null;
  return new Date(end + seconds(sl.interval.endUtcOffset) * 1000).toISOString().slice(0, 10);
}

function stats(values) {
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  return { mean, sd };
}

// z-score of today against prior days, with a floor on spread so tiny
// day-to-day noise doesn't swing the score. Needs a few days of history.
function component(byDate, today, { minSd, invert = false }) {
  const todayVal = byDate[today];
  const prior = Object.entries(byDate).filter(([d]) => d < today).map(([, v]) => v);
  if (todayVal == null || prior.length < 4) return { today: todayVal ?? null, baseline: prior.length ? stats(prior).mean : null, z: null, days: prior.length };
  const { mean, sd } = stats(prior);
  let z = (todayVal - mean) / Math.max(sd, minSd);
  if (invert) z = -z;
  return { today: todayVal, baseline: mean, z: Math.max(-3, Math.min(3, z)), days: prior.length };
}

export function computeReadiness({ today, hrv = [], rhr = [], sleep = [] }) {
  const hrvBy = {};
  for (const p of hrv) {
    const d = ymd(p.dailyHeartRateVariability?.date);
    const v = Number(p.dailyHeartRateVariability?.averageHeartRateVariabilityMilliseconds);
    if (d && v > 0) hrvBy[d] = v;
  }
  const rhrBy = {};
  for (const p of rhr) {
    const d = ymd(p.dailyRestingHeartRate?.date);
    const v = parseInt(p.dailyRestingHeartRate?.beatsPerMinute, 10);
    if (d && v > 0) rhrBy[d] = v;
  }
  const sleepBy = {};
  for (const p of sleep) {
    const sl = p.sleep;
    const d = sleepDate(sl);
    const mins = Number(sl?.summary?.minutesAsleep ?? sl?.minutesAsleep);
    if (!d || !(mins > 0)) continue;
    const main = !!sl?.metadata?.mainSleep;
    // Keep the night's main sleep; otherwise the longest. Naps never replace it.
    const prev = sleepBy[d];
    if (!prev || (main && !prev.main) || (main === prev.main && mins > prev.mins)) sleepBy[d] = { mins, main };
  }
  for (const d of Object.keys(sleepBy)) sleepBy[d] = sleepBy[d].mins;

  const parts = {
    hrv: component(hrvBy, today, { minSd: 3 }),
    rhr: component(rhrBy, today, { minSd: 1.5, invert: true }),
    sleep: component(sleepBy, today, { minSd: 30 }),
  };
  // Short sleep counts against you even if it's "normal" for you.
  if (parts.sleep.today != null) {
    const abs = (parts.sleep.today - 450) / 60; // vs 7.5h, per hour
    parts.sleep.z = parts.sleep.z == null ? Math.max(-3, Math.min(1.5, abs)) : (parts.sleep.z + Math.max(-3, Math.min(1.5, abs))) / 2;
  }

  const weights = { hrv: 0.45, rhr: 0.3, sleep: 0.25 };
  let wsum = 0;
  let zsum = 0;
  for (const [k, w] of Object.entries(weights)) {
    if (parts[k].z != null) { wsum += w; zsum += w * parts[k].z; }
  }
  if (!wsum) {
    const days = Math.max(parts.hrv.days, parts.rhr.days, parts.sleep.days);
    return { date: today, score: null, level: null, reason: days < 4 ? 'building_baseline' : 'no_data_today', parts };
  }
  const z = zsum / wsum;
  // A typical day lands around 70; each standard deviation moves ~15 points.
  const score = Math.round(Math.max(1, Math.min(99, 70 + 15 * z)));
  const level = score >= 70 ? 'high' : score >= 45 ? 'moderate' : 'low';
  return { date: today, score, level, confidence: Math.round((wsum / 1) * 100), parts };
}

// Raw heart-rate data points -> [[ms, bpm], ...] sorted by time.
export function hrSamples(points = []) {
  return points
    .map((p) => [ms(p.heartRate?.sampleTime?.physicalTime), parseInt(p.heartRate?.beatsPerMinute, 10)])
    .filter(([t, bpm]) => t > 0 && bpm > 0)
    .sort((a, b) => a[0] - b[0]);
}
