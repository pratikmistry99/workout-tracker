// Live heart rate helpers: Bluetooth heart rate monitors, zones, summaries.

export const bleSupported = () => typeof navigator !== 'undefined' && !!navigator.bluetooth?.requestDevice;

// Heart Rate Measurement characteristic (0x2A37): flags byte, then the
// rate as uint8, or uint16 little-endian when bit 0 of the flags is set.
export function parseHrMeasurement(view) {
  const flags = view.getUint8(0);
  return flags & 1 ? view.getUint16(1, true) : view.getUint8(1);
}

// Connects to a standard Bluetooth heart rate monitor (chest strap, or a
// watch in heart-rate broadcast mode). Must be called from a tap.
export async function connectBleMonitor({ onBpm, onDisconnect }) {
  const device = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
  device.addEventListener('gattserverdisconnected', () => onDisconnect?.());
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService('heart_rate');
  const ch = await service.getCharacteristic('heart_rate_measurement');
  ch.addEventListener('characteristicvaluechanged', (e) => {
    const bpm = parseHrMeasurement(e.target.value);
    if (bpm > 0) onBpm(bpm);
  });
  await ch.startNotifications();
  return {
    name: device.name || 'Heart rate monitor',
    disconnect: () => { try { device.gatt.disconnect(); } catch { /* already gone */ } },
  };
}

// Zones as a share of max heart rate.
export const ZONES = [
  { key: 'rest', label: 'Resting', from: 0, color: '#a1a1aa' },
  { key: 'light', label: 'Light', from: 0.5, color: '#38bdf8' },
  { key: 'moderate', label: 'Moderate', from: 0.7, color: '#a3e635' },
  { key: 'vigorous', label: 'Vigorous', from: 0.85, color: '#fb923c' },
  { key: 'peak', label: 'Peak', from: 0.95, color: '#f43f5e' },
];

export function zoneFor(bpm, maxHr) {
  const pct = bpm / (maxHr || 190);
  return [...ZONES].reverse().find((z) => pct >= z.from) || ZONES[0];
}

// Same shape as the Google workout summary, so history and charts treat
// both alike. series: one point per minute since `start`.
export function summarizeSamples(samples, start) {
  const s = samples.filter(([t]) => t >= start);
  if (s.length < 2) return null;
  const bpms = s.map(([, b]) => b);
  const buckets = new Map();
  for (const [t, b] of s) {
    const k = Math.max(0, Math.floor((t - start) / 60000));
    const v = buckets.get(k) || { sum: 0, n: 0 };
    v.sum += b; v.n += 1;
    buckets.set(k, v);
  }
  return {
    avg: Math.round(bpms.reduce((a, b) => a + b, 0) / bpms.length),
    max: Math.max(...bpms),
    min: Math.min(...bpms),
    samples: s.length,
    series: [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([m, v]) => [m, Math.round(v.sum / v.n)]),
  };
}
