import React, { useState } from 'react';
import { X, Maximize2 } from 'lucide-react';
import { RestHeart } from './LiveHeartRate';

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Ring({ pct, size = 260, stroke = 14 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#a3e635" strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)}
        style={{ transition: 'stroke-dashoffset 0.3s linear' }}
      />
    </svg>
  );
}

export function RestBar({ seconds, initial, aboveTabs, nextUp, heartRate, maxHr, onDismiss, onAdd, onSub }) {
  const [big, setBig] = useState(false);
  const pct = initial > 0 ? Math.max(0, Math.min(100, (seconds / initial) * 100)) : 0;
  const urgent = seconds <= 10;

  if (big) {
    return (
      <div className="fixed inset-0 z-50 bg-ink/95 backdrop-blur-xl flex flex-col items-center justify-center px-6 animate-fadeIn" role="dialog" aria-label="Rest timer">
        <div className="label mb-8">Rest</div>
        <div className="relative">
          <Ring pct={pct} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className={`num text-[88px] font-bold leading-none ${urgent ? 'text-lime-300' : 'text-zinc-50'}`} role="timer">{fmt(seconds)}</div>
            <div className="text-xs text-zinc-500 mt-2 font-mono">of {fmt(initial)}</div>
          </div>
        </div>
        {heartRate && <div className="mt-6"><RestHeart hr={heartRate} maxHr={maxHr} big /></div>}
        {nextUp && <div className="mt-6 text-center text-sm text-zinc-400">Next: <span className="text-zinc-100 font-semibold">{nextUp}</span></div>}
        <div className="flex gap-3 mt-10 w-full max-w-xs">
          <button onClick={onSub} className="btn-ghost flex-1 h-16 text-lg font-mono">−15</button>
          <button onClick={onAdd} className="btn-ghost flex-1 h-16 text-lg font-mono">+30</button>
        </div>
        <button onClick={() => { setBig(false); onDismiss(); }} className="btn-primary w-full max-w-xs h-16 mt-3 text-base uppercase tracking-wider font-bold">
          Skip rest
        </button>
        <button onClick={() => setBig(false)} className="mt-4 text-sm text-zinc-500 py-3 px-6 active:text-zinc-300">Minimize</button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-x-0 px-3 z-40 pointer-events-none"
      style={{ bottom: aboveTabs ? 'calc(4.5rem + env(safe-area-inset-bottom))' : 'calc(0.75rem + env(safe-area-inset-bottom))' }}
    >
      <div className="max-w-lg mx-auto pointer-events-auto animate-fadeSlideUp">
        <div className={`relative overflow-hidden rounded-[22px] border shadow-2xl shadow-black/60 backdrop-blur-xl ${urgent ? 'bg-lime-950/90 border-lime-400/40' : 'bg-ink-700/95 border-white/10'}`}>
          <div className="absolute inset-y-0 left-0 bg-lime-400/[0.12] transition-all duration-300 ease-linear" style={{ width: `${pct}%` }} />
          <div className="relative flex items-center gap-2 pl-4 pr-2 py-2">
            <button onClick={() => setBig(true)} className="flex items-center gap-3 flex-1 min-w-0 py-1 text-left" aria-label="Expand rest timer">
              <div>
                <div className="label text-[10px]">Rest</div>
                <div className={`num text-[32px] font-bold leading-none ${urgent ? 'text-lime-300' : 'text-zinc-50'}`} role="timer">{fmt(seconds)}</div>
              </div>
              <div className="min-w-0 space-y-0.5">
                {heartRate && <RestHeart hr={heartRate} maxHr={maxHr} />}
                {nextUp && <div className="text-xs text-zinc-400 truncate">Next · <span className="text-zinc-200">{nextUp}</span></div>}
              </div>
              <Maximize2 className="w-3.5 h-3.5 text-zinc-600 flex-shrink-0 ml-auto" />
            </button>
            <button onClick={onSub} className="btn h-12 px-3 rounded-xl bg-white/[0.07] active:bg-white/15 text-sm font-mono text-zinc-200">−15</button>
            <button onClick={onAdd} className="btn h-12 px-3 rounded-xl bg-white/[0.07] active:bg-white/15 text-sm font-mono text-zinc-200">+30</button>
            <button onClick={onDismiss} aria-label="Skip rest" className="btn h-12 w-12 rounded-xl bg-white/[0.07] active:bg-white/15 text-zinc-300">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
