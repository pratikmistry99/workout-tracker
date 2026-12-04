import React, { useEffect, useRef, useState, useMemo } from 'react';

// Validated against the #18181b card surface (dark mode): lightness band,
// CVD separation and contrast all pass.
export const SERIES = [
  { key: 'top', label: 'Top set', color: '#3b82f6' },
  { key: 'e1rm', label: 'Est. 1RM', color: '#d97706' },
];

const PAD = { top: 16, right: 44, bottom: 26, left: 36 };
const HEIGHT = 220;

function niceTicks(min, max, count = 4) {
  const span = max - min || 1;
  const raw = span / (count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

const fmtDate = (ts, opts = { month: 'short', day: 'numeric' }) => new Date(ts).toLocaleDateString(undefined, opts);

export function ProgressChart({ points, series = SERIES, unit = '' }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(340);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const values = points.flatMap((p) => series.map((s) => p[s.key]));
    const ticks = niceTicks(Math.min(...values), Math.max(...values));
    const yMin = ticks[0];
    const yMax = ticks[ticks.length - 1];
    const innerW = width - PAD.left - PAD.right;
    const innerH = HEIGHT - PAD.top - PAD.bottom;
    const t0 = points[0].date;
    const t1 = points[points.length - 1].date;
    const x = (t) => PAD.left + (t1 === t0 ? innerW / 2 : ((t - t0) / (t1 - t0)) * innerW);
    const y = (v) => PAD.top + innerH - ((v - yMin) / (yMax - yMin || 1)) * innerH;
    return { ticks, x, y, innerW, innerH };
  }, [points, width, series]);

  const { ticks, x, y } = geo;

  const nearest = (clientX) => {
    const rect = wrapRef.current.getBoundingClientRect();
    const px = clientX - rect.left;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.date) - px) < Math.abs(x(points[best].date) - px)) best = i;
    });
    return best;
  };

  const onKey = (e) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(points.length - 1, (h ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? points.length) - 1));
    else if (e.key === 'Escape') setHover(null);
    else return;
    e.preventDefault();
  };

  const last = points[points.length - 1];
  const hp = hover !== null ? points[hover] : null;
  const tipLeft = hp ? Math.min(Math.max(x(hp.date) - 70, 0), width - 140) : 0;

  // Keep the two end labels from colliding.
  const labelY = series.map((s) => y(last[s.key]));
  if (series.length === 2 && Math.abs(labelY[0] - labelY[1]) < 14) {
    const mid = (labelY[0] + labelY[1]) / 2;
    const upper = last[series[0].key] >= last[series[1].key] ? 0 : 1;
    labelY[upper] = mid - 7;
    labelY[1 - upper] = mid + 7;
  }

  return (
    <div>
      {series.length > 1 && <div className="flex items-center gap-4 mb-2 text-xs text-zinc-400">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5 rounded-full" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>}
      <div ref={wrapRef} className="relative select-none" style={{ touchAction: 'pan-y' }}>
        <svg
          width={width}
          height={HEIGHT}
          tabIndex={0}
          role="img"
          aria-label={`Progress chart, ${points.length} sessions. Use arrow keys to step through.`}
          className="block outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 rounded-lg"
          onPointerMove={(e) => setHover(nearest(e.clientX))}
          onPointerDown={(e) => setHover(nearest(e.clientX))}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(null); }}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#27272a" strokeWidth="1" />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-zinc-500" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {t}
              </text>
            </g>
          ))}
          <text x={PAD.left} y={HEIGHT - 6} className="fill-zinc-500" fontSize="10" fontFamily="JetBrains Mono, monospace">
            {fmtDate(points[0].date)}
          </text>
          <text x={width - PAD.right} y={HEIGHT - 6} textAnchor="end" className="fill-zinc-500" fontSize="10" fontFamily="JetBrains Mono, monospace">
            {fmtDate(last.date)}
          </text>

          {hp && <line x1={x(hp.date)} x2={x(hp.date)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="#52525b" strokeWidth="1" />}

          {series.map((s, si) => (
            <g key={s.key}>
              <polyline
                points={points.map((p) => `${x(p.date)},${y(p[s.key])}`).join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {points.length <= 20 &&
                points.map((p, i) => (
                  <circle key={i} cx={x(p.date)} cy={y(p[s.key])} r={hover === i ? 5 : 4} fill={s.color} stroke="#141417" strokeWidth="2" />
                ))}
              {hover === null && (
                <text x={width - PAD.right + 6} y={labelY[si]} dy="0.32em" className="fill-zinc-300" fontSize="11" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                  {last[s.key]}
                </text>
              )}
            </g>
          ))}
          {hp && series.map((s) => (
            <circle key={s.key} cx={x(hp.date)} cy={y(hp[s.key])} r="5" fill={s.color} stroke="#141417" strokeWidth="2" />
          ))}
        </svg>

        {hp && (
          <div
            className="absolute top-0 pointer-events-none bg-zinc-950/95 border border-zinc-700/60 rounded-lg px-3 py-2 shadow-xl w-[140px]"
            style={{ left: tipLeft }}
            aria-live="polite"
          >
            <div className="text-[11px] text-zinc-500 mb-1">{fmtDate(hp.date, { weekday: 'short', month: 'short', day: 'numeric' })}</div>
            {series.map((s) => (
              <div key={s.key} className="flex items-center gap-2 text-xs">
                <span className="inline-block w-3 h-0.5 rounded-full" style={{ background: s.color }} />
                <span className="font-mono tabular-nums font-semibold text-zinc-100">{hp[s.key]}{unit}</span>
                <span className="text-zinc-500">{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
