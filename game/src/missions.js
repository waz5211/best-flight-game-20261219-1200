// The courier route: take off, thread three rings, drop the parcel, land home.
import { RINGS, FARM, RUNWAY, distanceTo, isOnRunway } from './world.js';

export const STAGES = [
  {
    id: 'takeoff',
    title: 'MISSION 1 · TAKE OFF',
    brief: 'Full throttle (W), rotate at 62 kt with Down arrow, climb away north.',
    target: () => ({ x: 0, z: -1400, alt: 500, label: 'CLIMB OUT' }),
  },
  {
    id: 'rings',
    title: 'MISSION 2 · THREAD THE RINGS',
    brief: 'Fly through all three glowing courier rings. Centre hits earn combo points.',
    target: (state) => {
      const ring = RINGS[Math.min(state.ringsDone, RINGS.length - 1)];
      return { x: ring.x, z: ring.z, alt: ring.alt, label: ring.name.toUpperCase() };
    },
  },
  {
    id: 'drop',
    title: 'MISSION 3 · PARCEL DROP',
    brief: 'Line up over Sunnybrook Farm and press Space to drop the parcel in the circle.',
    target: () => ({ x: FARM.x, z: FARM.z, alt: 650, label: 'SUNNYBROOK FARM' }),
  },
  {
    id: 'land',
    title: 'MISSION 4 · BRING HER HOME',
    brief: 'Gear down (G), flaps (F), slow to under 95 kt and land on the runway.',
    target: () => ({ x: RUNWAY.x, z: RUNWAY.z, alt: 0, label: 'HOME RUNWAY' }),
  },
];

export function currentStage(state) {
  return STAGES[Math.min(state.stageIndex, STAGES.length - 1)];
}

export function currentTarget(state) {
  return currentStage(state).target(state);
}

// Returns an event string when a mission objective is completed this frame.
export function checkMissions(state, audio) {
  const stage = currentStage(state);

  if (stage.id === 'takeoff' && state.alt > 420 && !state.onGround) {
    advance(state, audio, 'Airborne! Now thread the three courier rings.');
    return 'takeoff-done';
  }

  if (stage.id === 'rings') {
    const ring = RINGS[state.ringsDone];
    if (ring) {
      const flat = distanceTo(state.x, state.z, ring.x, ring.z);
      const vertical = Math.abs(state.alt - ring.alt);
      if (flat < 150 && vertical < ring.radius) {
        const centred = flat < 70 && vertical < 70;
        state.combo = centred ? state.combo + 1 : 1;
        const points = 250 * state.combo + (centred ? 150 : 0);
        state.score += points;
        state.ringsDone += 1;
        state.banner = centred
          ? `Dead centre through ${ring.name}! +${points} (combo x${state.combo})`
          : `Through ${ring.name}! +${points}`;
        state.bannerUntil = state.elapsed + 3.4;
        if (audio) audio.chime(centred ? [880, 1174.66, 1567.98] : [784, 1046.5]);
        if (state.ringsDone >= RINGS.length) {
          advance(state, audio, 'All rings threaded. Deliver the parcel to Sunnybrook Farm.');
        }
        return 'ring';
      }
    }
  }

  if (stage.id === 'drop' && state.parcelDelivered) {
    advance(state, audio, 'Parcel delivered! Bring her home to the runway.');
    return 'drop-done';
  }

  return null;
}

function advance(state, audio, message) {
  state.stageIndex = Math.min(state.stageIndex + 1, STAGES.length - 1);
  state.score += 300;
  state.banner = message;
  state.bannerUntil = state.elapsed + 4;
  if (audio) audio.chime([659.25, 880, 1318.5]);
}

// Judge a touchdown. Returns { ok, quality, message }.
export function judgeLanding(state) {
  const onStrip = isOnRunway(state.x, state.z, 10);
  const descent = -state.verticalSpeedFpm;
  if (!state.gearDown) {
    return { ok: false, quality: 'belly', message: 'Belly landing — the gear was still up!' };
  }
  if (!onStrip) {
    return { ok: false, quality: 'field', message: 'Touchdown in a field, not on the runway.' };
  }
  if (descent > 950) {
    return { ok: false, quality: 'hard', message: 'That arrival bent the undercarriage.' };
  }
  if (state.speedKt > 108) {
    return { ok: false, quality: 'fast', message: 'Too fast — you ran out of runway.' };
  }
  if (descent < 260 && state.speedKt < 88) {
    return { ok: true, quality: 'butter', message: 'Greased it on. The postmaster applauds.' };
  }
  return { ok: true, quality: 'firm', message: 'Firm but fair. Home in one piece.' };
}

export function landingScore(state, quality) {
  const base = { butter: 900, firm: 600, fast: 120, hard: 80, field: 60, belly: 40 }[quality] || 0;
  return base + Math.round(state.fuel * 4) + Math.round(state.hull * 3);
}
