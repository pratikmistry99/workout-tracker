// Pure training helpers shared by views. No React here.
import { getMuscles, MUSCLES } from '../data/workouts.js';

export const ROTATION = ['upper-a', 'lower-a', 'upper-b', 'lower-b'];
const DAY = 86400000;

// A working set is a completed set that isn't a warm-up. Drop sets count:
// taken close to failure they are effective hypertrophy volume.
export const isWorking = (s) => s?.done && s.type !== 'warmup';

// Epley estimate; a single rep is the weight itself.
export function estimate1RM(weight, reps) {
  const w = parseFloat(weight);
  const r = parseInt(reps, 10);
  if (!w || !r) return 0;
  return r <= 1 ? w : Math.round(w * (1 + r / 30));
}

// "6–8" -> [6, 8], "12-15" -> [12, 15], "8" -> [8, 8], "AMRAP" -> null
export function repRange(reps) {
  const nums = String(reps ?? '').match(/\d+/g);
  if (!nums) return null;
  const a = parseInt(nums[0], 10);
  const b = parseInt(nums[nums.length - 1], 10);
  return [Math.min(a, b), Math.max(a, b)];
}
export const topOfRange = (reps) => repRange(reps)?.[1] ?? null;

export const roundTo = (n, step = 5) => Math.round(n / step) * step;

// Workout that follows the most recently finished one in the rotation.
export function nextWorkoutId(history, workoutIds = ROTATION) {
  const last = history.find((h) => workoutIds.includes(h.workoutId));
  if (!last) return workoutIds[0];
  const i = workoutIds.indexOf(last.workoutId);
  return workoutIds[(i + 1) % workoutIds.length];
}

// Double progression: if every working set last time hit the top of the rep
// range at the same weight, add weight. Lower-body lifts jump 10 lb, upper 5.
export function overloadSuggestion(exercise, lastSets, workoutId) {
  const top = topOfRange(exercise.reps);
  if (!top || !lastSets?.length || lastSets.length < exercise.sets) return null;
  const weights = lastSets.map((s) => parseFloat(s.weight));
  if (weights.some((w) => isNaN(w) || w <= 0)) return null;
  const allTop = lastSets.every((s) => parseInt(s.reps, 10) >= top);
  const sameWeight = weights.every((w) => w === weights[0]);
  if (!allTop || !sameWeight) return null;
  const step = workoutId?.startsWith('lower') ? 10 : 5;
  return weights[0] + step;
}

// What to put in the editor for working set `idx` before the user touches it.
export function targetFor(exercise, lastSets, workoutId, idx) {
  const range = repRange(exercise.reps);
  const bump = overloadSuggestion(exercise, lastSets, workoutId);
  if (bump) return { weight: String(bump), reps: String(range?.[0] ?? ''), reason: 'progress' };
  const prev = lastSets?.[idx] || lastSets?.[lastSets.length - 1];
  if (prev) return { weight: String(prev.weight ?? ''), reps: String(prev.reps ?? ''), reason: 'last' };
  return { weight: '', reps: String(range?.[1] ?? ''), reason: 'none' };
}

// Ramp-up sets for a working weight; skipped for light loads.
export function warmupSets(workingWeight) {
  const w = parseFloat(workingWeight);
  if (!w || w < 40) return [];
  const steps = w >= 135 ? [[0.4, 10], [0.6, 6], [0.8, 3]] : [[0.5, 10], [0.75, 5]];
  return steps.map(([pct, reps]) => ({ weight: String(Math.max(5, roundTo(w * pct))), reps: String(reps), done: false, type: 'warmup' }));
}

// Monday 00:00 of the week containing ts.
export function weekStart(ts = Date.now()) {
  const d = new Date(ts);
  const day = (d.getDay() + 6) % 7;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}

function exerciseLookup(session, workouts, exId) {
  const ex = workouts[session.workoutId]?.exercises.find((e) => e.id === exId);
  return ex || { id: exId, name: session.exerciseNames?.[exId] || '', muscles: session.exerciseMuscles?.[exId] };
}

