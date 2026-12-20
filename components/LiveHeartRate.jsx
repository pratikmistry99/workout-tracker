import React, { useEffect, useState } from 'react';
import { Heart, Bluetooth, Watch, RefreshCw, Loader2, Minus, Plus } from 'lucide-react';
import { Sheet } from './ui';
import { HeartRateChart } from './HealthCard';
import { ZONES, zoneFor, summarizeSamples } from '../lib/heartRate';
import { ERROR_TEXT } from '../lib/googleHealth';

// Re-render every few seconds so "x min ago" stays true.
function useNow(ms = 5000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

const FRESH_MS = 90000; // older than this, the reading is shown as stale

function ago(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 10) return 'now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`;
}

export function heartState(hr, maxHr, now) {
  const l = hr.latest;
  if (!l) return null;
  const age = now - l.t;
  return { bpm: l.bpm, age, fresh: age < FRESH_MS, zone: zoneFor(l.bpm, maxHr) };
}

// The heart beats at the measured rate while the reading is fresh.
function BeatingHeart({ bpm, active, className }) {
  return (
    <Heart
      className={`${className} ${active ? 'animate-heartbeat' : ''}`}
      style={active ? { animationDuration: `${60 / Math.min(220, Math.max(40, bpm))}s` } : undefined}
      fill="currentColor"
    />
  );
}

// Compact reading for the workout header.
export function HeartChip({ hr, maxHr, onClick }) {
  const now = useNow();
  const s = heartState(hr, maxHr, now);
  const waiting = hr.ble.status === 'connecting' || (hr.google.status === 'loading' && !s);
  return (
    <button
      onClick={onClick}
      aria-label={s ? `Heart rate ${s.bpm} bpm, ${s.zone.label}. Open heart rate` : 'Heart rate'}
      className="flex items-center gap-1 rounded-full px-2 py-1 -my-1 bg-white/[0.06] active:bg-white/15"
    >
      {s ? (
        <>
          <BeatingHeart bpm={s.bpm} active={s.fresh} className={`w-3 h-3 ${s.fresh ? 'text-rose-500' : ''}`} />
          <span className={`font-mono tabular-nums font-semibold ${s.fresh ? 'text-zinc-100' : 'text-zinc-500'}`}>{s.bpm}</span>
          {s.fresh
            ? <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.zone.color }} />
            : <span className="text-zinc-600">{ago(s.age)}</span>}
        </>
      ) : waiting ? (
        <><Loader2 className="w-3 h-3 animate-spin" /> <span>HR</span></>
      ) : (
        <><Heart className="w-3 h-3" /> <span>Heart rate</span></>
      )}
    </button>
  );
}

// Small reading for the rest timer: how far you've come down.
export function RestHeart({ hr, maxHr, big = false }) {
  const now = useNow(2000);
  const s = heartState(hr, maxHr, now);
  if (!s || !s.fresh) return null;
  return (
    <div className={`flex items-center gap-1.5 ${big ? 'text-lg' : 'text-xs'}`} aria-label={`Heart rate ${s.bpm} bpm`}>
      <BeatingHeart bpm={s.bpm} active className={`${big ? 'w-5 h-5' : 'w-3 h-3'} text-rose-500`} />
      <span className="font-mono tabular-nums font-semibold text-zinc-100">{s.bpm}</span>
      <span className="text-zinc-500">bpm</span>
    </div>
  );
}

function ZoneBar({ bpm, maxHr }) {
  const pct = Math.min(1, bpm / maxHr);
  const pos = ((Math.max(0.4, pct) - 0.4) / 0.6) * 100; // bar spans 40–100% of max
  return (
    <div className="mt-5">
      <div className="relative">
        <div className="flex h-2 gap-[2px] rounded-full overflow-hidden">
          {ZONES.map((z, i) => {
            const from = Math.max(0.4, z.from);
            const to = ZONES[i + 1]?.from ?? 1;
            return <div key={z.key} style={{ width: `${((to - from) / 0.6) * 100}%`, background: z.color, opacity: 0.85 }} />;
          })}
        </div>
        <div
          className="absolute -top-1 w-1 h-4 rounded-full bg-white ring-2 ring-ink-800 transition-all duration-500"
          style={{ left: `calc(${pos}% - 2px)` }}
        />
      </div>
      <div className="relative h-4 text-[10px] text-zinc-500 font-mono mt-1.5" aria-hidden>
        {ZONES.slice(1).map((z) => (
          <span key={z.key} className="absolute -translate-x-1/2" style={{ left: `${((z.from - 0.4) / 0.6) * 100}%` }}>{Math.round(maxHr * z.from)}</span>
        ))}
      </div>
    </div>
  );
}

