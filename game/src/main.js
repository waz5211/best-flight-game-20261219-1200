// Aurora Post: Sky Courier — game state, flight model and main loop.
import { FLIGHT, WORLD, clamp, lerp, wrapDegrees } from './config.js';
import { FARM, forwardVector, clampToValley, distanceTo, isOnRunway } from './world.js';
import { checkMissions, judgeLanding, landingScore } from './missions.js';
import { renderScene } from './render.js';
import { drawHud, drawStartScreen, drawEndScreen, drawPaused } from './hud.js';
import { Controls } from './input.js';
import { SkyAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new SkyAudio();

function fitCanvas() {
  canvas.width = Math.max(960, window.innerWidth);
  canvas.height = Math.max(600, window.innerHeight);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function freshState() {
  return {
    mode: 'menu', // menu | flying | paused | ended
    camera: 'chase',
    timeOfDay: 'dawn',
    x: 0, z: 360, alt: 0,
    heading: 0, pitch: 0, roll: 0,
    speedKt: 0, throttle: 0, verticalSpeedFpm: 0,
    onGround: true, gearDown: true, flaps: false, brake: false,
    fuel: 100, hull: 100, stalled: false, windGust: 0,
    stageIndex: 0, ringsDone: 0, combo: 0,
    parcelsLeft: FLIGHT.parcelCount, parcel: null, parcelDelivered: false,
    score: 0, elapsed: 0, banner: '', bannerUntil: -1,
    won: false, endMessage: '', landingQuality: null,
    bestScore: loadBestScore(),
  };
}

function loadBestScore() {
  try {
    return Number(window.localStorage.getItem('aurora-post-best') || 0);
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    if (score > loadBestScore()) window.localStorage.setItem('aurora-post-best', String(score));
  } catch {
    // Storage may be unavailable; the game plays fine without it.
  }
}

let state = freshState();

// A scenic airborne backdrop behind the start menu.
function poseMenuBackdrop() {
  Object.assign(state, {
    x: -560, z: -760, alt: 680, heading: 14, pitch: 3, roll: 13,
    speedKt: 116, throttle: 0.78, verticalSpeedFpm: 420,
    onGround: false, gearDown: false, stageIndex: 1, fuel: 86,
  });
}
poseMenuBackdrop();

// Deterministic in-flight poses for screenshots: ?shot=cover|ring|approach|cockpit
// These start the real game mid-mission at a photogenic moment.
function applyShotPose(name) {
  const poses = {
    cover: {
      timeOfDay: 'dawn', camera: 'chase',
      x: -545, z: -820, alt: 645, heading: 3, pitch: 4, roll: 15,
      speedKt: 118, throttle: 0.8, verticalSpeedFpm: 460,
      stageIndex: 1, ringsDone: 0, score: 300, elapsed: 74,
      fuel: 84, hull: 100, gearDown: false,
      banner: 'Thread Pine Gate — centre hits build your combo!',
    },
    ring: {
      timeOfDay: 'day', camera: 'chase',
      x: 735, z: -1980, alt: 885, heading: 25, pitch: 2, roll: -17,
      speedKt: 124, throttle: 0.86, verticalSpeedFpm: 210,
      stageIndex: 1, ringsDone: 1, score: 1050, elapsed: 148,
      fuel: 71, hull: 100, gearDown: false, combo: 1,
      banner: 'Through Pine Gate! +400 — River Gate next.',
    },
    approach: {
      timeOfDay: 'golden', camera: 'chase',
      x: 340, z: 1450, alt: 520, heading: 358, pitch: -3, roll: -8,
      speedKt: 86, throttle: 0.34, verticalSpeedFpm: -520,
      stageIndex: 3, ringsDone: 3, score: 2750, elapsed: 312,
      fuel: 46, hull: 92, gearDown: true, flaps: true, parcelDelivered: true,
      banner: 'Final approach — gear down, flaps set, 86 kt.',
    },
    cockpit: {
      timeOfDay: 'dusk', camera: 'cockpit',
      x: 60, z: 2240, alt: 780, heading: 35, pitch: 1, roll: 9,
      speedKt: 108, throttle: 0.66, verticalSpeedFpm: 120,
      stageIndex: 2, ringsDone: 3, score: 2200, elapsed: 238,
      fuel: 58, hull: 100, gearDown: false,
      banner: 'Sunnybrook Farm ahead — Space drops the parcel.',
    },
  };
  const pose = poses[name];
  if (!pose) return false;
  state = freshState();
  Object.assign(state, pose, { mode: 'flying', onGround: false, bannerUntil: 9999 });
  return true;
}

const shotName = new URLSearchParams(window.location.search).get('shot');
const shotMode = shotName ? applyShotPose(shotName) : false;

function startFlight() {
  if (state.mode === 'flying') return;
  if (state.mode === 'paused') {
    state.mode = 'flying';
    return;
  }
  const best = state.bestScore;
  state = freshState();
  state.bestScore = best;
  state.mode = 'flying';
  state.banner = 'Cleared for take-off, Aurora Post. Wind calm, valley yours.';
  state.bannerUntil = 4.5;
  audio.ensureStarted();
  audio.chime([523.25, 783.99]);
}

function endRun(won, message) {
  state.mode = 'ended';
  state.won = won;
  state.endMessage = message;
  state.throttle = 0;
  saveBestScore(state.score);
  state.bestScore = Math.max(state.bestScore, state.score);
  if (audio.ctx) {
    if (won) audio.chime([659.25, 880, 1046.5, 1318.5]);
    else audio.thud();
  }
}

const controls = new Controls(canvas, {
  onAnyInput: () => audio.ensureStarted(),
  onStart: () => {
    if (state.mode === 'menu' || state.mode === 'ended') startFlight();
  },
  onRestart: () => {
    if (shotMode) return;
    state.mode = 'menu';
    startFlight();
  },
  onPause: () => {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'flying';
  },
  onMute: () => {
    const muted = audio.toggleMute();
    state.banner = muted ? 'Sound muted (M to unmute).' : 'Sound on.';
    state.bannerUntil = state.elapsed + 2;
  },
  onCamera: () => {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
  },
  onGear: () => {
    if (state.onGround && state.speedKt < 5) return;
    state.gearDown = !state.gearDown;
    state.banner = state.gearDown ? 'Gear down and locked.' : 'Gear up — cleaner, faster.';
    state.bannerUntil = state.elapsed + 2;
  },
  onFlaps: () => {
    state.flaps = !state.flaps;
    state.banner = state.flaps ? 'Flaps down — slower, steeper, steadier.' : 'Flaps up.';
    state.bannerUntil = state.elapsed + 2;
  },
  onDrop: () => dropParcel(),
});

function dropParcel() {
  if (state.mode !== 'flying' || state.onGround || state.parcel?.falling) return;
  if (state.parcelsLeft <= 0) {
    state.banner = 'No parcels left in the hold.';
    state.bannerUntil = state.elapsed + 2.4;
    return;
  }
  const fwd = forwardVector(state.heading);
  state.parcelsLeft -= 1;
  state.parcel = {
    falling: true,
    x: state.x, z: state.z, alt: Math.max(30, state.alt - 12),
    vx: fwd.x * state.speedKt * 0.75,
    vz: fwd.z * state.speedKt * 0.75,
    descent: 6,
  };
  state.banner = 'Parcel away!';
  state.bannerUntil = state.elapsed + 2;
}

function updateParcel(dt) {
  const parcel = state.parcel;
  if (!parcel || !parcel.falling) return;
  parcel.descent = Math.min(46, parcel.descent + 30 * dt);
  parcel.alt -= parcel.descent * dt;
  parcel.x += parcel.vx * dt;
  parcel.z += parcel.vz * dt;
  parcel.vx *= (1 - 0.55 * dt);
  parcel.vz *= (1 - 0.55 * dt);
  if (parcel.alt > 0) return;
  parcel.falling = false;
  parcel.alt = 0;
  const miss = distanceTo(parcel.x, parcel.z, FARM.x, FARM.z);
  if (miss <= FARM.radius) {
    state.parcelDelivered = true;
    const bonus = Math.round(650 - (miss / FARM.radius) * 320);
    state.score += bonus;
    state.banner = `Parcel in the circle, ${Math.round(miss)} m from centre! +${bonus}`;
    state.bannerUntil = state.elapsed + 4;
    audio.chime([880, 1174.66, 1567.98]);
  } else {
    state.banner = state.parcelsLeft > 0
      ? `Parcel landed ${Math.round(miss)} m from the farm — ${state.parcelsLeft} left, try again.`
      : 'Last parcel missed the farm. Head home and land safely.';
    state.bannerUntil = state.elapsed + 4;
    audio.thud();
    if (state.parcelsLeft <= 0 && state.stageIndex === 2) {
      state.stageIndex = 3;
    }
  }
}

function handleTouchdown() {
  const verdict = judgeLanding(state);
  const descent = -state.verticalSpeedFpm;
  if (state.stageIndex === 3) {
    if (verdict.ok) {
      state.onGround = true;
      state.alt = 0;
      state.pitch = 0;
      state.roll = 0;
      state.landingQuality = verdict.quality;
      state.banner = `${verdict.message} Roll out and brake (B).`;
      state.bannerUntil = state.elapsed + 4;
      audio.thud();
    } else {
      state.hull = Math.max(0, state.hull - 55);
      endRun(false, verdict.message);
    }
    return;
  }
  if (isOnRunway(state.x, state.z, 10) && state.gearDown && descent < 720) {
    state.onGround = true;
    state.alt = 0;
    state.pitch = 0;
    state.roll = 0;
    state.banner = 'Touch-and-go! Throttle up and climb away.';
    state.bannerUntil = state.elapsed + 3;
    audio.thud();
    return;
  }
  // Rough arrival away from the strip: bounce, take damage, keep flying if able.
  const damage = clamp(12 + descent / 28 + (state.gearDown ? 0 : 22), 12, 70);
  state.hull = Math.max(0, state.hull - damage);
  state.alt = 46;
  state.pitch = 9;
  state.speedKt *= 0.84;
  state.banner = state.gearDown
    ? 'Heavy bounce off the turf — hull damaged!'
    : 'Gear-up scrape — hull badly damaged!';
  state.bannerUntil = state.elapsed + 3.4;
  audio.thud();
  if (state.hull <= 0) endRun(false, 'The airframe gave up after that arrival.');
}

function updateFlight(dt) {
  const input = controls.read();
  state.brake = input.brake;
  state.elapsed += dt;

  // Wind gusts build and fade over the valley.
  const gustWave = Math.sin(state.elapsed / 7.3) + Math.sin(state.elapsed / 3.1 + 1.4) * 0.6;
  state.windGust = clamp((gustWave - 0.55) / 1.1, 0, 1);

  // Throttle lever.
  if (state.fuel > 0) {
    state.throttle = clamp(state.throttle + input.throttle * 0.55 * dt, 0, FLIGHT.maxThrottle);
  } else {
    state.throttle = 0;
  }
  state.fuel = Math.max(0, state.fuel - state.throttle * FLIGHT.fuelBurnPerSecond * dt * 3.2);

  // Attitude: controls move pitch/roll, stability eases them back.
  const pitchAuthority = state.onGround ? (state.speedKt > FLIGHT.rotateKt - 14 ? 1 : 0.15) : 1;
  state.pitch += input.pitch * 26 * pitchAuthority * dt;
  if (input.pitch === 0 && !state.onGround) state.pitch = lerp(state.pitch, 0, 0.35 * dt);
  state.pitch = clamp(state.pitch, -20, 24);

  state.roll += input.roll * 68 * dt;
  if (input.roll === 0) state.roll = lerp(state.roll, 0, 1.5 * dt);
  state.roll += Math.sin(state.elapsed * 2.7) * state.windGust * 9 * dt;
  state.roll = clamp(state.roll, -46, 46);

  // Speed: engine thrust versus drag, gravity along the flight path.
  const flapDrag = state.flaps ? 16 : 0;
  const gearDrag = state.gearDown ? 7 : 0;
  const brakeDrag = state.brake ? (state.onGround ? 46 : 22) : 0;
  let targetSpeed = 34 + state.throttle * (FLIGHT.maxSpeedKt - 30) - flapDrag - gearDrag;
  targetSpeed -= state.pitch * 2.1;
  if (state.fuel <= 0) targetSpeed = Math.min(targetSpeed, 72 - state.pitch * 2.4);
  const accelRate = state.onGround ? 0.16 : 0.11;
  state.speedKt += (targetSpeed - state.speedKt) * accelRate * dt * 3;
  state.speedKt -= brakeDrag * dt * (state.onGround ? 0.9 : 0.35);
  state.speedKt = clamp(state.speedKt, 0, FLIGHT.maxSpeedKt + 18);

  // Stall: too slow for the wing, nose drops and she sinks.
  const stallSpeed = FLIGHT.stallKt - (state.flaps ? 9 : 0);
  state.stalled = !state.onGround && state.speedKt < stallSpeed;
  if (state.stalled) {
    state.pitch = clamp(state.pitch - 17 * dt, -20, 24);
  }

  // Heading from bank plus rudder; gentle weathercocking in gusts.
  if (!state.onGround) {
    state.heading = wrapDegrees(state.heading + (state.roll * 0.52 + input.yaw * 8) * dt);
  } else if (state.speedKt > 4) {
    state.heading = wrapDegrees(state.heading + (input.yaw * 9 + input.roll * 5) * dt);
    state.roll = lerp(state.roll, 0, 4 * dt);
  }

  // Vertical motion.
  if (state.onGround) {
    state.verticalSpeedFpm = 0;
    state.alt = 0;
    if (state.pitch > 4 && state.speedKt >= FLIGHT.rotateKt) {
      state.onGround = false;
      state.alt = 6;
      state.banner = 'Rotate… and she flies!';
      state.bannerUntil = state.elapsed + 2.6;
    }
  } else {
    let vspeed = Math.sin((state.pitch * Math.PI) / 180) * state.speedKt * 62;
    if (state.stalled) vspeed -= 780;
    if (state.flaps) vspeed -= 60;
    state.verticalSpeedFpm = lerp(state.verticalSpeedFpm, vspeed, Math.min(1, 3.2 * dt));
    state.alt += (state.verticalSpeedFpm / 60) * dt;
    if (state.alt >= WORLD.ceilingFt) {
      state.alt = WORLD.ceilingFt;
      state.pitch = Math.min(state.pitch, 0);
    }
    if (state.alt <= 0) {
      state.alt = 0;
      handleTouchdown();
    }
  }

  // Horizontal motion (world units per second, arcade-scaled knots).
  const fwd = forwardVector(state.heading);
  const groundSpeed = state.speedKt * 0.98;
  state.x += fwd.x * groundSpeed * dt + state.windGust * 7 * dt;
  state.z += fwd.z * groundSpeed * dt;
  clampToValley(state);

  // Rolling to a stop after the final landing wins the run.
  if (state.onGround && state.landingQuality && state.speedKt < 9 && state.stageIndex === 3) {
    state.score += landingScore(state, state.landingQuality);
    endRun(true, 'Wheels stopped on the home strip. The mail is through!');
    return;
  }
  // Running off the end of the strip at speed hurts.
  if (state.onGround && state.speedKt > 40 && !isOnRunway(state.x, state.z, 130)) {
    state.hull = Math.max(0, state.hull - 9 * dt);
    state.speedKt -= 26 * dt;
    if (state.hull <= 0) endRun(false, 'You ploughed through the hedge at the field boundary.');
  }

  updateParcel(dt);
  checkMissions(state, audio);
  audio.update(state.throttle, state.speedKt, true);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  if (state.mode === 'flying' && !shotMode) {
    updateFlight(dt);
  } else if (state.mode === 'flying' && shotMode) {
    // Screenshot poses hold still so the render is deterministic, but the
    // propeller, rings and banner still animate from the frame clock.
    state.elapsed += dt * 0.001;
  }
  const view = renderScene(ctx, canvas, state, now);
  drawHud(ctx, view, state);
  if (state.mode === 'menu') drawStartScreen(ctx, view, state);
  if (state.mode === 'paused') drawPaused(ctx, view);
  if (state.mode === 'ended') drawEndScreen(ctx, view, state);
  requestAnimationFrame(frame);
}

// First paint synchronously so headless renders always have a frame.
const initialView = renderScene(ctx, canvas, state, performance.now());
drawHud(ctx, initialView, state);
if (state.mode === 'menu') drawStartScreen(ctx, initialView, state);
requestAnimationFrame(frame);
