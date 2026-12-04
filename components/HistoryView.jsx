import React, { useState } from 'react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { WORKOUT_COLORS } from '../data/workouts';
import { formatDuration, formatVolume, sessionStats, weekStart } from '../lib/training';
import { PageHeader } from './ui';
import { HealthCard } from './HealthCard';

const WEEKS = 12;
const DAY = 86400000;

function exerciseName(session, workouts, exId) {
  return session.exerciseNames?.[exId] || workouts[session.workoutId]?.exercises.find((e) => e.id === exId)?.name || 'Removed exercise';
}

function Calendar({ history, workouts }) {
  const start = weekStart() - (WEEKS - 1) * 7 * DAY;
  const byDay = {};
  history.forEach((h) => {
    if (h.finishedAt < start) return;
    byDay[Math.floor((h.finishedAt - start) / DAY)] = h.workoutId;
  });
  const today = Math.floor((Date.now() - start) / DAY);
  const count = Object.keys(byDay).length;

  return (
    <div className="card p-4 mb-5">
      <div className="flex items-baseline justify-between mb-3">
        <span className="label">Last {WEEKS} weeks</span>
        <span className="text-xs text-zinc-400"><span className="num text-lg font-bold text-zinc-100">{count}</span> sessions</span>
      </div>
      <div className="flex gap-[3px]" role="img" aria-label={`${count} sessions in the last ${WEEKS} weeks`}>
        <div className="flex flex-col gap-[3px] mr-1">
          {['M', '', 'W', '', 'F', '', 'S'].map((d, i) => (
            <div key={i} className="h-[18px] text-[9px] text-zinc-600 leading-[18px] w-3">{d}</div>
          ))}
        </div>
        {Array.from({ length: WEEKS }, (_, w) => (
          <div key={w} className="flex-1 flex flex-col gap-[3px]">
            {Array.from({ length: 7 }, (_, d) => {
              const idx = w * 7 + d;
              const wid = byDay[idx];
              const future = idx > today;
              return (
                <div
                  key={d}
                  title={wid ? workouts[wid]?.name : undefined}
                  className={`h-[18px] rounded-[4px] ${future ? 'bg-transparent' : wid ? '' : 'bg-white/[0.05]'} ${idx === today ? 'ring-1 ring-white/40' : ''}`}
                  style={wid ? { background: WORKOUT_COLORS[wid]?.hex || '#a3e635' } : undefined}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3">
        {Object.entries(workouts).map(([id, w]) => (
          <span key={id} className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: WORKOUT_COLORS[id]?.hex }} />{w.name}
          </span>
        ))}
      </div>
    </div>
  );
}

function SessionDetail({ session, workouts, onDelete, google, sync, onSync }) {
  const entries = Object.entries(session.sets || {})
    .map(([exId, sets]) => [exId, sets.filter((s) => s.done)])
    .filter(([, sets]) => sets.length);

  return (
    <div className="px-4 pb-4 pt-1 space-y-3 border-t border-white/[0.06]">
      <div className="h-1" />
      {entries.length === 0 ? (
        <div className="text-sm text-zinc-500">No completed sets.</div>
      ) : (
        entries.map(([exId, sets]) => (
          <div key={exId}>
            <div className="text-sm font-medium text-zinc-200 mb-1">{exerciseName(session, workouts, exId)}</div>
            <div className="flex flex-wrap gap-1">
              {sets.map((s, i) => (
                <span key={i} className={`font-mono text-xs tabular-nums px-2 py-1 rounded-lg ${s.type === 'warmup' ? 'bg-white/[0.03] text-zinc-600' : 'bg-white/[0.06] text-zinc-300'}`}>
                  {s.type === 'warmup' ? 'W ' : s.type === 'drop' ? 'D ' : ''}{s.weight || 'BW'}×{s.reps}{s.rir !== undefined && s.rir !== null ? ` @${s.rir}` : ''}
                </span>
              ))}
            </div>
          </div>
        ))
      )}
      {(session.health || google?.connected) && (
        <HealthCard health={session.health} status={sync?.status} error={sync?.error} connected={google?.connected} onSync={() => onSync(session)} />
      )}
      {session.notes && <div className="text-sm text-zinc-400 italic whitespace-pre-wrap border-l-2 border-white/10 pl-3">{session.notes}</div>}
      <div className="flex justify-end">
        <button
          onClick={() => { if (confirm('Delete this session? Records will be recalculated.')) onDelete(session.finishedAt); }}
          className="flex items-center gap-1.5 text-xs uppercase tracking-widest font-semibold text-zinc-500 active:text-red-400 py-2 px-2 -mr-2"
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete
        </button>
      </div>
    </div>
  );
}

export function HistoryView({ history, workouts, onDelete, google, healthSync = {}, onSync }) {
  const [openId, setOpenId] = useState(null);

  return (
    <div className="max-w-lg mx-auto px-4 pb-36">
      <div className="px-1"><PageHeader title="History" eyebrow={`${history.length} sessions logged`} /></div>
      <Calendar history={history} workouts={workouts} />

      {history.length === 0 ? (
        <div className="text-zinc-500 text-center py-16">No sessions yet. Your first one will show up here.</div>
      ) : (
        <div className="space-y-2">
          {history.map((h, idx) => {
            const colors = WORKOUT_COLORS[h.workoutId] || {};
            const st = sessionStats(h);
            const isOpen = openId === h.finishedAt;
            return (
              <div key={h.finishedAt} className={`rounded-3xl border transition-colors animate-fadeSlideUp ${isOpen ? 'bg-ink-800 border-white/10' : 'bg-white/[0.025] border-white/[0.05]'}`} style={{ animationDelay: `${Math.min(idx, 8) * 30}ms` }}>
                <button onClick={() => setOpenId(isOpen ? null : h.finishedAt)} aria-expanded={isOpen} className="w-full flex items-center gap-3 p-4 text-left">
                  <div className="w-1 self-stretch rounded-full" style={{ background: colors.hex || '#52525b' }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-xl font-bold uppercase">{workouts[h.workoutId]?.name || 'Workout'}</span>
                      <span className="text-xs text-zinc-500">{new Date(h.finishedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
                      {st.working} sets · {formatVolume(st.volume)} lb{st.duration ? ` · ${formatDuration(st.duration)}` : ''}{st.avgRir !== null ? ` · RIR ${st.avgRir}` : ''}{h.health?.heartRate ? ` · ♥ ${h.health.heartRate.avg}` : ''}
                    </div>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-zinc-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <SessionDetail session={h} workouts={workouts} onDelete={onDelete} google={google} sync={healthSync[h.finishedAt]} onSync={onSync} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
