// Aurora Post: Sky Courier — shared tuning constants and small helpers.

export const WORLD = {
  runwayLength: 980,
  runwayWidth: 96,
  fieldCell: 420,
  viewDistance: 6200,
  ceilingFt: 5200,
};

export const FLIGHT = {
  maxSpeedKt: 168,
  stallKt: 52,
  rotateKt: 62,
  cruiseKt: 112,
  maxThrottle: 1,
  fuelBurnPerSecond: 0.16,
  parcelCount: 3,
};

export const PALETTES = {
  dawn: {
    skyTop: '#2e5f9e', skyMid: '#7fb2dd', skyLow: '#f6c98b', sun: '#fff3c4',
    farMountain: '#6d84a8', nearMountain: '#49657f', ground: '#6f9a52',
    fog: 'rgba(246,201,139,0.20)', panel: '#17222e',
  },
  day: {
    skyTop: '#2567b8', skyMid: '#6db6ec', skyLow: '#d9f1ff', sun: '#fffbe8',
    farMountain: '#7d9bbd', nearMountain: '#527a68', ground: '#74a856',
    fog: 'rgba(217,241,255,0.16)', panel: '#14202c',
  },
  dusk: {
    skyTop: '#343a73', skyMid: '#8a6aa8', skyLow: '#ff9d6c', sun: '#ffd9a0',
    farMountain: '#5d5d8c', nearMountain: '#3e4d63', ground: '#5d854c',
    fog: 'rgba(255,157,108,0.20)', panel: '#1b1c2c',
  },
  golden: {
    skyTop: '#3a6ea8', skyMid: '#93c4e4', skyLow: '#ffe0a3', sun: '#fff6cf',
    farMountain: '#718fb0', nearMountain: '#4c6f5e', ground: '#7aa657',
    fog: 'rgba(255,224,163,0.18)', panel: '#18242e',
  },
};

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const degToRad = (deg) => (deg * Math.PI) / 180;
export const radToDeg = (rad) => (rad * 180) / Math.PI;

export function wrapDegrees(deg) {
  return ((deg % 360) + 360) % 360;
}

export function headingLabel(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(wrapDegrees(deg) / 45) % 8];
}

// Deterministic hash so the valley is identical on every load and in screenshots.
export function hash2(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