// Working sets per muscle across sessions (primary 1, secondary 0.5).
export function muscleSets(sessions, workouts) {
  const out = Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, 0]));
  for (const s of sessions) {
    for (const [exId, sets] of Object.entries(s.sets || {})) {
      const n = sets.filter(isWorking).length;
      if (!n) continue;
      const muscles = getMuscles(exerciseLookup(s, workouts, exId));
      for (const [m, f] of Object.entries(muscles)) if (m in out) out[m] += n * f;
    }
  }
  return out;
}

export function sessionsInWeek(history, start) {
  return history.filter((h) => h.finishedAt >= start && h.finishedAt < start + 7 * DAY);
}

export function sessionStats(session) {
  let volume = 0;
  let working = 0;
  let rirSum = 0;
  let rirCount = 0;
  for (const sets of Object.values(session.sets || {})) {
    for (const s of sets) {
      if (!isWorking(s)) continue;
      working++;
      volume += (parseFloat(s.weight) || 0) * (parseInt(s.reps, 10) || 0);
      if (s.rir !== undefined && s.rir !== null && s.rir !== '') { rirSum += Number(s.rir); rirCount++; }
    }
  }
  return {
    volume: Math.round(volume),
    working,
    avgRir: rirCount ? Math.round((rirSum / rirCount) * 10) / 10 : null,
    duration: session.finishedAt && session.startedAt ? session.finishedAt - session.startedAt : 0,
  };
}

// Best weight and e1RM per exercise across a list of sessions.
export function bestsByExercise(sessions) {
  const out = {};
  for (const s of sessions) {
    for (const [exId, sets] of Object.entries(s.sets || {})) {
      for (const set of sets) {
        if (!isWorking(set)) continue;
        const w = parseFloat(set.weight) || 0;
        const e = estimate1RM(set.weight, set.reps);
        const b = (out[exId] ||= { weight: 0, e1rm: 0 });
        b.weight = Math.max(b.weight, w);
        b.e1rm = Math.max(b.e1rm, e);
      }
    }
  }
  return out;
}

// PRs set in `session` compared with everything before it.
export function sessionPRs(session, olderSessions, names = {}) {
  const before = bestsByExercise(olderSessions);
  const now = bestsByExercise([session]);
  const prs = [];
  for (const [exId, b] of Object.entries(now)) {
    const prev = before[exId];
    if (!prev) continue; // first time doing it isn't a PR
    const name = names[exId] || session.exerciseNames?.[exId] || 'Exercise';
    if (b.weight > prev.weight) prs.push({ exId, name, kind: 'Weight', value: b.weight, prev: prev.weight });
    else if (b.e1rm > prev.e1rm) prs.push({ exId, name, kind: 'Est. 1RM', value: b.e1rm, prev: prev.e1rm });
  }
  return prs;
}

// One point per session where the exercise was done, oldest first.
export function exerciseSeries(history, exerciseId) {
  const points = [];
  for (const session of history) {
    const sets = (session.sets?.[exerciseId] || []).filter((s) => isWorking(s) && parseFloat(s.weight) > 0);
    if (!sets.length) continue;
    let top = 0;
    let best1RM = 0;
    let volume = 0;
    for (const s of sets) {
      const w = parseFloat(s.weight);
      const r = parseInt(s.reps, 10) || 0;
      top = Math.max(top, w);
      best1RM = Math.max(best1RM, estimate1RM(w, r));
      volume += w * r;
    }
    points.push({
      date: session.finishedAt,
      top,
      e1rm: best1RM,
      volume: Math.round(volume),
      sets: sets.map((s) => ({ weight: s.weight, reps: s.reps, rir: s.rir, type: s.type })),
    });
  }
  return points.reverse();
}

export function computeStreak(history) {
  if (!history.length) return 0;
  let streak = 0;
  let start = weekStart();
  for (let i = 0; i < 104; i++) {
    const has = history.some((h) => h.finishedAt >= start && h.finishedAt < start + 7 * DAY);
    if (has) streak++;
    else if (i > 0) break;
    start -= 7 * DAY;
  }
  return streak;
}

export function formatDuration(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function formatClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

export function formatVolume(v) {
  if (v >= 10000) return `${(v / 1000).toFixed(0)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return String(Math.round(v));
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Late night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
