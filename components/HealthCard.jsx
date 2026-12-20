import React, { useRef, useState } from 'react';
import { Heart, Flame, RefreshCw, Watch, Loader2 } from 'lucide-react';
import { ERROR_TEXT } from '../lib/googleHealth';

const HR_COLOR = '#f43f5e';
const ZONES = [
  ['light', 'Light', 'bg-sky-400'],
  ['moderate', 'Moderate', 'bg-lime-400'],
  ['vigorous', 'Vigorous', 'bg-orange-400'],
  ['peak', 'Peak', 'bg-rose-500'],
];

// Heart rate over the workout, one point per minute. Single series, so no legend;
// tap/drag shows the value at that minute.
export function HeartRateChart({ series, avg }) {
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const W = 320, H = 110, PAD = { l: 28, r: 8, t: 8, b: 18 };
  if (series.length < 2) return null;
  const xs = series.map(([m]) => m);
  const ys = series.map(([, b]) => b);
  const x0 = xs[0], x1 = xs[xs.length - 1];
  const lo = Math.floor((Math.min(...ys) - 5) / 10) * 10;
  const hi = Math.ceil((Math.max(...ys) + 5) / 10) * 10;
  const x = (m) => PAD.l + ((m - x0) / (x1 - x0 || 1)) * (W - PAD.l - PAD.r);
  const y = (b) => PAD.t + (1 - (b - lo) / (hi - lo || 1)) * (H - PAD.t - PAD.b);
  const pts = series.map(([m, b]) => `${x(m)},${y(b)}`).join(' ');
  const area = `${x(x0)},${H - PAD.b} ${pts} ${x(x1)},${H - PAD.b}`;

  const pick = (e) => {
    const r = ref.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    series.forEach(([m], i) => { if (Math.abs(x(m) - px) < Math.abs(x(series[best][0]) - px)) best = i; });
    setHover(best);
  };
  const hp = hover !== null ? series[hover] : null;

  return (
    <div className="relative mt-3">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto touch-pan-y select-none"
        role="img"
        aria-label={`Heart rate chart, average ${avg} bpm`}
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
      >
        <defs>
          <linearGradient id="hrfill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={HR_COLOR} stopOpacity="0.28" />
            <stop offset="100%" stopColor={HR_COLOR} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[lo, Math.round((lo + hi) / 2), hi].map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,0.06)" />
            <text x={PAD.l - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize="9" fill="#71717a" fontFamily="JetBrains Mono, monospace">{v}</text>
          </g>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(avg)} y2={y(avg)} stroke="rgba(255,255,255,0.35)" strokeDasharray="3 3" />
        <polygon points={area} fill="url(#hrfill)" />
        <polyline points={pts} fill="none" stroke={HR_COLOR} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <text x={PAD.l} y={H - 4} fontSize="9" fill="#71717a" fontFamily="JetBrains Mono, monospace">{x0}m</text>
        <text x={W - PAD.r} y={H - 4} textAnchor="end" fontSize="9" fill="#71717a" fontFamily="JetBrains Mono, monospace">{x1}m</text>
        {hp && (
          <>
            <line x1={x(hp[0])} x2={x(hp[0])} y1={PAD.t} y2={H - PAD.b} stroke="#52525b" />
            <circle cx={x(hp[0])} cy={y(hp[1])} r="4.5" fill={HR_COLOR} stroke="#141417" strokeWidth="2" />
          </>
        )}
      </svg>
      {hp && (
        <div className="absolute top-0 right-0 pointer-events-none bg-ink/95 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs" aria-live="polite">
          <span className="font-mono font-semibold text-zinc-100">{hp[1]} bpm</span>
          <span className="text-zinc-500 ml-1.5">min {hp[0]}</span>
        </div>
      )}
    </div>
  );
}

// Watch data for a session: loading, a retry prompt, or the stats.
export function HealthCard({ health, status, error, connected, onSync, compact = false }) {
  if (!connected && !health) return null;

  if (status === 'loading') {
    return (
      <div className="card p-4 flex items-center gap-3 text-sm text-zinc-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Fetching data from Google Health…
      </div>
    );
  }

  if (!health?.synced) {
    return (
      <div className="card p-4">
        <div className="flex items-start gap-3">
          <Watch className="w-5 h-5 text-zinc-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1 text-sm">
            <div className="text-zinc-200 font-medium">{error ? 'Could not get watch data' : health ? 'No watch data yet' : 'Watch data'}</div>
            <div className="text-zinc-500 text-xs mt-0.5">
              {error ? ERROR_TEXT[error] || 'Something went wrong.' : health ? 'Your watch may not have synced yet. Open Google Health on your phone, then try again.' : 'Pull heart rate and calories from Google Health.'}
            </div>
          </div>
          {connected && (
            <button onClick={onSync} className="chip h-9 flex-shrink-0"><RefreshCw className="w-3.5 h-3.5" /> Sync</button>
          )}
        </div>
      </div>
    );
  }

  const { heartRate: hr, exercise: ex, calories } = health;
  const zoneTotal = ex ? ZONES.reduce((a, [k]) => a + (ex.zones?.[k] || 0), 0) : 0;

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="label flex items-center gap-1.5"><Watch className="w-3.5 h-3.5" /> {health.source === 'live' ? 'Heart rate · recorded live' : 'Google Health'}</span>
        {connected && (
          <button onClick={onSync} aria-label="Refresh watch data" className="p-1.5 -m-1.5 text-zinc-600 active:text-zinc-300"><RefreshCw className="w-3.5 h-3.5" /></button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <div className="num text-[30px] font-bold leading-none flex items-baseline gap-1">{hr?.avg ?? ex?.avgHr ?? '—'}<Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 self-center" /></div>
          <div className="text-[11px] text-zinc-500 mt-1">avg bpm</div>
        </div>
        <div>
          <div className="num text-[30px] font-bold leading-none">{hr?.max ?? '—'}</div>
          <div className="text-[11px] text-zinc-500 mt-1">max bpm</div>
        </div>
        <div>
          <div className="num text-[30px] font-bold leading-none flex items-baseline gap-1">{calories ?? '—'}<Flame className="w-3.5 h-3.5 text-orange-400 self-center" /></div>
          <div className="text-[11px] text-zinc-500 mt-1">kcal</div>
        </div>
      </div>
      {!compact && hr?.series?.length > 1 && <HeartRateChart series={hr.series} avg={hr.avg} />}
      {!compact && zoneTotal > 0 && (
        <div className="mt-4">
          <div className="flex h-2 rounded-full overflow-hidden gap-[2px]">
            {ZONES.map(([k, , cls]) => ex.zones[k] > 0 && <div key={k} className={cls} style={{ width: `${(ex.zones[k] / zoneTotal) * 100}%` }} />)}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
            {ZONES.map(([k, label, cls]) => ex.zones[k] > 0 && (
              <span key={k} className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <span className={`w-2 h-2 rounded-sm ${cls}`} />{label} <span className="font-mono text-zinc-300">{Math.round(ex.zones[k] / 60)}m</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
