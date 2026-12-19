// Heads-up display, lit instrument panel, minimap and menu screens.
import { PALETTES, clamp, formatClock, headingLabel, wrapDegrees } from './config.js';
import { RINGS, FARM, RUNWAY, bearingTo, distanceTo } from './world.js';
import { currentStage, currentTarget } from './missions.js';

function panelBox(ctx, x, y, w, h, fill = 'rgba(13,24,34,0.72)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(150,220,255,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function readout(ctx, x, y, label, value, unit, accent = '#aee6ff') {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(190,225,245,0.85)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px ui-monospace, Menlo, monospace';
  ctx.fillText(value, x, y + 32);
  const w = ctx.measureText(value).width;
  ctx.fillStyle = accent;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(unit, x + w + 6, y + 32);
}

export function drawHud(ctx, view, state) {
  const { width } = view;

  // Primary flight readouts, top-left.
  panelBox(ctx, 16, 16, 264, 104);
  readout(ctx, 30, 40, 'ALT', String(Math.max(0, Math.round(state.alt))), 'ft');
  readout(ctx, 150, 40, 'SPD', String(Math.round(state.speedKt)), 'kt');
  readout(ctx, 30, 92, 'HDG', String(Math.round(wrapDegrees(state.heading))).padStart(3, '0'), `° ${headingLabel(state.heading)}`);
  readout(ctx, 150, 92, 'V/S', `${state.verticalSpeedFpm >= 0 ? '+' : ''}${Math.round(state.verticalSpeedFpm / 10) * 10}`, 'fpm');

  // Throttle / fuel / hull bars under the readouts.
  panelBox(ctx, 16, 128, 264, 92);
  bar(ctx, 30, 146, 224, 'THROTTLE', state.throttle, '#ffd23e', `${Math.round(state.throttle * 100)}%`);
  bar(ctx, 30, 172, 224, 'FUEL', state.fuel / 100, state.fuel < 22 ? '#ff5a4e' : '#57d977', `${Math.round(state.fuel)}%`);
  bar(ctx, 30, 198, 224, 'HULL', state.hull / 100, state.hull < 35 ? '#ff5a4e' : '#6ec6ff', `${Math.round(state.hull)}%`);

  drawMissionBanner(ctx, view, state);
  drawMinimap(ctx, view, state);
  drawTargetArrow(ctx, view, state);
  drawWarnings(ctx, view, state);
  drawInstrumentPanel(ctx, view, state);

  // Score and clock, bottom-right above the panel.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score}   ·   ${formatClock(state.elapsed)}   ·   PARCELS ${state.parcelsLeft}`, width - 18, view.height - 162);
}

function bar(ctx, x, y, w, label, fraction, color, valueText) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(200,230,248,0.9)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 74, y - 7, w - 118, 13, 6);
  ctx.fill();
  ctx.fillStyle = color;
  if (fraction > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 74, y - 7, Math.max(8, (w - 118) * clamp(fraction, 0, 1)), 13, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText(valueText, x + w - 40, y + 4);
}

