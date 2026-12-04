import React, { useMemo } from 'react';
import { Trophy, Clock, Layers, Dumbbell, Gauge, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { WORKOUT_COLORS, MUSCLES } from '../data/workouts';
import { sessionStats, sessionPRs, muscleSets, formatDuration, formatVolume } from '../lib/training';
import { HealthCard } from './HealthCard';

function Stat({ Icon, label, value, sub }) {
  return (
    <div className="card p-4">
      <Icon className="w-4 h-4 text-zinc-500 mb-2" />
      <div className="num text-[34px] font-bold leading-none text-zinc-50">{value}</div>
      <div className="label mt-1.5">{label}</div>
      {sub}
    </div>
  );
}

export function SummaryView({ session, history, workouts, google, sync, onSync, onDone }) {
  const w = workouts[session.workoutId];
  const colors = WORKOUT_COLORS[session.workoutId] || {};
  const older = history.filter((h) => h.finishedAt < session.finishedAt);
  const stats = sessionStats(session);
  const prs = useMemo(() => sessionPRs(session, older), [session, older.length]);
  const prevSame = older.find((h) => h.workoutId === session.workoutId);
  const prevVol = prevSame ? sessionStats(prevSame).volume : null;
  const delta = prevVol ? Math.round(((stats.volume - prevVol) / prevVol) * 100) : null;
  const muscles = Object.entries(muscleSets([session], workouts)).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const maxM = Math.max(1, ...muscles.map(([, n]) => n));

  return (
    <div className="max-w-lg mx-auto px-5 pb-16 min-h-screen relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-96" style={{ background: `radial-gradient(70% 80% at 50% 0%, ${colors.hex || '#a3e635'}30, transparent 70%)` }} />
      <div className="relative pt-[max(3rem,env(safe-area-inset-top))] text-center mb-8">
        <div className="mx-auto w-20 h-20 rounded-[26px] bg-lime-400 flex items-center justify-center mb-5 animate-pop shadow-[0_0_60px_-10px_rgba(163,230,53,0.7)]">
          <Dumbbell className="w-10 h-10 text-black" strokeWidth={2.4} />
        </div>
        <div className="label mb-2">{w?.name || 'Workout'} complete</div>
        <h1 className="font-display text-5xl font-bold uppercase tracking-tight animate-fadeSlideUp">
          {prs.length ? 'New records!' : stats.working >= 15 ? 'Big session.' : 'Work done.'}
        </h1>
      </div>

      <div className="relative grid grid-cols-2 gap-2.5 mb-4 animate-fadeSlideUp" style={{ animationDelay: '80ms' }}>
        <Stat Icon={Clock} label="Duration" value={formatDuration(stats.duration)} />
        <Stat Icon={Layers} label="Working sets" value={stats.working} />
        <Stat
          Icon={Dumbbell}
          label="Volume lb"
          value={formatVolume(stats.volume)}
          sub={delta !== null && (
            <div className={`mt-1.5 text-xs font-semibold flex items-center gap-0.5 ${delta >= 0 ? 'text-lime-400' : 'text-zinc-500'}`}>
              {delta >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {delta >= 0 ? '+' : '−'}{Math.abs(delta)}% vs last time
            </div>
          )}
        />
        <Stat Icon={Gauge} label="Avg RIR" value={stats.avgRir ?? '—'} sub={stats.avgRir !== null && (
          <div className="mt-1.5 text-xs text-zinc-500">{stats.avgRir <= 2 ? 'Good, close to failure' : 'Room to push harder'}</div>
        )} />
      </div>

      {(google?.connected || session.health) && (
        <div className="relative mb-4 animate-fadeSlideUp" style={{ animationDelay: '120ms' }}>
          <HealthCard health={session.health} status={sync?.status} error={sync?.error} connected={google?.connected} onSync={onSync} />
        </div>
      )}

      {prs.length > 0 && (
        <div className="relative card p-4 mb-4 border-amber-400/30 bg-amber-400/[0.06] animate-fadeSlideUp" style={{ animationDelay: '160ms' }}>
          <div className="flex items-center gap-2 mb-3">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="label text-amber-300/80">Personal records</span>
          </div>
          <div className="space-y-2.5">
            {prs.map((p) => (
              <div key={p.exId} className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] text-zinc-100">{p.name}</span>
                <span className="text-sm whitespace-nowrap">
                  <span className="num text-xl font-bold text-shine">{p.value}</span>
                  <span className="text-zinc-500 text-xs ml-1.5">{p.kind} · was {p.prev}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {muscles.length > 0 && (
        <div className="relative card p-4 mb-8 animate-fadeSlideUp" style={{ animationDelay: '240ms' }}>
          <div className="label mb-3">Muscles trained · working sets</div>
          <div className="space-y-2">
            {muscles.map(([m, n]) => (
              <div key={m} className="flex items-center gap-3">
                <span className="w-28 text-sm text-zinc-300 truncate">{MUSCLES[m].label}</span>
                <div className="flex-1 h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full rounded-full bg-lime-400" style={{ width: `${(n / maxM) * 100}%` }} />
                </div>
                <span className="w-8 text-right font-mono text-sm tabular-nums text-zinc-300">{n % 1 ? n.toFixed(1) : n}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <button onClick={onDone} className="relative btn-primary w-full h-16 text-base uppercase tracking-wider font-bold">
        Done
      </button>
    </div>
  );
}
