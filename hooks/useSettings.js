import { useState, useCallback } from 'react';

const KEY = 'workout-settings-v1';
export const DEFAULT_SETTINGS = {
  sound: true, // beeps for the last 3 seconds of rest
  vibrate: true,
  wakeLock: true, // keep the screen on during a workout
  autoRest: true, // start the rest timer when a set is logged
  weightStep: 5,
  maxHr: 190, // for heart rate zones
};

function load() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load);
  const update = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  return [settings, update];
}
