import React, { useState } from 'react';
import { Play, ChevronRight, Flame, Scale, Plus, AlertCircle, Timer } from 'lucide-react';
import { WORKOUT_COLORS, MUSCLES, getMuscles } from '../data/workouts';
import { muscleSets, sessionsInWeek, weekStart, sessionStats, computeStreak, greeting, formatDuration } from '../lib/training';
import { MuscleTags, Sheet } from './ui';
import { ReadinessCard } from './ReadinessCard';

function estimateMinutes(workout) {
  const secs = workout.exercises.reduce((acc, e) => acc + e.sets * ((e.restTime || 90) + 40), 0);
  return Math.round(secs / 60 / 5) * 5;
}

function workoutMuscles(workout) {
  const out = {};
  workout.exercises.forEach((e) => Object.entries(getMuscles(e)).forEach(([m, f]) => { out[m] = (out[m] || 0) + f * e.sets; }));
  const max = Math.max(...Object.values(out), 1);
  return Object.fromEntries(Object.entries(out).map(([m, v]) => [m, v / max >= 0.5 ? 1 : 0.5]));
}

function Sparkline({ values, width = 96, height = 32 }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * width},${height - 3 - ((v - min) / range) * (height - 6)}`).join(' ');
  return (
    <svg width={width} height={height} aria-hidden>
      <polyline points={pts} fill="none" stroke="#a3e635" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Hero({ id, workout, inProgress, lastDate, onStart }) {
  const colors = WORKOUT_COLORS[id] || {};
  const sets = inProgress ? Object.values(inProgress.sets).flat().filter((s) => s.type !== 'warmup') : [];
  const done = sets.filter((s) => s.done).length;
  const preview = workout.exercises.slice(0, 4);

  return (
    <div className="relative overflow-hidden rounded-[30px] border border-white/[0.09] bg-ink-800 p-5 animate-fadeSlideUp" style={{ animationDelay: '60ms' }}>
      <div className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full blur-3xl opacity-40" style={{ background: colors.hex }} />
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <span className={`text-[11px] font-bold uppercase tracking-[0.18em] ${inProgress ? 'text-lime-400' : colors.text}`}>
            {inProgress ? '● In progress' : 'Up next'}
          </span>
          <span className="text-xs text-zinc-500 flex items-center gap-1">
            <Timer className="w-3.5 h-3.5" /> ~{estimateMinutes(workout)} min
          </span>
        </div>
        <h2 className="font-display text-[64px] leading-[0.85] font-extrabold uppercase tracking-tight text-zinc-50">{workout.name}</h2>
        <div className="text-[15px] text-zinc-400 mt-2">{workout.subtitle}</div>
        <div className="mt-3"><MuscleTags muscles={workoutMuscles(workout)} labels={MUSCLES} max={5} /></div>

        {inProgress ? (
          <div className="mt-5">
            <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
              <span>{done} of {sets.length} sets</span>
              <span>{sets.length ? Math.round((done / sets.length) * 100) : 0}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div className="h-full bg-lime-400 rounded-full" style={{ width: `${sets.length ? (done / sets.length) * 100 : 0}%` }} />
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-1.5">
            {preview.map((e) => (
              <div key={e.id} className="flex items-center justify-between text-sm">
                <span className="text-zinc-300 truncate pr-3">{e.name}</span>
                <span className="font-mono text-xs text-zinc-500 tabular-nums flex-shrink-0">{e.sets}×{e.reps}</span>
              </div>
            ))}
            {workout.exercises.length > 4 && <div className="text-xs text-zinc-600">+{workout.exercises.length - 4} more</div>}
          </div>
        )}

        <button onClick={() => onStart(id)} className="btn-primary w-full h-16 mt-5 text-base uppercase tracking-wider font-bold">
          <Play className="w-5 h-5 fill-black" /> {inProgress ? 'Resume' : 'Start workout'}
        </button>
        {lastDate && !inProgress && <div className="text-center text-xs text-zinc-600 mt-2.5">Last done {lastDate}</div>}
      </div>
    </div>
  );
}

function WeekCard({ history, workouts, onOpen }) {
  const start = weekStart();
  const week = sessionsInWeek(history, start);
  const sets = muscleSets(week, workouts);
  const working = week.reduce((a, s) => a + sessionStats(s).working, 0);
  const streak = computeStreak(history);
  const low = Object.entries(MUSCLES).filter(([m, def]) => sets[m] < def.target[0]).map(([m]) => MUSCLES[m].label);
  const dayIdx = (new Date().getDay() + 6) % 7;

  return (
    <button onClick={onOpen} className="w-full text-left card p-4 active:bg-white/[0.06] transition animate-fadeSlideUp" style={{ animationDelay: '180ms' }}>
      <div className="flex items-center justify-between mb-4">
        <span className="label">This week</span>
        <ChevronRight className="w-4 h-4 text-zinc-600" />
      </div>
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div>
          <div className="num text-[34px] font-bold leading-none">{week.length}</div>
          <div className="text-[11px] text-zinc-500 mt-1">sessions</div>
        </div>
        <div>
          <div className="num text-[34px] font-bold leading-none">{working}</div>
          <div className="text-[11px] text-zinc-500 mt-1">working sets</div>
        </div>
        <div>
          <div className="num text-[34px] font-bold leading-none flex items-center gap-1">
            {streak}<Flame className={`w-5 h-5 ${streak ? 'text-orange-400' : 'text-zinc-700'}`} />
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">week streak</div>
        </div>
      </div>
      <div className="flex gap-1.5 mb-4" aria-label="Days trained this week">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
          const dayStart = start + i * 86400000;
          const s = week.find((h) => h.finishedAt >= dayStart && h.finishedAt < dayStart + 86400000);
          const c = s ? WORKOUT_COLORS[s.workoutId] : null;
          return (
            <div key={i} className="flex-1 text-center">
              <div
                className={`h-8 rounded-lg mb-1 ${s ? '' : 'bg-white/[0.05]'} ${i === dayIdx ? 'ring-1 ring-white/30' : ''}`}
                style={s ? { background: c?.hex || '#a3e635' } : undefined}
              />
              <span className={`text-[10px] font-semibold ${i === dayIdx ? 'text-zinc-200' : 'text-zinc-600'}`}>{d}</span>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        {Object.entries(MUSCLES).map(([m, def]) => {
          const n = sets[m];
          const pct = Math.min(100, (n / def.target[1]) * 100);
          const minPct = (def.target[0] / def.target[1]) * 100;
          return (
            <div key={m}>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400 truncate">{def.label}</span>
                <span className="font-mono tabular-nums text-zinc-500">{n % 1 ? n.toFixed(1) : n}</span>
              </div>
              <div className="relative h-1.5 rounded-full bg-white/[0.06]">
                <div className={`h-full rounded-full ${n >= def.target[0] ? 'bg-lime-400' : 'bg-zinc-500'}`} style={{ width: `${pct}%` }} />
                <div className="absolute top-[-2px] bottom-[-2px] w-px bg-white/40" style={{ left: `${minPct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      {low.length > 0 && week.length > 0 && (
        <div className="flex items-start gap-2 mt-4 text-xs text-zinc-400 bg-white/[0.04] rounded-xl px-3 py-2.5">
          <AlertCircle className="w-4 h-4 text-zinc-500 flex-shrink-0 mt-px" />
          <span>Below target volume: <span className="text-zinc-200">{low.join(', ')}</span></span>
        </div>
      )}
    </button>
  );
}