function drawMissionBanner(ctx, view, state) {
  const stage = currentStage(state);
  const target = currentTarget(state);
  const dist = Math.round(distanceTo(state.x, state.z, target.x, target.z) / 10) * 10;
  const w = Math.min(560, view.width - 560);
  const x = view.width / 2 - w / 2;
  panelBox(ctx, x, 16, w, 86, 'rgba(24,32,24,0.68)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(stage.title, view.width / 2, 43);
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.font = '14px system-ui, sans-serif';
  const progress = stage.id === 'rings' ? `  (${state.ringsDone}/3)` : '';
  ctx.fillText(`${target.label}${progress} · ${dist} m · target ${Math.round(target.alt)} ft`, view.width / 2, 66);
  ctx.fillStyle = 'rgba(220,240,255,0.82)';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText(stage.brief, view.width / 2, 87);

  if (state.elapsed < state.bannerUntil && state.banner) {
    const bw = Math.min(640, view.width - 120);
    panelBox(ctx, view.width / 2 - bw / 2, 112, bw, 40, 'rgba(90,55,10,0.78)');
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(state.banner, view.width / 2, 138);
  }
}

function drawMinimap(ctx, view, state) {
  const size = 178;
  const x = view.width - size - 16;
  const y = 16;
  panelBox(ctx, x, y, size, size + 24);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, size - 16, size - 16, 8);
  ctx.clip();
  ctx.fillStyle = '#5d8a4c';
  ctx.fillRect(x + 8, y + 8, size - 16, size - 16);
  const scale = (size - 16) / 7600;
  const mx = (wx) => x + size / 2 + (wx - state.x) * scale;
  const mz = (wz) => y + size / 2 + (wz - state.z) * scale;
  // River hint and runway.
  ctx.strokeStyle = '#6db6dd';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(mx(-1500), mz(-4200));
  ctx.quadraticCurveTo(mx(-900), mz(-1200), mx(-1400), mz(2200));
  ctx.stroke();
  ctx.fillStyle = '#39424b';
  ctx.fillRect(mx(RUNWAY.x) - 4, mz(-RUNWAY.length / 2), 8, RUNWAY.length * scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mx(RUNWAY.x) - 1, mz(-RUNWAY.length / 2), 2, RUNWAY.length * scale);
  // Farm drop zone.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(mx(FARM.x), mz(FARM.z), Math.max(6, FARM.radius * scale), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#b23a2e';
  ctx.fillRect(mx(FARM.x) - 5, mz(FARM.z) - 5, 10, 10);
  // Rings.
  RINGS.forEach((ring, i) => {
    ctx.strokeStyle = i < state.ringsDone ? '#7ee2a0' : i === state.ringsDone ? '#ffd23e' : '#ffb050';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mx(ring.x), mz(ring.z), 8, 0, Math.PI * 2);
    ctx.stroke();
  });
  // Aircraft arrow.
  ctx.translate(mx(state.x), mz(state.z));
  ctx.rotate((state.heading * Math.PI) / 180);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#17324a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(9, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(220,240,255,0.92)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VALLEY MAP · N ↑', x + size / 2, y + size + 16);
}

function drawTargetArrow(ctx, view, state) {
  const target = currentTarget(state);
  const bearing = bearingTo(state, target.x, target.z);
  let rel = ((bearing - state.heading + 540) % 360) - 180;
  const cx = view.width / 2;
  const cy = 182;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(13,24,34,0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate((rel * Math.PI) / 180);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(9, 8);
  ctx.lineTo(0, 2);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TARGET', cx, cy + 42);
}

function drawWarnings(ctx, view, state) {
  const warnings = [];
  if (state.stalled && !state.onGround) warnings.push({ text: '⚠ STALL — nose down, add power', color: '#ff5a4e' });
  if (state.fuel < 18 && state.fuel > 0) warnings.push({ text: 'LOW FUEL — head home', color: '#ffb050' });
  if (state.fuel <= 0) warnings.push({ text: 'ENGINE OUT — glide to the runway', color: '#ff5a4e' });
  if (state.stageIndex === 3 && !state.gearDown && state.alt < 700) warnings.push({ text: 'GEAR UP — press G before landing', color: '#ffb050' });
  if (state.windGust > 0.65) warnings.push({ text: 'WIND GUST', color: '#aee6ff' });
  warnings.forEach((warning, i) => {
    const y = view.height - 214 - i * 34;
    const w = 380;
    panelBox(ctx, view.width / 2 - w / 2, y - 24, w, 32, 'rgba(60,18,14,0.78)');
    ctx.fillStyle = warning.color;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(warning.text, view.width / 2, y - 2);
  });
  // Gear / flap / brake lamps.
  const lamps = [
    { label: state.gearDown ? 'GEAR ▼' : 'GEAR ▲', on: state.gearDown, color: '#57d977' },
    { label: state.flaps ? 'FLAPS' : 'FLAPS OFF', on: state.flaps, color: '#ffd23e' },
    { label: state.brake ? 'BRAKE' : 'BRAKE OFF', on: state.brake, color: '#ff8a5e' },
    { label: state.camera === 'cockpit' ? 'COCKPIT' : 'CHASE CAM', on: true, color: '#aee6ff' },
  ];
  lamps.forEach((lamp, i) => {
    const x = 16 + i * 118;
    const y = view.height - 188;
    panelBox(ctx, x, y, 108, 30, lamp.on ? 'rgba(20,44,30,0.8)' : 'rgba(13,24,34,0.62)');
    ctx.fillStyle = lamp.on ? lamp.color : 'rgba(200,215,225,0.55)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lamp.label, x + 54, y + 20);
  });
}

// ---- Lit instrument panel along the bottom of the screen ----

function gaugeFace(ctx, cx, cy, r, label) {
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r);
  grad.addColorStop(0, '#2b3d4c');
  grad.addColorStop(1, '#0d1620');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8fa5b5';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,140,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,240,255,0.9)';
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r - 15);
}

