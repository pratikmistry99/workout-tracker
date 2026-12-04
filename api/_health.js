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
