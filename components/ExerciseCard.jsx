import React, { useState, useEffect } from 'react';
import { Plus, Minus, Check, TrendingUp, Flame, StickyNote, ChevronDown, Calculator, Trophy, RotateCcw } from 'lucide-react';
import { MUSCLES, getMuscles } from '../data/workouts';
import { targetFor, warmupSets, overloadSuggestion, estimate1RM, repRange, roundTo } from '../lib/training';
import { MuscleTags } from './ui';

const TYPE_LABEL = { warmup: 'Warm-up', drop: 'Drop set' };
const TYPE_BADGE = { warmup: 'W', drop: 'D' };
const RIR_OPTIONS = [0, 1, 2, 3, 4];

function clean(v, decimals) {
  return v.replace(decimals ? /[^\d.]/g : /[^\d]/g, '').replace(/(\..*)\./g, '$1');
}

function Stepper({ label, value, onChange, step, decimals, unit }) {
  const bump = (d) => {
    const n = Math.max(0, (parseFloat(value) || 0) + d);
    onChange(String(Math.round(n * 100) / 100));
  };
  return (
    <div className="flex items-center gap-2 bg-black/30 rounded-2xl p-1.5 border border-white/[0.06]">
      <button onClick={() => bump(-step)} aria-label={`Decrease ${label}`} className="btn w-16 h-14 rounded-xl bg-white/[0.06] active:bg-white/[0.14] text-zinc-300 flex-shrink-0">
        <Minus className="w-5 h-5" strokeWidth={2.5} />
        {step !== 1 && <span className="text-xs font-mono -ml-1">{step}</span>}
      </button>
      <label className="flex-1 min-w-0 flex flex-col items-center">
        <input
          type="text"
          inputMode={decimals ? 'decimal' : 'numeric'}
          value={value}
          onChange={(e) => onChange(clean(e.target.value, decimals))}
          onFocus={(e) => e.target.select()}
          aria-label={label}
          placeholder="0"
          className="w-full bg-transparent text-center num text-[38px] leading-none font-bold text-zinc-50 outline-none placeholder:text-zinc-700"
        />
        <span className="label text-[10px] mt-0.5">{label}{unit && ` · ${unit}`}</span>
      </label>
      <button onClick={() => bump(step)} aria-label={`Increase ${label}`} className="btn w-16 h-14 rounded-xl bg-white/[0.06] active:bg-white/[0.14] text-zinc-300 flex-shrink-0">
        <Plus className="w-5 h-5" strokeWidth={2.5} />
        {step !== 1 && <span className="text-xs font-mono -ml-1">{step}</span>}
      </button>
    </div>
  );
}

