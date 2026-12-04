import React from 'react';
import { Activity, HeartPulse, Moon, RefreshCw, Watch, Loader2, Info } from 'lucide-react';

const LEVELS = {
  high: {
    label: 'High readiness', color: '#a3e635', text: 'text-lime-400',
    advice: 'Green light. Chase rep PRs and take your top sets to 0–1 RIR.',
  },
  moderate: {
    label: 'Moderate readiness', color: '#fbbf24', text: 'text-amber-300',
    advice: 'Train as planned. Keep most sets at 1–2 RIR and skip optional drop sets.',
  },
  low: {
    label: 'Low readiness', color: '#fb7185', text: 'text-rose-400',
    advice: 'Recovery is down. Keep the weights, drop one set per exercise and stay at 2–3 RIR, or take a rest day.',
  },
};

function Gauge({ score, color }) {
  const size = 92, stroke = 9, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16,1,0.3,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center num text-[38px] font-bold">{score}</div>
    </div>
  );
}

function Part({ Icon, label, value, delta, good }) {
  return (
    <div className="flex-1 min-w-0 rounded-xl bg-white/[0.04] px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500 font-semibold"><Icon className="w-3 h-3" />{label}</div>
      <div className="text-sm font-semibold text-zinc-100 mt-0.5 tabular-nums">{value ?? '—'}</div>
      {delta && <div className={`text-[10px] tabular-nums ${good ? 'text-lime-400' : 'text-zinc-500'}`}>{delta}</div>}
    </div>
  );
}

const hm = (mins) => `${Math.floor(mins / 60)}h ${Math.round(mins % 60)}m`;

export function ReadinessCard({ google, readiness, loading, onRefresh, onConnect }) {
  if (!google?.configured) return null;

  if (!google.connected) {
    return (
      <div className="card p-4 flex items-center gap-3 animate-fadeSlideUp">
        <div className="w-10 h-10 rounded-2xl bg-white/[0.06] flex items-center justify-center flex-shrink-0"><Watch className="w-5 h-5 text-zinc-400" /></div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold">Today's readiness</div>
          <div className="text-xs text-zinc-500">{google.reason === 'reconnect' ? 'Google sign-in expired' : 'Connect Google Health to see it here'}</div>
        </div>
        <button onClick={onConnect} className="chip chip-on h-9">{google.reason === 'reconnect' ? 'Reconnect' : 'Connect'}</button>
      </div>
    );
  }

  if (!readiness) {
    return (
      <div className="card p-4 flex items-center gap-3 text-sm text-zinc-500 animate-fadeSlideUp">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
        {loading ? 'Checking your readiness…' : 'Readiness unavailable right now'}
        {!loading && <button onClick={onRefresh} className="chip h-8 ml-auto"><RefreshCw className="w-3.5 h-3.5" /> Retry</button>}
      </div>
    );
  }

  if (readiness.error || readiness.score == null) {
    const msg = readiness.reason === 'building_baseline'
      ? 'Building your baseline. Wear your watch to sleep for a few more nights.'
      : readiness.reason === 'no_data_today'
        ? "No data from last night yet. Open Google Health to sync your watch, then refresh."
        : 'Could not load readiness.';
    return (
      <div className="card p-4 animate-fadeSlideUp">
        <div className="flex items-start gap-3">
          <Activity className="w-5 h-5 text-zinc-500 mt-0.5 flex-shrink-0" />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-zinc-200">Today's readiness</div>
            <div className="text-xs text-zinc-500 mt-0.5">{msg}</div>
          </div>
          <button onClick={onRefresh} aria-label="Refresh readiness" className="icon-btn h-9 w-9">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
    );
  }

  const L = LEVELS[readiness.level];
  const { hrv, rhr, sleep } = readiness.parts;
  const pct = (a, b) => (a != null && b ? Math.round(((a - b) / b) * 100) : null);
  const hrvDelta = pct(hrv.today, hrv.baseline);
  const rhrDelta = rhr.today != null && rhr.baseline ? Math.round(rhr.today - rhr.baseline) : null;

  return (
    <div className="relative overflow-hidden rounded-[30px] border border-white/[0.09] bg-ink-800 p-4 animate-fadeSlideUp">
      <div className="pointer-events-none absolute -top-20 -left-10 w-56 h-56 rounded-full blur-3xl opacity-25" style={{ background: L.color }} />
      <div className="relative flex items-center gap-4">
        <Gauge score={readiness.score} color={L.color} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="label">Readiness</span>
            <button onClick={onRefresh} aria-label="Refresh readiness" className="p-1.5 -m-1.5 text-zinc-600 active:text-zinc-300">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className={`font-display text-2xl font-bold uppercase leading-tight ${L.text}`}>{L.label}</div>
          <p className="text-[13px] text-zinc-300 leading-snug mt-1">{L.advice}</p>
        </div>
      </div>
      <div className="relative flex gap-1.5 mt-3.5">
        <Part Icon={Activity} label="HRV" value={hrv.today != null ? `${Math.round(hrv.today)} ms` : null}
          delta={hrvDelta != null ? `${hrvDelta >= 0 ? '+' : ''}${hrvDelta}% vs avg` : null} good={hrvDelta >= 0} />
        <Part Icon={HeartPulse} label="Rest HR" value={rhr.today != null ? `${rhr.today} bpm` : null}
          delta={rhrDelta != null ? `${rhrDelta > 0 ? '+' : ''}${rhrDelta} vs avg` : null} good={rhrDelta <= 0} />
        <Part Icon={Moon} label="Sleep" value={sleep.today != null ? hm(sleep.today) : null}
          delta={sleep.baseline ? `avg ${hm(sleep.baseline)}` : null} good={sleep.today >= 420} />
      </div>
      <div className="relative flex items-center gap-1.5 mt-2.5 text-[10px] text-zinc-600">
        <Info className="w-3 h-3 flex-shrink-0" />
        {readiness.missingSleepScope
          ? 'Reconnect Google Health in More to include sleep.'
          : 'Estimated from HRV, resting heart rate and sleep vs your 30-day baseline.'}
      </div>
    </div>
  );
}