function needle(ctx, cx, cy, r, angle, color = '#ffd23e') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-3.4, 9);
  ctx.lineTo(0, -r + 9);
  ctx.lineTo(3.4, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8eef2';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

function ticks(ctx, cx, cy, r, count, startAngle, sweep, labels = null) {
  ctx.fillStyle = 'rgba(235,245,255,0.92)';
  ctx.strokeStyle = 'rgba(235,245,255,0.85)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i <= count; i += 1) {
    const a = startAngle + (i / count) * sweep;
    const inner = r - (i % 2 === 0 ? 13 : 8);
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * inner, cy - Math.cos(a) * inner);
    ctx.lineTo(cx + Math.sin(a) * (r - 5), cy - Math.cos(a) * (r - 5));
    ctx.stroke();
    if (labels && labels[i] !== undefined) {
      ctx.fillText(labels[i], cx + Math.sin(a) * (r - 24), cy - Math.cos(a) * (r - 24) + 4);
    }
  }
}

export function drawInstrumentPanel(ctx, view, state) {
  const palette = PALETTES[state.timeOfDay] || PALETTES.day;
  const { width, height } = view;
  const panelH = 148;
  const top = height - panelH;
  const grad = ctx.createLinearGradient(0, top, 0, height);
  grad.addColorStop(0, palette.panel);
  grad.addColorStop(1, '#0a121a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, width, panelH);
  ctx.fillStyle = 'rgba(255,205,120,0.75)';
  ctx.fillRect(0, top, width, 3);
  // Panel screws.
  ctx.fillStyle = '#5d7182';
  for (const x of [22, width / 2, width - 22]) {
    ctx.beginPath();
    ctx.arc(x, top + 16, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const cy = top + 76;
  const r = 56;
  const slots = [0.115, 0.27, 0.425, 0.58, 0.735, 0.89].map((f) => width * f);

  // 1 · Artificial horizon.
  let cx = slots[0];
  gaugeFace(ctx, cx, cy, r, 'ATTITUDE');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-state.roll * Math.PI) / 180);
  const pitchOffset = clamp(state.pitch * 1.7, -34, 34);
  ctx.fillStyle = '#4d9fd8';
  ctx.fillRect(-r, -r + pitchOffset, r * 2, r - pitchOffset);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-r, pitchOffset, r * 2, r);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r, pitchOffset - 1.5, r * 2, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  for (const dy of [-26, -13, 13, 26]) {
    ctx.beginPath();
    ctx.moveTo(-17, pitchOffset + dy);
    ctx.lineTo(17, pitchOffset + dy);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 10, cy);
  ctx.lineTo(cx - 10, cy + 8);
  ctx.moveTo(cx + 34, cy);
  ctx.lineTo(cx + 10, cy);
  ctx.lineTo(cx + 10, cy + 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // 2 · Airspeed.
  cx = slots[1];
  gaugeFace(ctx, cx, cy, r, 'KNOTS');
  ticks(ctx, cx, cy, r, 9, -2.35, 4.7, ['0', '', '40', '', '80', '', '120', '', '', '180']);
  // Green arc and stall band.
  ctx.strokeStyle = '#57d977';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 9, -Math.PI / 2 - 2.35 + (62 / 180) * 4.7, -Math.PI / 2 - 2.35 + (140 / 180) * 4.7);
  ctx.stroke();
  ctx.strokeStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 9, -Math.PI / 2 - 2.35, -Math.PI / 2 - 2.35 + (52 / 180) * 4.7);
  ctx.stroke();
  needle(ctx, cx, cy, r, -2.35 + (clamp(state.speedKt, 0, 180) / 180) * 4.7);

  // 3 · Altimeter (hundreds needle + thousands digital window).
  cx = slots[2];
  gaugeFace(ctx, cx, cy, r, 'ALTITUDE FT');
  ticks(ctx, cx, cy, r, 10, 0, Math.PI * 2, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '']);
  needle(ctx, cx, cy, r, ((state.alt % 1000) / 1000) * Math.PI * 2);
  needle(ctx, cx, cy, r * 0.62, ((state.alt % 10000) / 10000) * Math.PI * 2, '#aee6ff');
  ctx.fillStyle = '#0a121a';
  ctx.strokeStyle = '#8fa5b5';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(cx - 27, cy + 13, 54, 19, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8ef0b0';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.fillText(String(Math.max(0, Math.round(state.alt))), cx, cy + 27);

  // 4 · Compass card.
  cx = slots[3];
  gaugeFace(ctx, cx, cy, r, 'HEADING');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-state.heading * Math.PI) / 180);
  const cardinals = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
  cardinals.forEach((label, i) => {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = label === 'N' ? '#ff8a5e' : 'rgba(235,245,255,0.92)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, -r + 23);
    ctx.strokeStyle = 'rgba(235,245,255,0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -r + 7);
    ctx.lineTo(0, -r + 15);
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
  // Fixed lubber line and mini plane.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - r + 2);
  ctx.lineTo(cx + 8, cy - r + 2);
  ctx.lineTo(cx, cy - r + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 17);
  ctx.lineTo(cx, cy + 15);
  ctx.moveTo(cx - 19, cy - 3);
  ctx.lineTo(cx + 19, cy - 3);
  ctx.moveTo(cx - 10, cy + 13);
  ctx.lineTo(cx + 10, cy + 13);
  ctx.stroke();

  // 5 · Vertical speed.
  cx = slots[4];
  gaugeFace(ctx, cx, cy, r, 'VERT SPEED');
  ticks(ctx, cx, cy, r, 8, -Math.PI / 2 - 2.2, 4.4, ['-20', '', '-10', '', '0', '', '10', '', '20']);
  needle(ctx, cx, cy, r, -2.2 + ((clamp(state.verticalSpeedFpm, -2000, 2000) + 2000) / 4000) * 4.4, '#8ef0b0');

  // 6 · Fuel and throttle quadrant.
  cx = slots[5];
  gaugeFace(ctx, cx, cy, r, 'FUEL');
  ticks(ctx, cx, cy, r, 4, -2.1, 4.2, ['E', '¼', '½', '¾', 'F']);
  ctx.strokeStyle = '#ff5a4e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 9, -Math.PI / 2 - 2.1, -Math.PI / 2 - 2.1 + 0.84);
  ctx.stroke();
  needle(ctx, cx, cy, r, -2.1 + (clamp(state.fuel, 0, 100) / 100) * 4.2, state.fuel < 20 ? '#ff5a4e' : '#ffd23e');

  // Throttle lever between the last two gauges.
  const leverX = width * 0.812;
  ctx.fillStyle = '#0d1620';
  ctx.strokeStyle = '#8fa5b5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(leverX - 13, top + 24, 26, 104, 9);
  ctx.fill();
  ctx.stroke();
  const leverY = top + 112 - state.throttle * 76;
  ctx.strokeStyle = '#c8d4dc';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(leverX, top + 120);
  ctx.lineTo(leverX, leverY);
  ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.roundRect(leverX - 17, leverY - 11, 34, 22, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,240,255,0.9)';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', leverX, top + 142);
}