export function HeartRateSheet({ hr, maxHr, startedAt, onMaxHr, onClose, onConnectGoogle }) {
  const now = useNow(1000);
  const s = heartState(hr, maxHr, now);
  const summary = summarizeSamples(hr.samples, startedAt);
  const via = hr.latest?.source === 'ble' ? hr.ble.name : 'Google Health';

  return (
    <Sheet title="Heart rate" onClose={onClose}>
      {s ? (
        <div>
          <div className="flex items-end gap-3">
            <BeatingHeart bpm={s.bpm} active={s.fresh} className="w-9 h-9 text-rose-500 mb-3" />
            <div className={`num text-[76px] font-bold leading-none ${s.fresh ? '' : 'text-zinc-500'}`}>{s.bpm}</div>
            <div className="mb-2.5">
              <div className="font-semibold" style={{ color: s.zone.color }}>{s.zone.label}</div>
              <div className="text-xs text-zinc-500">bpm · {Math.round((s.bpm / maxHr) * 100)}% of max</div>
            </div>
          </div>
          <div className="text-xs text-zinc-500 mt-2">
            {ago(s.age) === 'now' ? 'Live' : `Last reading ${ago(s.age)}`} · via {via}
          </div>
          <ZoneBar bpm={s.bpm} maxHr={maxHr} />
        </div>
      ) : (
        <div className="text-sm text-zinc-400">No readings yet for this workout.</div>
      )}

      {summary && (
        <div className="mt-5">
          <div className="flex gap-6">
            <div><div className="num text-2xl font-bold">{summary.avg}</div><div className="text-[11px] text-zinc-500">avg bpm</div></div>
            <div><div className="num text-2xl font-bold">{summary.max}</div><div className="text-[11px] text-zinc-500">max bpm</div></div>
          </div>
          {summary.series.length > 1 && <HeartRateChart series={summary.series} avg={summary.avg} />}
        </div>
      )}

      <div className="label mt-6 mb-2">Sources</div>
      <div className="space-y-2">
        <div className="rounded-2xl bg-white/[0.04] p-3.5">
          <div className="flex items-center gap-3">
            <Bluetooth className="w-5 h-5 text-sky-400 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold">Bluetooth monitor</div>
              <div className="text-xs text-zinc-500">
                {hr.ble.status === 'connected' ? `${hr.ble.name} · live` : 'Chest strap or a watch broadcasting heart rate'}
              </div>
            </div>
            {hr.ble.supported && (hr.ble.status === 'connected' ? (
              <button onClick={hr.ble.disconnect} className="chip h-9">Disconnect</button>
            ) : (
              <button onClick={hr.ble.connect} disabled={hr.ble.status === 'connecting'} className="chip chip-on h-9">
                {hr.ble.status === 'connecting' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Connect'}
              </button>
            ))}
          </div>
          {!hr.ble.supported && (
            <p className="text-xs text-zinc-500 mt-2 leading-relaxed">
              Safari on iPhone can't connect to Bluetooth monitors. Open this app in Chrome on Android, or in the Bluefy browser on iPhone, to use one.
            </p>
          )}
          {hr.ble.error && <p className="text-xs text-rose-400 mt-2">{hr.ble.error}</p>}
        </div>

        <div className="rounded-2xl bg-white/[0.04] p-3.5">
          <div className="flex items-center gap-3">
            <Watch className="w-5 h-5 text-lime-400 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold">Google Health</div>
              <div className="text-xs text-zinc-500">
                {!hr.google.connected ? 'Not connected'
                  : hr.ble.status === 'connected' ? 'Paused while Bluetooth is live'
                    : hr.google.error ? ERROR_TEXT[hr.google.error] || 'Could not check'
                      : hr.google.checkedAt ? `Checked ${ago(now - hr.google.checkedAt)} · every 30 s` : 'Checking…'}
              </div>
            </div>
            {hr.google.connected ? (
              <button onClick={hr.google.refresh} aria-label="Check Google Health now" className="icon-btn h-9 w-9">
                <RefreshCw className={`w-4 h-4 ${hr.google.status === 'loading' ? 'animate-spin' : ''}`} />
              </button>
            ) : onConnectGoogle && (
              <button onClick={onConnectGoogle} className="chip chip-on h-9">Connect</button>
            )}
          </div>
          {hr.google.connected && hr.ble.status !== 'connected' && (
            <p className="text-xs text-zinc-500 mt-2 leading-relaxed">
              Readings appear after your watch uploads them, usually a few minutes behind. Open the Google Health app to upload the latest now.
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mt-5">
        <div>
          <div className="text-sm font-semibold">Max heart rate</div>
          <div className="text-xs text-zinc-500">Sets your zones. 220 − age is a rough guess.</div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => onMaxHr(Math.max(140, maxHr - 1))} aria-label="Lower max heart rate" className="icon-btn h-10 w-10"><Minus className="w-4 h-4" /></button>
          <span className="num text-xl font-bold w-12 text-center">{maxHr}</span>
          <button onClick={() => onMaxHr(Math.min(230, maxHr + 1))} aria-label="Raise max heart rate" className="icon-btn h-10 w-10"><Plus className="w-4 h-4" /></button>
        </div>
      </div>
    </Sheet>
  );
}
