// The valley: runway, courier rings, the delivery farm, and camera projection.
import { WORLD, clamp, degToRad, hash2 } from './config.js';

export const RUNWAY = { x: 0, z: 0, length: WORLD.runwayLength, width: WORLD.runwayWidth };

export const RINGS = [
  { x: -350, z: -1750, alt: 620, radius: 150, name: 'Pine Gate' },
  { x: 950, z: -2750, alt: 860, radius: 145, name: 'River Gate' },
  { x: 1750, z: -1450, alt: 700, radius: 150, name: 'Mill Gate' },
];

export const FARM = { x: 1450, z: 250, radius: 260, name: 'Sunnybrook Farm' };

export const FIELD_COLORS = [
  '#7cab54', '#8fba5e', '#679a4b', '#a9bd63', '#7fae62',
  '#95b957', '#c2b06a', '#6da055', '#86b468', '#759f4e',
];

// Heading 0 = north (-Z), 90 = east (+X). Altitude is kept in feet-ish units;
// horizontal world units are roughly metres, scaled for arcade readability.
export function forwardVector(headingDeg) {
  const h = degToRad(headingDeg);
  return { x: Math.sin(h), z: -Math.cos(h) };
}

export function rightVector(headingDeg) {
  const h = degToRad(headingDeg);
  return { x: Math.cos(h), z: Math.sin(h) };
}

// Project a world point into screen space for the chase / cockpit camera.
// Returns null when the point is behind the camera.
export function project(state, view, wx, wz, altFt = 0) {
  const fwd = forwardVector(state.heading);
  const right = rightVector(state.heading);
  const dx = wx - state.x;
  const dz = wz - state.z;
  const forward = dx * fwd.x + dz * fwd.z;
  const side = dx * right.x + dz * right.z;
  if (forward < 18) return null;
  const focal = view.height * 1.05;
  const horizon = view.horizonY;
  const heightAboveGround = state.alt - altFt;
  return {
    x: view.width / 2 + (side / forward) * focal,
    y: horizon + (heightAboveGround / forward) * focal * 0.62,
    forward,
    side,
    scale: focal / forward,
  };
}

export function isOnRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + margin
    && Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + margin;
}

export function distanceTo(x1, z1, x2, z2) {
  return Math.hypot(x2 - x1, z2 - z1);
}

export function bearingTo(state, wx, wz) {
  const dx = wx - state.x;
  const dz = wz - state.z;
  return ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
}

// Scattered trees and houses in the cells around the aircraft, generated
// deterministically from cell coordinates so nothing needs storing.
export function scatterAround(state, radiusCells = 5) {
  const cell = WORLD.fieldCell;
  const cx = Math.floor(state.x / cell);
  const cz = Math.floor(state.z / cell);
  const items = [];
  for (let gx = cx - radiusCells; gx <= cx + radiusCells; gx += 1) {
    for (let gz = cz - radiusCells; gz <= cz + radiusCells; gz += 1) {
      const roll = hash2(gx, gz);
      const baseX = gx * cell;
      const baseZ = gz * cell;
      // Keep the runway strip and its approach clear of obstacles.
      if (Math.abs(baseX + cell / 2) < 260 && Math.abs(baseZ) < 1500) continue;
      if (roll < 0.62) {
        const count = 2 + Math.floor(hash2(gx * 3, gz * 7) * 4);
        for (let i = 0; i < count; i += 1) {
          items.push({
            kind: 'tree',
            x: baseX + hash2(gx * 13 + i, gz * 17) * cell,
            z: baseZ + hash2(gx * 19, gz * 23 + i) * cell,
            size: 0.8 + hash2(gx + i * 31, gz) * 0.7,
            tone: hash2(gx * 5 + i, gz * 11),
          });
        }
      } else if (roll < 0.78) {
        items.push({
          kind: 'house',
          x: baseX + 90 + hash2(gx * 29, gz * 3) * (cell - 180),
          z: baseZ + 90 + hash2(gx * 7, gz * 37) * (cell - 180),
          size: 0.9 + hash2(gx, gz * 41) * 0.5,
          tone: hash2(gx * 43, gz),
        });
      }
    }
  }
  return items;
}

export function riverCenterX(z) {
  return -1250 + Math.sin(z / 900) * 420 + Math.sin(z / 310) * 90;
}

export function roadPoints() {
  // A country road running south from the airfield, then bending east to the farm.
  const pts = [];
  for (let z = -3200; z <= 900; z += 200) {
    pts.push({ x: 520 + Math.sin(z / 700) * 160, z });
  }
  for (let x = 700; x <= 1500; x += 200) {
    pts.push({ x, z: 900 - (x - 700) * 0.55 });
  }
  return pts;
}

export function clampToValley(state) {
  state.x = clamp(state.x, -5200, 5200);
  state.z = clamp(state.z, -5600, 4200);
}