function SetEditor({ index, set, target, weightStep, range, onLog, onType, onPlates }) {
  const [weight, setWeight] = useState(set.weight || target.weight || '');
  const [reps, setReps] = useState(set.reps || target.reps || '');
  const [rir, setRir] = useState(set.rir ?? null);
  const type = set.type;
  const repsNum = parseInt(reps, 10);
  const outOfRange = range && type !== 'warmup' && repsNum && (repsNum < range[0] || repsNum > range[1]);

  return (
    <div className="rounded-2xl bg-lime-400/[0.06] border border-lime-400/25 p-3.5 animate-scaleIn">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-lime-400 text-black text-sm font-bold flex items-center justify-center">
            {TYPE_BADGE[type] || index}
          </span>
          <span className="text-sm font-semibold text-zinc-100">{TYPE_LABEL[type] || 'Working set'}</span>
        </div>
        <div className="flex gap-1">
          {[undefined, 'warmup', 'drop'].map((t) => (
            <button
              key={t || 'work'}
              onClick={() => onType(t)}
              className={`h-7 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${type === t ? 'bg-white/15 text-zinc-100' : 'text-zinc-500 active:bg-white/10'}`}
            >
              {t ? TYPE_BADGE[t] : 'Work'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Stepper label="Weight" unit="lb" value={weight} onChange={setWeight} step={weightStep} decimals />
        <Stepper label="Reps" value={reps} onChange={setReps} step={1} />
      </div>

      {outOfRange ? (
        <div className="text-[11px] text-amber-300/90 mt-2 text-center">
          Target is {range[0]}–{range[1]} reps. {repsNum > range[1] ? 'Go heavier next set.' : 'Consider dropping the weight.'}
        </div>
      ) : null}

      {type !== 'warmup' && (
        <div className="mt-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="label">Reps in reserve</span>
            <span className="text-[11px] text-zinc-500">{rir === null ? 'optional' : rir === 0 ? 'to failure' : `${rir}${rir === 4 ? '+' : ''} left`}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {RIR_OPTIONS.map((r) => (
              <button
                key={r}
                onClick={() => setRir(rir === r ? null : r)}
                aria-pressed={rir === r}
                className={`h-10 rounded-xl text-sm font-bold transition active:scale-95 ${
                  rir === r ? (r <= 1 ? 'bg-orange-400 text-black' : 'bg-white text-black') : 'bg-white/[0.06] text-zinc-400'
                }`}
              >
                {r}{r === 4 ? '+' : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2 mt-3.5">
        <button onClick={() => onPlates(weight)} className="btn-ghost w-14 h-14 flex-shrink-0" aria-label="Plate calculator">
          <Calculator className="w-5 h-5" />
        </button>
        <button
          onClick={() => onLog({ weight, reps, rir: type === 'warmup' ? null : rir })}
          disabled={!reps}
          className="btn-primary flex-1 h-14 text-base uppercase tracking-wider font-bold"
        >
          <Check className="w-5 h-5" strokeWidth={3} /> Log set
        </button>
      </div>
    </div>
  );
}

function SetLine({ index, set, target, isPR, onEdit }) {
  const done = set.done;
  const badge = TYPE_BADGE[set.type] || index;
  return (
    <button
      onClick={onEdit}
      disabled={!done}
      className={`w-full flex items-center gap-3 px-3 h-12 rounded-xl text-left transition ${
        done ? (isPR ? 'bg-amber-400/10 active:bg-amber-400/20' : 'bg-white/[0.035] active:bg-white/[0.07]') : 'opacity-50'
      }`}
    >
      <span className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center flex-shrink-0 ${
        done ? (isPR ? 'bg-amber-400 text-black' : set.type === 'warmup' ? 'bg-white/10 text-zinc-300' : 'bg-lime-400/20 text-lime-300') : 'bg-white/[0.05] text-zinc-500'
      }`}>
        {badge}
      </span>
      <span className="num text-xl font-semibold text-zinc-100 flex-1">
        {done ? (
          <>{set.weight || 'BW'}<span className="text-zinc-500 text-base mx-1">×</span>{set.reps}</>
        ) : (
          <span className="text-zinc-500">{target.weight || '—'}<span className="text-base mx-1">×</span>{target.reps || '—'}</span>
        )}
      </span>
      {done && isPR && <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1"><Trophy className="w-3 h-3" />PR</span>}
      {done && set.rir !== undefined && set.rir !== null && (
        <span className="text-[11px] font-semibold text-zinc-500 tabular-nums">RIR {set.rir}{set.rir === 4 ? '+' : ''}</span>
      )}
      {done && <Check className="w-4 h-4 text-lime-400 flex-shrink-0" strokeWidth={3} />}
    </button>
  );
}

function SetupNote({ value, onSave }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value || '');
  useEffect(() => setText(value || ''), [value]);

  if (editing) {
    return (
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => { setEditing(false); onSave(text.trim()); }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        placeholder="Seat 4, pin 6, neutral grip…"
        className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-lime-400/50"
      />
    );
  }
  return (
    <button onClick={() => setEditing(true)} className={`flex items-center gap-1.5 text-xs py-1 ${value ? 'text-zinc-300' : 'text-zinc-600'}`}>
      <StickyNote className="w-3.5 h-3.5 flex-shrink-0" />
      <span className="truncate">{value || 'Add setup note'}</span>
    </button>
  );
}

export function ExerciseCard({
  exercise, sets, lastSession, best, workoutId, open, onToggle, setupNote, weightStep,
  onLogSet, onUpdateSet, onAddSet, onRemoveSet, onAddWarmups, onSetupNote, onPlates, cardRef,
}) {
  const muscles = getMuscles(exercise);
  const range = repRange(exercise.reps);
  const suggestion = overloadSuggestion(exercise, lastSession, workoutId);
  const activeIdx = sets.findIndex((s) => !s.done);
  const workingDone = sets.filter((s) => s.done && s.type !== 'warmup').length;
  const workingTotal = sets.filter((s) => s.type !== 'warmup').length;
  const complete = activeIdx === -1 && sets.length > 0;
  const hasWarmups = sets.some((s) => s.type === 'warmup');

  // Targets: warm-ups use their own values, drop sets come off the set before,
  // working sets follow last session (or the overload bump).
  let workingIdx = 0;
  const targets = sets.map((s, i) => {
    if (s.type === 'warmup') return { weight: s.weight, reps: s.reps };
    if (s.type === 'drop') {
      const prev = sets[i - 1];
      const w = parseFloat(prev?.weight) || 0;
      return { weight: w ? String(roundTo(w * 0.75)) : '', reps: prev?.reps || '' };
    }
    return targetFor(exercise, lastSession, workoutId, workingIdx++);
  });
  const firstWorkingTarget = targets[sets.findIndex((s) => s.type !== 'warmup')] || targets[0];

  // Running best across this session so only real improvements show "PR".
  let runningE1 = best?.e1rm || 0;
  let runningW = best?.weight || 0;
  const prFlags = sets.map((s) => {
    if (!best || !s.done || s.type === 'warmup') return false;
    const w = parseFloat(s.weight) || 0;
    const e = estimate1RM(s.weight, s.reps);
    const pr = w > runningW || e > runningE1;
    runningW = Math.max(runningW, w);
    runningE1 = Math.max(runningE1, e);
    return pr;
  });

  return (
    <div
      ref={cardRef}
      className={`rounded-3xl border transition-colors scroll-mt-40 ${
        open ? 'bg-ink-800 border-white/[0.1]' : complete ? 'bg-lime-400/[0.04] border-lime-400/20' : 'bg-white/[0.025] border-white/[0.06]'
      }`}
    >
      <button onClick={onToggle} aria-expanded={open} className="w-full text-left px-4 pt-4 pb-3 flex items-start gap-3">
        <div className={`mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${complete ? 'bg-lime-400 text-black' : 'bg-white/[0.06] text-zinc-400'}`}>
          {complete ? <Check className="w-4 h-4" strokeWidth={3} /> : <span className="num text-base font-bold">{workingDone}</span>}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className={`font-semibold text-[17px] leading-snug ${complete && !open ? 'text-zinc-400' : 'text-zinc-50'}`}>{exercise.name}</h3>
            <ChevronDown className={`w-5 h-5 text-zinc-600 mt-0.5 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500">
            <span className="font-mono tabular-nums text-zinc-400">{workingDone}/{workingTotal} × {exercise.reps}</span>
            {exercise.restTime ? <span>· {Math.round(exercise.restTime / 60 * 10) / 10}m rest</span> : null}
            {best?.e1rm > 0 && <span className="text-amber-400/80">· 1RM {best.e1rm}</span>}
          </div>
          {!open && (
            <div className="mt-2"><MuscleTags muscles={muscles} labels={MUSCLES} /></div>
          )}
        </div>
      </button>

      {open && (
        <div className="px-3 pb-3">
          <div className="px-1 mb-3 space-y-1.5">
            {exercise.note && <div className="text-xs text-zinc-500 italic">{exercise.note}</div>}
            <SetupNote value={setupNote} onSave={onSetupNote} />
            {lastSession?.length > 0 && (
              <div className="text-xs text-zinc-500 font-mono tabular-nums">
                Last · {lastSession.map((s) => `${s.weight}×${s.reps}`).join('  ')}
              </div>
            )}
            {suggestion && (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-lime-300 bg-lime-400/10 border border-lime-400/20 rounded-lg px-2 py-1">
                <TrendingUp className="w-3.5 h-3.5" /> All reps hit last time. Go {suggestion} lb
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            {sets.map((s, i) => {
              const label = sets.slice(0, i + 1).filter((x) => x.type !== 'warmup').length;
              if (i === activeIdx) {
                return (
                  <SetEditor
                    key={`${i}-${s.type || 'w'}`}
                    index={label}
                    set={s}
                    target={targets[i]}
                    range={range}
                    weightStep={weightStep}
                    onLog={(vals) => onLogSet(i, vals)}
                    onType={(type) => onUpdateSet(i, { type })}
                    onPlates={onPlates}
                  />
                );
              }
              return (
                <SetLine key={i} index={label} set={s} target={targets[i]} isPR={prFlags[i]} onEdit={() => onUpdateSet(i, { done: false })} />
              );
            })}
          </div>

          <div className="flex gap-1.5 mt-2.5">
            <button onClick={() => onAddSet()} className="chip flex-1 h-10">
              <Plus className="w-4 h-4" /> Set
            </button>
            {complete && (
              <button onClick={() => onAddSet('drop')} className="chip flex-1 h-10">
                <Flame className="w-4 h-4" /> Drop set
              </button>
            )}
            {!hasWarmups && workingDone === 0 && warmupSets(firstWorkingTarget?.weight).length > 0 && (
              <button onClick={() => onAddWarmups(warmupSets(firstWorkingTarget.weight))} className="chip flex-1 h-10">
                <RotateCcw className="w-4 h-4" /> Warm-ups
              </button>
            )}
            {sets.length > 1 && !sets[sets.length - 1].done && (
              <button onClick={onRemoveSet} aria-label="Remove last set" className="chip w-12 h-10 active:text-red-400">
                <Minus className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