// ---- Menu / end screens (drawn over the live scene) ----

export function drawStartScreen(ctx, view, state) {
  const { width, height } = view;
  ctx.fillStyle = 'rgba(8,20,34,0.46)';
  ctx.fillRect(0, 0, width, height - 148);
  const boxW = Math.min(760, width - 80);
  const boxH = 430;
  const x = width / 2 - boxW / 2;
  const y = Math.max(28, (height - 148 - boxH) / 2);
  panelBox(ctx, x, y, boxW, boxH, 'rgba(10,26,42,0.88)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('AURORA POST', width / 2, y + 72);
  ctx.fillStyle = '#aee6ff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('S K Y   C O U R I E R', width / 2, y + 106);
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('The valley mail run: take off at dawn, thread the three courier rings,', width / 2, y + 146);
  ctx.fillText('drop the parcel on Sunnybrook Farm, and bring her home before the fuel runs dry.', width / 2, y + 172);

  ctx.textAlign = 'left';
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    ['W / S', 'throttle up / down'],
    ['↑ / ↓  or mouse', 'pitch (Down pulls the nose up)'],
    ['A / D or ← / →', 'bank and turn      Q / E rudder'],
    ['Space', 'drop parcel        F flaps · G gear · B brake'],
    ['C', 'chase / cockpit camera'],
    ['P pause · R restart · M mute', ''],
  ];
  lines.forEach(([key, what], i) => {
    const ly = y + 212 + i * 27;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px ui-monospace, monospace';
    ctx.fillText(key, x + 90, ly);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(what, x + 330, ly);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#57d977';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to fly', width / 2, y + boxH - 28);
  if (state.bestScore > 0) {
    ctx.fillStyle = 'rgba(220,240,255,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Best score so far: ${state.bestScore}`, width / 2, y + boxH - 58);
  }
}

export function drawEndScreen(ctx, view, state) {
  const { width, height } = view;
  ctx.fillStyle = state.won ? 'rgba(10,40,24,0.5)' : 'rgba(50,14,10,0.55)';
  ctx.fillRect(0, 0, width, height - 148);
  const boxW = Math.min(680, width - 80);
  const boxH = 330;
  const x = width / 2 - boxW / 2;
  const y = Math.max(40, (height - 148 - boxH) / 2);
  panelBox(ctx, x, y, boxW, boxH, 'rgba(10,26,42,0.9)');
  ctx.textAlign = 'center';
  ctx.fillStyle = state.won ? '#57d977' : '#ff8a5e';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(state.won ? 'MAIL DELIVERED!' : 'RUN OVER', width / 2, y + 70);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(state.endMessage || '', width / 2, y + 112);
  ctx.font = '16px system-ui, sans-serif';
  const rows = [
    `Rings threaded: ${state.ringsDone} / 3`,
    `Parcel: ${state.parcelDelivered ? 'delivered to Sunnybrook Farm' : 'not delivered'}`,
    `Fuel remaining: ${Math.round(state.fuel)}%    Hull: ${Math.round(state.hull)}%`,
    `Flight time: ${formatClock(state.elapsed)}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, width / 2, y + 156 + i * 28));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score}`, width / 2, y + boxH - 66);
  ctx.fillStyle = '#57d977';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R or ENTER to fly again', width / 2, y + boxH - 28);
}

export function drawPaused(ctx, view) {
  ctx.fillStyle = 'rgba(8,20,34,0.55)';
  ctx.fillRect(0, 0, view.width, view.height - 148);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('PAUSED', view.width / 2, view.height / 2 - 40);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to resume · R to restart', view.width / 2, view.height / 2);
}
