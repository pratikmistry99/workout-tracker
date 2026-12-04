import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronRight as Go, Trash2 } from 'lucide-react';
import { MUSCLES, WORKOUT_COLORS } from '../data/workouts';
import { muscleSets, sessionsInWeek, weekStart, sessionStats, exerciseSeries } from '../lib/training';
import { PageHeader } from './ui';
import { ProgressChart } from './ProgressChart';

const WEEK = 7 * 86400000;
const TABS = [['muscles', 'Muscles'], ['lifts', 'Lifts'], ['body', 'Body']];

function statusOf(n, [lo, hi]) {
  if (n < lo) return { label: 'Low', cls: 'text-zinc-400' };
  if (n > hi) return { label: 'High', cls: 'text-orange-300' };
  return { label: 'On target', cls: 'text-lime-400' };
}

function WeeklySetsChart({ history, weeks = 8 }) {
  const thisWeek = weekStart();
  const data = Array.from({ length: weeks }, (_, i) => {
    const start = thisWeek - (weeks - 1 - i) * WEEK;
    const sets = sessionsInWeek(history, start).reduce((a, s) => a + sessionStats(s).working, 0);
    return { start, sets };
  });
  const [sel, setSel] = useState(weeks - 1);
  const max = Math.max(10, ...data.map((d) => d.sets));
  const d = data[sel];

  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between mb-3">
        <span className="label">Working sets per week</span>
        <span className="text-xs text-zinc-400">
          <span className="num text-lg font-bold text-zinc-100">{d.sets}</span> · wk of {new Date(d.start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </span>
      </div>
      <div className="flex items-end gap-1.5 h-28" role="group" aria-label="Working sets per week, last 8 weeks">
        {data.map((w, i) => (
          <button
            key={w.start}
            onClick={() => setSel(i)}
            onPointerEnter={() => setSel(i)}
            aria-label={`Week of ${new Date(w.start).toLocaleDateString()}: ${w.sets} sets`}
            aria-pressed={sel === i}
            className="flex-1 h-full flex flex-col justify-end group"
          >
            <div
              className={`w-full rounded-t-[4px] transition ${sel === i ? 'bg-lime-400' : 'bg-lime-400/35 group-active:bg-lime-400/60'}`}
              style={{ height: `${Math.max(2, (w.sets / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-zinc-600 mt-1.5 font-mono">
        <span>{weeks}w ago</span><span>this week</span>
      </div>
    </div>
  );
}

function MusclesTab({ history, workouts }) {
  const [offset, setOffset] = useState(0);
  const start = weekStart() - offset * WEEK;
  const week = sessionsInWeek(history, start);
  const sets = muscleSets(week, workouts);
  const stats = week.map(sessionStats);
  const working = stats.reduce((a, s) => a + s.working, 0);
  const rirs = stats.filter((s) => s.avgRir !== null);
  const avgRir = rirs.length ? Math.round((rirs.reduce((a, s) => a + s.avgRir, 0) / rirs.length) * 10) / 10 : null;
  const scaleMax = Math.max(24, ...Object.values(sets));
  const label = offset === 0 ? 'This week' : offset === 1 ? 'Last week' : `Week of ${new Date(start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;

  return (
    <div className="space-y-3">
      <div className="card p-4">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setOffset(offset + 1)} className="icon-btn h-9 w-9" aria-label="Previous week"><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-sm font-semibold">{label}</span>
          <button onClick={() => setOffset(Math.max(0, offset - 1))} disabled={offset === 0} className="icon-btn h-9 w-9" aria-label="Next week"><ChevronRight className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-3 gap-3 mb-5 text-center">
          <div><div className="num text-3xl font-bold">{week.length}</div><div className="text-[11px] text-zinc-500">sessions</div></div>
          <div><div className="num text-3xl font-bold">{working}</div><div className="text-[11px] text-zinc-500">working sets</div></div>
          <div><div className="num text-3xl font-bold">{avgRir ?? '—'}</div><div className="text-[11px] text-zinc-500">avg RIR</div></div>
        </div>

        <div className="space-y-3.5">
          {Object.entries(MUSCLES).map(([m, def]) => {
            const n = sets[m];
            const st = statusOf(n, def.target);
            return (
              <div key={m}>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-sm text-zinc-200">{def.label}</span>
                  <span className="text-xs">
                    <span className="font-mono tabular-nums text-zinc-100 font-semibold">{n % 1 ? n.toFixed(1) : n}</span>
                    <span className="text-zinc-600"> / {def.target[0]}–{def.target[1]}</span>
                    <span className={`ml-2 font-semibold ${st.cls}`}>{st.label}</span>
                  </span>
                </div>
                <div className="relative h-3 rounded-full bg-white/[0.05]">
                  <div
                    className="absolute inset-y-0 bg-white/[0.08] border-x border-white/20"
                    style={{ left: `${(def.target[0] / scaleMax) * 100}%`, width: `${((def.target[1] - def.target[0]) / scaleMax) * 100}%` }}
                    aria-hidden
                  />
                  <div className={`relative h-full rounded-full ${n >= def.target[0] ? 'bg-lime-400' : 'bg-zinc-400'}`} style={{ width: `${Math.min(100, (n / scaleMax) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-zinc-600 mt-4 leading-relaxed">
          Shaded band = weekly target. Primary muscles count a full set, secondary muscles half. Warm-ups don't count.
        </p>
      </div>
      <WeeklySetsChart history={history} />
    </div>
  );
}

function Spark({ values }) {
  if (values.length < 2) return <div className="w-16" />;
  const min = Math.min(...values), max = Math.max(...values), r = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 64},${22 - ((v - min) / r) * 18}`).join(' ');
  return <svg width="64" height="24" aria-hidden><polyline points={pts} fill="none" stroke="#a3e635" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function LiftsTab({ history, workouts, onOpenExercise }) {
  const groups = useMemo(() => Object.entries(workouts).map(([wid, w]) => ({
    wid, w,
    items: w.exercises.map((ex) => ({ ex, series: exerciseSeries(history, ex.id) })).filter((x) => x.series.length),
  })).filter((g) => g.items.length), [history, workouts]);

  if (!groups.length) return <div className="text-zinc-500 text-center py-16">Log a few workouts to see your lifts here.</div>;

  return (
    <div className="space-y-6">
      {groups.map(({ wid, w, items }) => (
        <div key={wid}>
          <div className="flex items-center gap-2 mb-2 px-1">
            <span className="w-2 h-2 rounded-full" style={{ background: WORKOUT_COLORS[wid]?.hex }} />
            <span className="label">{w.name}</span>
          </div>
          <div className="space-y-1.5">
            {items.map(({ ex, series }) => {
              const best = Math.max(...series.map((p) => p.e1rm));
              const first = series[0].e1rm, last = series[series.length - 1].e1rm;
              const delta = last - first;
              return (
                <button key={ex.id} onClick={() => onOpenExercise(ex.id)} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.05] active:bg-white/[0.07] text-left">
                  <div className="flex-1 min-w-0">
                    <div className="text-[15px] font-medium text-zinc-100 truncate">{ex.name}</div>
                    <div className="text-xs text-zinc-500 mt-0.5">
                      1RM <span className="text-zinc-300 font-mono">{best}</span>
                      {series.length > 1 && <span className={delta > 0 ? 'text-lime-400' : 'text-zinc-500'}> · {delta > 0 ? '+' : ''}{delta}</span>}
                      <span> · {series.length} sessions</span>
                    </div>
                  </div>
                  <Spark values={series.slice(-10).map((p) => p.top)} />
                  <Go className="w-4 h-4 text-zinc-600" />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function BodyTab({ entries, onDelete }) {
  const points = entries.map((e) => ({ date: e.date, weight: e.weight }));
  return (
    <div className="space-y-3">
      <div className="card p-4">
        <div className="label mb-3">Bodyweight · lb</div>
        {points.length >= 2 ? (
          <ProgressChart points={points} series={[{ key: 'weight', label: 'Bodyweight', color: '#a3e635' }]} unit=" lb" />
        ) : (
          <div className="text-sm text-zinc-500 py-10 text-center">Log your weight from Today a couple of times to see the trend. For lean gains aim for roughly +0.25–0.5% bodyweight per week.</div>
        )}
      </div>
      {entries.length > 0 && (
        <div className="space-y-1">
          {[...entries].reverse().map((e) => (
            <div key={e.date} className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white/[0.025]">
              <span className="text-sm text-zinc-400 flex-1">{new Date(e.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
              <span className="num text-xl font-bold">{Math.round(e.weight * 10) / 10}</span>
              <button onClick={() => onDelete(e.date)} aria-label="Delete entry" className="p-2 -mr-2 text-zinc-600 active:text-red-400"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProgressView({ history, workouts, bodyweight, tab, onTab, onOpenExercise, onDeleteBodyweight }) {
  return (
    <div className="max-w-lg mx-auto px-4 pb-36">
      <div className="px-1"><PageHeader title="Progress" /></div>
      <div className="flex p-1 rounded-2xl bg-white/[0.04] border border-white/[0.05] mb-4" role="tablist">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => onTab(key)}
            className={`flex-1 h-10 rounded-xl text-sm font-semibold transition ${tab === key ? 'bg-white text-black' : 'text-zinc-400 active:text-zinc-200'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div key={tab} className="animate-viewEnter">
        {tab === 'muscles' && <MusclesTab history={history} workouts={workouts} />}
        {tab === 'lifts' && <LiftsTab history={history} workouts={workouts} onOpenExercise={onOpenExercise} />}
        {tab === 'body' && <BodyTab entries={bodyweight} onDelete={onDeleteBodyweight} />}
      </div>
    </div>
  );
}
