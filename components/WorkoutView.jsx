import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, MoreHorizontal, Pencil, Calculator, Trash2 } from 'lucide-react';
import { WORKOUT_COLORS } from '../data/workouts';
import { formatClock } from '../lib/training';
import { ExerciseCard } from './ExerciseCard';
import { Sheet } from './ui';
import { HeartChip, HeartRateSheet } from './LiveHeartRate';

function ElapsedClock({ since }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="font-mono tabular-nums">{formatClock(now - since)}</span>;
}

const emptySets = (n) => Array.from({ length: n }, () => ({ weight: '', reps: '', done: false }));

export function WorkoutView({
  workoutId, workout, active, lastSession, bests, exerciseNotes, settings, heartRate, onMaxHr, onConnectGoogle,
  onBack, onLogSet, onUpdateSet, onAddSet, onRemoveSet, onAddWarmups, onSetupNote,
  onNotesChange, onFinish, onCancel, onEditExercises, onPlates,
}) {
  const colors = WORKOUT_COLORS[workoutId] || {};
  const [menu, setMenu] = useState(false);
  const [hrOpen, setHrOpen] = useState(false);
  const cardRefs = useRef({});

  const setsFor = (ex) => active.sets[ex.id] || emptySets(ex.sets);
  const firstIncomplete = () => workout.exercises.find((ex) => setsFor(ex).some((s) => !s.done))?.id ?? null;
  const [openId, setOpenId] = useState(firstIncomplete);

  const working = workout.exercises.flatMap((ex) => setsFor(ex).filter((s) => s.type !== 'warmup'));
  const done = working.filter((s) => s.done).length;
  const total = working.length;

  const handleLog = (ex, idx, vals) => {
    onLogSet(ex, idx, vals);
    // When this was the exercise's last open set, move on to the next one.
    const sets = setsFor(ex);
    const othersOpen = sets.some((s, i) => i !== idx && !s.done);
    if (!othersOpen) {
      const i = workout.exercises.findIndex((e) => e.id === ex.id);
      const next = [...workout.exercises.slice(i + 1), ...workout.exercises.slice(0, i)]
        .find((e) => setsFor(e).some((s) => !s.done));
      setTimeout(() => {
        setOpenId(next?.id ?? null);
        if (next) cardRefs.current[next.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 350);
    }
  };

  const finish = () => {
    const left = total - done;
    if (done === 0 && !confirm('No sets logged yet. Finish anyway?')) return;
    if (done > 0 && left > 0 && !confirm(`${left} set${left === 1 ? '' : 's'} not logged. Finish anyway?`)) return;
    onFinish();
  };

  return (
    <div className="max-w-lg mx-auto pb-44 min-h-screen relative">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 opacity-60"
        style={{ background: `radial-gradient(80% 100% at 50% 0%, ${colors.hex || '#a3e635'}22, transparent 70%)` }}
      />
      <header className="sticky top-0 z-20 bg-ink/85 backdrop-blur-xl border-b border-white/[0.06] px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="icon-btn" aria-label="Back to home">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0 px-1">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${colors.dot || 'bg-lime-400'}`} />
              <h1 className="font-display text-2xl font-bold uppercase tracking-wide leading-none truncate">{workout.name}</h1>
            </div>
            <div className="text-xs text-zinc-500 mt-1 flex items-center gap-2">
              <ElapsedClock since={active.startedAt} />
              <span>·</span>
              <span className="tabular-nums whitespace-nowrap">{done}/{total} sets</span>
            </div>
          </div>
          <button onClick={() => setMenu(true)} className="icon-btn" aria-label="Workout options">
            <MoreHorizontal className="w-5 h-5" />
          </button>
          <button onClick={finish} className="btn-primary h-11 px-4 text-sm uppercase tracking-wider">
            Finish
          </button>
        </div>
        <div className="flex items-center gap-3 mt-3">
        <div className="flex gap-1 flex-1" aria-hidden>
          {workout.exercises.map((ex) => {
            const sets = setsFor(ex).filter((s) => s.type !== 'warmup');
            const d = sets.filter((s) => s.done).length;
            const pct = sets.length ? (d / sets.length) * 100 : 0;
            return (
              <button
                key={ex.id}
                tabIndex={-1}
                onClick={() => { setOpenId(ex.id); cardRefs.current[ex.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden"
              >
                <div className="h-full rounded-full bg-lime-400 transition-all duration-500" style={{ width: `${pct}%` }} />
              </button>
            );
          })}
        </div>
          {heartRate && (heartRate.google.connected || heartRate.ble.supported || onConnectGoogle) && (
            <div className="text-xs text-zinc-400 flex-shrink-0">
              <HeartChip hr={heartRate} maxHr={settings.maxHr} onClick={() => setHrOpen(true)} />
            </div>
          )}
        </div>
      </header>

      <div className="relative px-3 pt-4 space-y-2.5">
        {workout.exercises.map((ex) => (
          <ExerciseCard
            key={ex.id}
            cardRef={(el) => { cardRefs.current[ex.id] = el; }}
            exercise={ex}
            sets={setsFor(ex)}
            lastSession={lastSession[ex.id]}
            best={bests[ex.id]}
            workoutId={workoutId}
            open={openId === ex.id}
            onToggle={() => setOpenId(openId === ex.id ? null : ex.id)}
            setupNote={exerciseNotes[ex.id]}
            weightStep={settings.weightStep}
            onLogSet={(idx, vals) => handleLog(ex, idx, vals)}
            onUpdateSet={(idx, patch) => onUpdateSet(ex.id, idx, patch)}
            onAddSet={(type) => onAddSet(ex.id, type)}
            onRemoveSet={() => onRemoveSet(ex.id)}
            onAddWarmups={(sets) => onAddWarmups(ex.id, sets)}
            onSetupNote={(text) => onSetupNote(ex.id, text)}
            onPlates={onPlates}
          />
        ))}

        <div className="card p-4 mt-4">
          <label htmlFor="session-notes" className="label block mb-2">Session notes</label>
          <textarea
            id="session-notes"
            value={active.notes || ''}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Energy, sleep, pumps, anything to remember…"
            rows={3}
            className="w-full bg-transparent text-[15px] text-zinc-200 placeholder:text-zinc-600 outline-none resize-none"
          />
        </div>
      </div>

      {menu && (
        <Sheet title="Workout" onClose={() => setMenu(false)}>
          <div className="space-y-2">
            <button onClick={() => { setMenu(false); onEditExercises(); }} className="btn-ghost w-full h-14 justify-start px-4 text-[15px]">
              <Pencil className="w-5 h-5 text-zinc-400" /> Edit exercises
            </button>
            <button onClick={() => { setMenu(false); onPlates(''); }} className="btn-ghost w-full h-14 justify-start px-4 text-[15px]">
              <Calculator className="w-5 h-5 text-zinc-400" /> Plate calculator
            </button>
            <button
              onClick={() => { if (confirm('Discard this workout? Logged sets will be lost.')) { setMenu(false); onCancel(); } }}
              className="btn w-full h-14 justify-start px-4 text-[15px] rounded-2xl bg-red-500/10 text-red-400 active:bg-red-500/20"
            >
              <Trash2 className="w-5 h-5" /> Discard workout
            </button>
          </div>
        </Sheet>
      )}
      {hrOpen && heartRate && (
        <HeartRateSheet
          hr={heartRate}
          maxHr={settings.maxHr}
          startedAt={active.startedAt}
          onMaxHr={onMaxHr}
          onConnectGoogle={onConnectGoogle}
          onClose={() => setHrOpen(false)}
        />
      )}
    </div>
  );
}