function BodyweightCard({ entries, onLog }) {
  const [open, setOpen] = useState(false);
  const latest = entries[entries.length - 1];
  const [value, setValue] = useState('');
  const monthAgo = Date.now() - 30 * 86400000;
  const base = entries.find((e) => e.date >= monthAgo);
  const change = latest && base && latest !== base ? Math.round((latest.weight - base.weight) * 10) / 10 : null;

  return (
    <>
      <div className="card p-4 flex items-center gap-4 animate-fadeSlideUp" style={{ animationDelay: '240ms' }}>
        <div className="w-11 h-11 rounded-2xl bg-white/[0.06] flex items-center justify-center flex-shrink-0">
          <Scale className="w-5 h-5 text-zinc-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="label">Bodyweight</div>
          {latest ? (
            <div className="flex items-baseline gap-2">
              <span className="num text-2xl font-bold">{Math.round(latest.weight * 10) / 10}</span>
              <span className="text-xs text-zinc-500">lb</span>
              {change !== null && <span className={`text-xs font-semibold whitespace-nowrap ${change >= 0 ? 'text-lime-400' : 'text-zinc-400'}`}>{change > 0 ? '+' : ''}{change} / 30d</span>}
            </div>
          ) : (
            <div className="text-sm text-zinc-500">Track it to see if you're gaining</div>
          )}
        </div>
        <Sparkline values={entries.slice(-20).map((e) => e.weight)} />
        <button onClick={() => { setValue(latest ? String(Math.round(latest.weight * 10) / 10) : ''); setOpen(true); }} className="icon-btn" aria-label="Log bodyweight">
          <Plus className="w-5 h-5" />
        </button>
      </div>
      {open && (
        <Sheet title="Log bodyweight" onClose={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const w = parseFloat(value);
              if (!w) return;
              onLog(Math.round(w * 10) / 10);
              setOpen(false);
            }}
          >
            <input
              autoFocus
              onFocus={(e) => e.target.select()}
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))}
              placeholder="180"
              aria-label="Bodyweight in pounds"
              className="w-full bg-transparent text-center num text-7xl font-bold outline-none placeholder:text-zinc-700 py-2"
            />
            <div className="text-center text-sm text-zinc-500 mb-5">lb · today</div>
            <button type="submit" disabled={!(parseFloat(value) > 0)} className="btn-primary w-full h-14 text-base uppercase tracking-wider">
              Save
            </button>
          </form>
        </Sheet>
      )}
    </>
  );
}

