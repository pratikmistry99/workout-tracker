import { useState, useEffect, useCallback, useRef } from 'react';
import { beep, vibrate } from '../lib/sound';

const KEY = 'workout-rest-v1';

function loadTimer() {
  try {
    const t = JSON.parse(localStorage.getItem(KEY));
    if (t && t.endsAt > Date.now()) return t;
  } catch {}
  return null;
}

// The timer stores an absolute end time instead of counting ticks, so it stays
// correct when the phone locks, the tab is backgrounded, or the page reloads.
export function useRestTimer({ sound = true, haptics = true } = {}) {
  const [timer, setTimer] = useState(loadTimer); // { endsAt, initial } | null
  const [now, setNow] = useState(Date.now());
  const firedRef = useRef(false);
  const lastBeepRef = useRef(null);

  const save = (t) => {
    setTimer(t);
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
  };

  useEffect(() => {
    if (!timer) return;
    firedRef.current = false;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [timer]);

  const remainingMs = timer ? Math.max(0, timer.endsAt - now) : 0;
  const seconds = Math.ceil(remainingMs / 1000);

  // Countdown pips for the last 3 seconds, then a higher finishing tone.
  useEffect(() => {
    if (!timer || !sound || seconds > 3 || seconds < 1 || lastBeepRef.current === seconds) return;
    lastBeepRef.current = seconds;
    beep({ freq: 660, duration: 0.09 });
  }, [timer, seconds, sound]);

  useEffect(() => {
    if (timer && remainingMs === 0 && !firedRef.current) {
      firedRef.current = true;
      lastBeepRef.current = null;
      if (sound) beep({ freq: 1046, duration: 0.45, volume: 0.35 });
      if (haptics) vibrate([200, 100, 200, 100, 200]);
      save(null);
    }
  }, [timer, remainingMs, sound, haptics]);

  const start = useCallback((sec) => {
    lastBeepRef.current = null;
    save({ endsAt: Date.now() + sec * 1000, initial: sec });
  }, []);

  const stop = useCallback(() => save(null), []);

  const adjust = useCallback((delta) => {
    setTimer((t) => {
      if (!t) return t;
      const endsAt = Math.max(Date.now(), t.endsAt + delta * 1000);
      const left = Math.ceil((endsAt - Date.now()) / 1000);
      const next = { endsAt, initial: Math.max(t.initial, left) };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { seconds, initial: timer?.initial || 0, active: !!timer && seconds > 0, start, stop, adjust };
}
