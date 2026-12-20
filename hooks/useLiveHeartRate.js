import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHeartRate } from '../lib/googleHealth';
import { bleSupported, connectBleMonitor } from '../lib/heartRate';

const KEY = 'workout-livehr-v1';
const POLL_MS = 30000;
const KEEP_EVERY_MS = 5000; // Bluetooth sends ~1 reading a second; keep one per 5 s

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return v && Array.isArray(v.samples) ? v : { startedAt: null, samples: [] };
  } catch {
    return { startedAt: null, samples: [] };
  }
}

// Heart rate for the workout that started at `startedAt` (null when no
// workout is running). Readings come from a Bluetooth monitor when one is
// connected, otherwise from Google Health every 30 seconds while `visible`.
export function useLiveHeartRate({ startedAt, visible, googleConnected }) {
  const [store, setStore] = useState(load);
  const [latest, setLatest] = useState(null); // { bpm, t, source }
  const [ble, setBle] = useState({ status: 'idle', name: null, error: null });
  const [poll, setPoll] = useState({ status: 'idle', error: null, checkedAt: null });
  const bleRef = useRef(null);
  const storeRef = useRef(store);
  storeRef.current = store;

  const save = useCallback((next) => {
    storeRef.current = next;
    setStore(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full */ }
  }, []);

  // A new workout starts with no readings.
  useEffect(() => {
    if (startedAt && storeRef.current.startedAt !== startedAt) {
      save({ startedAt, samples: [] });
      setLatest(null);
    }
  }, [startedAt, save]);

  // Show the last stored reading after a reload.
  useEffect(() => {
    const last = store.samples[store.samples.length - 1];
    if (!latest && last && store.startedAt === startedAt) setLatest({ bpm: last[1], t: last[0], source: 'stored' });
  }, [store, startedAt, latest]);

  const add = useCallback((points, source) => {
    const cur = storeRef.current;
    if (!points.length || !cur.startedAt) return;
    const lastT = cur.samples.length ? cur.samples[cur.samples.length - 1][0] : 0;
    const fresh = points.filter(([t]) => t > lastT && t >= cur.startedAt - 120000);
    if (fresh.length) save({ ...cur, samples: [...cur.samples, ...fresh] });
    const [t, bpm] = points[points.length - 1];
    setLatest((prev) => (prev && prev.t > t ? prev : { bpm, t, source }));
  }, [save]);

  // ---- Bluetooth ----
  const lastKept = useRef(0);
  const connectBle = useCallback(async () => {
    setBle({ status: 'connecting', name: null, error: null });
    try {
      const conn = await connectBleMonitor({
        onBpm: (bpm) => {
          const t = Date.now();
          setLatest({ bpm, t, source: 'ble' });
          if (t - lastKept.current >= KEEP_EVERY_MS) {
            lastKept.current = t;
            add([[t, bpm]], 'ble');
          }
        },
        onDisconnect: () => {
          bleRef.current = null;
          setBle((b) => ({ status: 'idle', name: null, error: b.status === 'connected' ? 'Monitor disconnected' : null }));
        },
      });
      bleRef.current = conn;
      setBle({ status: 'connected', name: conn.name, error: null });
    } catch (e) {
      // Closing the device picker is not an error worth showing.
      const cancelled = e?.name === 'NotFoundError' || /cancel/i.test(e?.message || '');
      setBle({ status: 'idle', name: null, error: cancelled ? null : e?.message || 'Could not connect' });
    }
  }, [add]);

  const disconnectBle = useCallback(() => {
    bleRef.current?.disconnect();
    bleRef.current = null;
    setBle({ status: 'idle', name: null, error: null });
  }, []);

  // Let the strap go when the workout ends.
  useEffect(() => {
    if (!startedAt) disconnectBle();
  }, [startedAt, disconnectBle]);
  useEffect(() => () => bleRef.current?.disconnect(), []);

  // ---- Google Health polling ----
  const refresh = useCallback(async () => {
    const cur = storeRef.current;
    if (!cur.startedAt) return;
    const lastT = cur.samples.length ? cur.samples[cur.samples.length - 1][0] : 0;
    const since = Math.max(cur.startedAt - 120000, lastT + 1, Date.now() - 6 * 3600000 + 60000);
    setPoll((p) => ({ ...p, status: 'loading' }));
    const r = await fetchHeartRate(since);
    setPoll({ status: 'idle', error: r.ok ? null : r.error, checkedAt: Date.now() });
    if (r.ok) add(r.samples || [], 'google');
  }, [add]);

  const bleOn = ble.status === 'connected';
  useEffect(() => {
    if (!startedAt || !visible || !googleConnected || bleOn) return;
    refresh();
    const id = setInterval(() => document.visibilityState === 'visible' && refresh(), POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [startedAt, visible, googleConnected, bleOn, refresh]);

  const samples = store.startedAt === startedAt ? store.samples : [];
  return {
    latest: store.startedAt === startedAt ? latest : null,
    samples,
    ble: { ...ble, supported: bleSupported(), connect: connectBle, disconnect: disconnectBle },
    google: { ...poll, connected: googleConnected, refresh },
    // Samples of a workout that has just ended, read before state resets.
    samplesFor: (start) => (storeRef.current.startedAt === start ? storeRef.current.samples : []),
  };
}