export function HomeView({ user, active, history, workouts, upNext, bodyweight, onStart, onLogBodyweight, onOpenProgress, onOpenHistory, google, readiness, readinessLoading, onRefreshReadiness, onConnectGoogle }) {
  const activeId = Object.keys(active).find((id) => workouts[id]);
  const heroId = activeId || upNext;
  const others = Object.keys(workouts).filter((id) => id !== heroId);
  const lastOf = (id) => {
    const h = history.find((x) => x.workoutId === id);
    return h ? new Date(h.finishedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : null;
  };
  const firstName = (user?.name || 'Athlete').split(' ')[0];

  return (
    <div className="max-w-lg mx-auto px-4 pb-36">
      <div className="pt-[max(1.25rem,env(safe-area-inset-top))] mb-4 px-1 animate-fadeSlideUp">
        <div className="label mb-1.5">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        <h1 className="font-display text-[34px] leading-[0.95] font-bold uppercase tracking-tight">
          {greeting()}, <span className="text-lime-400">{firstName}</span>
        </h1>
      </div>

      {google?.configured && (
        <div className="mb-3">
          <ReadinessCard google={google} readiness={readiness} loading={readinessLoading} onRefresh={onRefreshReadiness} onConnect={onConnectGoogle} />
        </div>
      )}

      <Hero id={heroId} workout={workouts[heroId]} inProgress={active[heroId]} lastDate={lastOf(heroId)} onStart={onStart} />

      <div className="mt-3 mb-6 grid grid-cols-3 gap-2 animate-fadeSlideUp" style={{ animationDelay: '120ms' }}>
        {others.map((id) => {
          const w = workouts[id];
          const c = WORKOUT_COLORS[id] || {};
          const inProg = !!active[id];
          return (
            <button key={id} onClick={() => onStart(id)} className="card p-3 text-left active:bg-white/[0.07] transition relative overflow-hidden">
              <div className={`w-6 h-1 rounded-full mb-3 ${c.dot}`} />
              <div className="font-display text-xl font-bold uppercase leading-none">{w.name}</div>
              <div className="text-[11px] text-zinc-500 mt-1.5 truncate">{inProg ? <span className="text-lime-400">In progress</span> : lastOf(id) || 'Not yet done'}</div>
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        <WeekCard history={history} workouts={workouts} onOpen={onOpenProgress} />
        <BodyweightCard entries={bodyweight} onLog={onLogBodyweight} />

        {history.length > 0 && (
          <div className="pt-3 animate-fadeSlideUp" style={{ animationDelay: '300ms' }}>
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="label">Recent</span>
              <button onClick={onOpenHistory} className="text-xs text-zinc-500 font-semibold py-1 px-1 active:text-zinc-200">See all</button>
            </div>
            <div className="space-y-1.5">
              {history.slice(0, 3).map((h) => {
                const c = WORKOUT_COLORS[h.workoutId] || {};
                const st = sessionStats(h);
                return (
                  <button key={h.finishedAt} onClick={onOpenHistory} className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/[0.025] active:bg-white/[0.06] text-left">
                    <span className={`w-2 h-2 rounded-full ${c.dot || 'bg-zinc-600'}`} />
                    <span className="text-sm font-semibold text-zinc-200">{workouts[h.workoutId]?.name || 'Workout'}</span>
                    <span className="text-xs text-zinc-500 flex-1 truncate">
                      {new Date(h.finishedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                      {st.duration ? ` · ${formatDuration(st.duration)}` : ''}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-500">{st.working} sets</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
