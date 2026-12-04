import React, { useMemo, useState } from 'react';
import { PageHeader } from './ui';
import { exerciseSeries } from '../lib/training';
import { ProgressChart } from './ProgressChart';

const RANGES = [
  { key: '1m', label: '1M', days: 30 },
  { key: '3m', label: '3M', days: 90 },
  { key: 'all', label: 'All', days: null },
];

function findName(exerciseId, workouts, history) {
  for (const w of Object.values(workouts)) {
    const ex = w.exercises.find((e) => e.id === exerciseId);
    if (ex) return ex.name;
  }
  return history.find((h) => h.exerciseNames?.[exerciseId])?.exerciseNames[exerciseId] || 'Exercise';
}

function Stat({ label, value, sub }) {
  return (
    <div className="card px-3.5 py-3">
      <div className="num text-3xl font-bold text-zinc-100 leading-none">{value}</div>
      <div className="text-[11px] uppercase tracking-widest text-zinc-500 mt-0.5 font-medium">{label}</div>
      {sub && <div className="text-[11px] text-zinc-500 font-mono tabular-nums mt-0.5">{sub}</div>}
    </div>
  );
}

export function ExerciseProgress({ exerciseId, history, workouts, onBack }) {
  const [range, setRange] = useState('all');
  const all = useMemo(() => exerciseSeries(history, exerciseId), [history, exerciseId]);
  const name = findName(exerciseId, workouts, history);

  const days = RANGES.find((r) => r.key === range).days;
  const points = days ? all.filter((p) => p.date >= Date.now() - days * 86400000) : all;

  const bestTop = Math.max(0, ...points.map((p) => p.top));
  const best1RM = Math.max(0, ...points.map((p) => p.e1rm));
  const change = points.length >= 2 ? points[points.length - 1].e1rm - points[0].e1rm : null;

  return (
    <div className="max-w-lg mx-auto px-4 pb-36">
      <div className="px-1"><PageHeader title={name} onBack={onBack} backLabel="Lifts" /></div>

      <div className="flex gap-1.5 mb-4" role="tablist" aria-label="Time range">
        {RANGES.map((r) => (
          <button
            key={r.key}
            role="tab"
            aria-selected={range === r.key}
            onClick={() => setRange(r.key)}
            className={`h-9 px-4 rounded-xl text-xs font-semibold uppercase tracking-widest transition ${
              range === r.key ? 'bg-lime-400 text-black' : 'bg-white/[0.05] text-zinc-400 active:bg-white/10'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {points.length === 0 ? (
        <div className="text-zinc-500 text-center py-16 text-base">No sessions in this range.</div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2.5 mb-4">
            <Stat label="Top set" value={bestTop} />
            <Stat label="Est. 1RM" value={best1RM} />
            <Stat
              label="Change"
              value={change === null ? '—' : `${change > 0 ? '+' : ''}${change}`}
              sub={change === null ? null : 'est. 1RM'}
            />
          </div>

          <div className="card-solid p-4 mb-6">
            {points.length >= 2 ? (
              <ProgressChart points={points} />
            ) : (
              <div className="text-sm text-zinc-500 py-8 text-center">Log one more session to see a trend.</div>
            )}
          </div>

          <h2 className="text-xs uppercase tracking-widest text-zinc-500 font-medium mb-3">Sessions</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-widest text-zinc-500">
                <th className="text-left font-medium pb-2">Date</th>
                <th className="text-left font-medium pb-2">Sets</th>
                <th className="text-right font-medium pb-2">Top</th>
                <th className="text-right font-medium pb-2">1RM</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {[...points].reverse().map((p) => (
                <tr key={p.date} className="border-t border-zinc-800/50 align-top">
                  <td className="py-2.5 pr-2 text-zinc-400 whitespace-nowrap font-sans">
                    {new Date(p.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </td>
                  <td className="py-2.5 pr-2 text-xs text-zinc-400 leading-relaxed">
                    {p.sets.map((s) => `${s.type === 'drop' ? 'D ' : ''}${s.weight}×${s.reps}${s.rir !== undefined && s.rir !== null ? '@' + s.rir : ''}`).join('  ')}
                  </td>
                  <td className="py-2.5 text-right text-zinc-100">{p.top}</td>
                  <td className="py-2.5 text-right text-zinc-100">{p.e1rm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
