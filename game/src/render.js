// Scene rendering: sky, mountains, projected valley, runway, rings, farm.
import { PALETTES, WORLD, clamp, hash2, lerp } from './config.js';
import {
  FIELD_COLORS, RINGS, FARM, RUNWAY, project, scatterAround,
  riverCenterX, roadPoints,
} from './world.js';
import { drawChasePlane, drawCockpit, drawParcel } from './aircraft.js';

export function makeView(canvas, state) {
  const width = canvas.width;
  const height = canvas.height;
  // Pitching up drops the horizon; banking tilts the whole world slightly.
  const horizonY = height * 0.44 + state.pitch * 4.2;
  return { width, height, horizonY };
}

function polygon(ctx, points, fill) {
  if (points.length < 3) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
}

function drawSky(ctx, view, state, palette, timeMs) {
  const { width, height, horizonY } = view;
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 60);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(1, palette.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, horizonY + 2);

  // Sun, placed by time of day and swung by heading so turns feel real.
  const sunBearing = { dawn: 52, day: 58, golden: 318, dusk: 332 }[state.timeOfDay] ?? 58;
  let rel = ((sunBearing - state.heading + 540) % 360) - 180;
  const sunX = width / 2 + rel * (width / 130);
  const sunY = horizonY - (state.timeOfDay === 'day' ? 250 : 118);
  if (sunX > -180 && sunX < width + 180) {
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.22, 'rgba(255,230,170,0.45)');
    glow.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Puffy clouds drifting with heading parallax.
  for (let i = 0; i < 12; i += 1) {
    const seed = hash2(i, 77);
    const drift = (timeMs / 90000 + seed) % 1.4;
    let cx = ((seed * 1.7 + drift - state.heading / 720) % 1.3) * width - width * 0.15;
    if (cx < -260) cx += width * 1.3;
    const cy = 36 + hash2(i, 31) * Math.max(60, horizonY - 150);
    const scale = 0.38 + hash2(i, 53) * 0.72;
    drawCloud(ctx, cx, cy, scale, state.timeOfDay === 'dusk' ? 'rgba(255,205,190,0.8)' : 'rgba(255,255,255,0.84)');
  }

  // Birds wheeling over the valley.
  ctx.strokeStyle = 'rgba(30,45,60,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const bx = ((hash2(i, 9) * width + timeMs / 60 + i * 130) % (width + 120)) - 60;
    const by = 90 + hash2(i, 14) * 110 + Math.sin(timeMs / 500 + i) * 6;
    const flap = Math.sin(timeMs / 140 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale * 0.72);
  ctx.fillStyle = color;
  const puffs = [[-52, 8, 34], [-18, -8, 44], [22, -12, 48], [58, 6, 34], [4, 12, 46]];
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(160,190,220,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 24, 72, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMountains(ctx, view, state, palette) {
  const { width, horizonY } = view;
  const layers = [
    { color: palette.farMountain, base: horizonY + 4, amp: 118, freq: 0.0042, seed: 3, snow: true },
    { color: palette.nearMountain, base: horizonY + 10, amp: 74, freq: 0.0075, seed: 11, snow: false },
  ];
  for (const layer of layers) {
    const offset = state.heading * 9 + layer.seed * 400;
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(-10, layer.base);
    const peaks = [];
    for (let x = -10; x <= width + 20; x += 26) {
      const n = Math.sin((x + offset) * layer.freq) * 0.55
        + Math.sin((x + offset) * layer.freq * 2.7 + 1.7) * 0.3
        + Math.sin((x + offset) * layer.freq * 6.1) * 0.15;
      const y = layer.base - layer.amp * (0.45 + Math.abs(n));
      peaks.push({ x, y });
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width + 10, layer.base);
    ctx.closePath();
    ctx.fill();
    if (layer.snow) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const peak of peaks) {
        if (peak.y < layer.base - layer.amp * 0.92) {
          ctx.beginPath();
          ctx.moveTo(peak.x - 17, peak.y + 20);
          ctx.lineTo(peak.x, peak.y - 2);
          ctx.lineTo(peak.x + 17, peak.y + 20);
          ctx.lineTo(peak.x + 6, peak.y + 13);
          ctx.lineTo(peak.x, peak.y + 19);
          ctx.lineTo(peak.x - 7, peak.y + 12);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }
}

function drawGround(ctx, view, state, palette) {
  const { width, height, horizonY } = view;
  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Patchwork fields: project each cell's corners, far cells first.
  const cell = WORLD.fieldCell;
  const range = 9;
  const cx = Math.floor(state.x / cell);
  const cz = Math.floor(state.z / cell);
  const cells = [];
  for (let gx = cx - range; gx <= cx + range; gx += 1) {
    for (let gz = cz - range; gz <= cz + range; gz += 1) {
      const mx = gx * cell + cell / 2;
      const mz = gz * cell + cell / 2;
      const dist = Math.hypot(mx - state.x, mz - state.z);
      if (dist < WORLD.viewDistance) cells.push({ gx, gz, dist });
    }
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const { gx, gz } of cells) {
    const x0 = gx * cell;
    const z0 = gz * cell;
    const corners = [
      project(state, view, x0, z0),
      project(state, view, x0 + cell, z0),
      project(state, view, x0 + cell, z0 + cell),
      project(state, view, x0, z0 + cell),
    ];
    if (corners.some((p) => !p)) continue;
    const tone = FIELD_COLORS[Math.floor(hash2(gx, gz) * FIELD_COLORS.length)];
    polygon(ctx, corners, tone);
    // Hedgerow edges.
    ctx.strokeStyle = 'rgba(52,84,40,0.55)';
    ctx.lineWidth = Math.max(1, corners[0].scale * 7);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.stroke();
    // Crop rows on some fields.
    if (hash2(gx * 3, gz * 5) > 0.55 && corners[0].forward < 2600) {
      ctx.strokeStyle = 'rgba(255,255,240,0.16)';
      ctx.lineWidth = 1.4;
      for (let r = 1; r < 5; r += 1) {
        const t = r / 5;
        ctx.beginPath();
        ctx.moveTo(lerp(corners[0].x, corners[3].x, t), lerp(corners[0].y, corners[3].y, t));
        ctx.lineTo(lerp(corners[1].x, corners[2].x, t), lerp(corners[1].y, corners[2].y, t));
        ctx.stroke();
      }
    }
  }

  drawRiver(ctx, view, state);
  drawRoad(ctx, view, state);
}

function ribbon(ctx, view, state, points, halfWidth, color) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * halfWidth;
    const nz = (dx / len) * halfWidth;
    const quad = [
      project(state, view, a.x - nx, a.z - nz),
      project(state, view, a.x + nx, a.z + nz),
      project(state, view, b.x + nx, b.z + nz),
      project(state, view, b.x - nx, b.z - nz),
    ];
    if (quad.some((p) => !p)) continue;
    polygon(ctx, quad, color);
  }
}

function drawRiver(ctx, view, state) {
  const points = [];
  for (let z = -4600; z <= 3200; z += 260) points.push({ x: riverCenterX(z), z });
  ribbon(ctx, view, state, points, 95, '#4f97c4');
  ribbon(ctx, view, state, points, 62, '#6db6dd');
  ribbon(ctx, view, state, points, 20, 'rgba(220,245,255,0.55)');
}

function drawRoad(ctx, view, state) {
  const points = roadPoints();
  ribbon(ctx, view, state, points, 34, '#8d8578');
  ribbon(ctx, view, state, points, 26, '#a89d8c');
}

function drawRunway(ctx, view, state, timeMs) {
  const halfL = RUNWAY.length / 2;
  const halfW = RUNWAY.width / 2;
  const corners = [
    project(state, view, -halfW, -halfL),
    project(state, view, halfW, -halfL),
    project(state, view, halfW, halfL),
    project(state, view, -halfW, halfL),
  ];
  if (corners.some((p) => !p)) {
    // Partially behind us: draw what projects.
    if (corners.filter(Boolean).length < 2) return;
  }
  if (corners.every(Boolean)) {
    polygon(ctx, corners, '#3d454e');
    ctx.strokeStyle = '#f5f2e6';
    ctx.lineWidth = Math.max(1.5, corners[0].scale * 4);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.stroke();
  }
  // Threshold piano keys, centreline dashes, touchdown zone.
  const strip = (x0, z0, x1, z1, color) => {
    const pts = [
      project(state, view, x0, z0), project(state, view, x1, z0),
      project(state, view, x1, z1), project(state, view, x0, z1),
    ];
    if (pts.every(Boolean)) polygon(ctx, pts, color);
  };
  for (let i = -3; i <= 3; i += 1) {
    if (i === 0) continue;
    strip(i * 12 - 4, -halfL + 18, i * 12 + 4, -halfL + 105, '#f5f2e6');
    strip(i * 12 - 4, halfL - 105, i * 12 + 4, halfL - 18, '#f5f2e6');
  }
  for (let z = -halfL + 150; z < halfL - 140; z += 110) {
    strip(-3.4, z, 3.4, z + 58, '#f8f5ea');
  }
  strip(-halfW + 8, -halfL + 190, -halfW + 20, -halfL + 300, '#f8f5ea');
  strip(halfW - 20, -halfL + 190, halfW - 8, -halfL + 300, '#f8f5ea');

  // Runway edge lights, amber and glowing at dawn/dusk.
  const lit = state.timeOfDay !== 'day';
  for (let z = -halfL; z <= halfL; z += 122) {
    for (const side of [-1, 1]) {
      const p = project(state, view, side * (halfW + 14), z, 6);
      if (!p || p.forward > 4200) continue;
      const r = clamp(p.scale * 7, 1.6, 7);
      if (lit) {
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
        glow.addColorStop(0, 'rgba(255,190,80,0.85)');
        glow.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffbe50';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PAPI lights beside the threshold.
  for (let i = 0; i < 4; i += 1) {
    const p = project(state, view, -halfW - 46 - i * 20, -halfL + 230, 8);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4040';
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(p.scale * 8, 2, 8), 0, Math.PI * 2);
    ctx.fill();
  }
  // Hangar and windsock beside the strip.
  drawBuilding(ctx, view, state, -330, 180, 1.9, '#b8543f', '#7c3a2a');
  drawBuilding(ctx, view, state, -330, -60, 1.4, '#d9c9a3', '#8a6f4d');
  const sockBase = project(state, view, 190, -260, 0);
  const sockTop = project(state, view, 190, -260, 95);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = Math.max(1.5, sockBase.scale * 5);
    ctx.beginPath();
    ctx.moveTo(sockBase.x, sockBase.y);
    ctx.lineTo(sockTop.x, sockTop.y);
    ctx.stroke();
    const flutter = Math.sin(timeMs / 220) * 4;
    ctx.fillStyle = '#ff7a2e';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + sockTop.scale * 58, sockTop.y + flutter + sockTop.scale * 8);
    ctx.lineTo(sockTop.x, sockTop.y + sockTop.scale * 20);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBuilding(ctx, view, state, wx, wz, size, wall, roof) {
  const base = project(state, view, wx, wz, 0);
  if (!base || base.forward > 5200) return;
  const w = clamp(base.scale * 120 * size, 3, 300);
  const h = w * 0.52;
  ctx.fillStyle = wall;
  ctx.fillRect(base.x - w / 2, base.y - h, w, h);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(base.x - w * 0.58, base.y - h);
  ctx.lineTo(base.x, base.y - h - w * 0.34);
  ctx.lineTo(base.x + w * 0.58, base.y - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,190,0.95)';
  const win = Math.max(1.5, w * 0.09);
  for (let i = -1; i <= 1; i += 1) {
    ctx.fillRect(base.x + i * w * 0.28 - win / 2, base.y - h * 0.62, win, win * 1.25);
  }
}

function drawScatter(ctx, view, state) {
  const items = scatterAround(state)
    .map((item) => ({ item, p: project(state, view, item.x, item.z, 0) }))
    .filter((entry) => entry.p && entry.p.forward < WORLD.viewDistance)
    .sort((a, b) => b.p.forward - a.p.forward);
  for (const { item, p } of items) {
    if (item.kind === 'tree') {
      const h = clamp(p.scale * 95 * item.size, 2, 190);
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(p.x - h * 0.045, p.y - h * 0.34, h * 0.09, h * 0.34);
      const greens = ['#2f6b3a', '#3a7d44', '#2a5f46', '#478a4c'];
      ctx.fillStyle = greens[Math.floor(item.tone * greens.length)];
      for (let layer = 0; layer < 3; layer += 1) {
        const w = h * (0.62 - layer * 0.15);
        const yBase = p.y - h * (0.28 + layer * 0.24);
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, yBase);
        ctx.lineTo(p.x, yBase - h * 0.42);
        ctx.lineTo(p.x + w / 2, yBase);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      const w = clamp(p.scale * 105 * item.size, 3, 240);
      const h = w * 0.58;
      const walls = ['#e8dcc2', '#d9b48f', '#c9d4d8', '#e3c8b0'];
      ctx.fillStyle = walls[Math.floor(item.tone * walls.length)];
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = item.tone > 0.5 ? '#a34a38' : '#6e5a4a';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.58, p.y - h);
      ctx.lineTo(p.x, p.y - h - w * 0.36);
      ctx.lineTo(p.x + w * 0.58, p.y - h);
      ctx.closePath();
      ctx.fill();
      if (w > 26) {
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(p.x - w * 0.3, p.y - h * 0.66, w * 0.16, w * 0.2);
        ctx.fillRect(p.x + w * 0.14, p.y - h * 0.66, w * 0.16, w * 0.2);
        ctx.fillStyle = '#5a4030';
        ctx.fillRect(p.x - w * 0.07, p.y - h * 0.52, w * 0.14, h * 0.52);
      }
    }
  }
}

function drawFarmTarget(ctx, view, state, timeMs) {
  // Barn, silo and the painted drop circle at Sunnybrook Farm.
  drawBuilding(ctx, view, state, FARM.x - 190, FARM.z - 120, 1.7, '#b23a2e', '#7c2a20');
  const silo = project(state, view, FARM.x - 60, FARM.z - 170, 0);
  if (silo && silo.forward < 5200) {
    const w = clamp(silo.scale * 46, 2, 90);
    const h = w * 3.1;
    ctx.fillStyle = '#cfd6da';
    ctx.fillRect(silo.x - w / 2, silo.y - h, w, h);
    ctx.fillStyle = '#9fb2ba';
    ctx.beginPath();
    ctx.arc(silo.x, silo.y - h, w / 2, Math.PI, 0);
    ctx.fill();
  }
  const centre = project(state, view, FARM.x, FARM.z, 0);
  if (!centre || centre.forward > 5600) return;
  const active = state.stageIndex === 2 && !state.parcelDelivered;
  const pulse = 1 + Math.sin(timeMs / 300) * 0.05;
  for (const [radius, color] of [[FARM.radius, active ? '#ffd23e' : 'rgba(255,255,255,0.65)'],
    [FARM.radius * 0.62, active ? '#ff7a2e' : 'rgba(255,255,255,0.45)'],
    [FARM.radius * 0.3, active ? '#e4572e' : 'rgba(255,255,255,0.4)']]) {
    const pts = [];
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 22) {
      const p = project(state, view,
        FARM.x + Math.cos(a) * radius * pulse, FARM.z + Math.sin(a) * radius * pulse, 2);
      if (p) pts.push(p);
    }
    if (pts.length > 8) {
      ctx.strokeStyle = color;
      ctx.lineWidth = clamp(centre.scale * 11, 2, 13);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }
  if (active) {
    // Light pillar so the drop zone reads from altitude.
    const top = project(state, view, FARM.x, FARM.z, 780);
    if (top) {
      const grad = ctx.createLinearGradient(0, top.y, 0, centre.y);
      grad.addColorStop(0, 'rgba(255,210,62,0)');
      grad.addColorStop(1, 'rgba(255,210,62,0.34)');
      ctx.fillStyle = grad;
      const w = clamp(centre.scale * 130, 6, 150);
      ctx.fillRect(centre.x - w / 2, top.y, w, centre.y - top.y);
    }
  }
}

function drawRings(ctx, view, state, timeMs) {
  RINGS.forEach((ring, index) => {
    const done = index < state.ringsDone;
    if (done && state.stageIndex > 1) return;
    const next = index === state.ringsDone && state.stageIndex === 1;
    const p = project(state, view, ring.x, ring.z, ring.alt);
    if (!p || p.forward > 6500) return;
    const radius = clamp(ring.radius * p.scale * 0.92, 6, 460);
    const squash = 0.94;
    const colors = done
      ? ['rgba(120,220,150,0.55)', 'rgba(190,255,210,0.5)']
      : next
        ? ['#ffd23e', '#fff3b0']
        : ['rgba(255,170,60,0.8)', 'rgba(255,220,150,0.7)'];
    // Outer glow.
    const glow = ctx.createRadialGradient(p.x, p.y, radius * 0.55, p.x, p.y, radius * 1.45);
    glow.addColorStop(0, 'rgba(255,210,62,0)');
    glow.addColorStop(0.72, next ? 'rgba(255,210,62,0.34)' : 'rgba(255,180,80,0.16)');
    glow.addColorStop(1, 'rgba(255,210,62,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius * 1.45, radius * 1.45 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ring body with a bright rim and rotating chevrons.
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = clamp(radius * 0.085, 3, 26);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius, radius * squash, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = colors[1];
    ctx.lineWidth = clamp(radius * 0.03, 1.5, 9);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius, radius * squash, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (next && radius > 34) {
      ctx.fillStyle = '#fff3b0';
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + timeMs / 1400;
        const cxp = p.x + Math.cos(a) * radius;
        const cyp = p.y + Math.sin(a) * radius * squash;
        ctx.save();
        ctx.translate(cxp, cyp);
        ctx.rotate(a + Math.PI / 2);
        const s = clamp(radius * 0.07, 4, 20);
        ctx.beginPath();
        ctx.moveTo(-s, s * 0.7);
        ctx.lineTo(0, -s);
        ctx.lineTo(s, s * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Name plate under the active ring.
      ctx.font = `bold ${clamp(radius * 0.16, 12, 30)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,30,40,0.62)';
      const label = ring.name.toUpperCase();
      const w = ctx.measureText(label).width + 22;
      ctx.fillRect(p.x - w / 2, p.y + radius * squash + 10, w, clamp(radius * 0.24, 20, 42));
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(label, p.x, p.y + radius * squash + 10 + clamp(radius * 0.18, 15, 30));
    }
  });
}

function drawParcelInFlight(ctx, view, state) {
  if (!state.parcel || !state.parcel.falling) return;
  const p = project(state, view, state.parcel.x, state.parcel.z, state.parcel.alt);
  if (!p) return;
  drawParcel(ctx, p.x, p.y, clamp(p.scale * 1.15, 0.35, 2.4));
}

export function renderScene(ctx, canvas, state, timeMs) {
  const view = makeView(canvas, state);
  const palette = PALETTES[state.timeOfDay] || PALETTES.day;

  ctx.save();
  // Gentle world tilt with bank, plus engine vibration at high throttle.
  const shake = state.onGround && state.speedKt > 8 ? Math.sin(timeMs / 24) * 1.1 : 0;
  ctx.translate(view.width / 2, view.horizonY);
  ctx.rotate((-state.roll * Math.PI) / 180 * 0.55);
  ctx.translate(-view.width / 2, -view.horizonY + shake);

  drawSky(ctx, view, state, palette, timeMs);
  drawMountains(ctx, view, state, palette);
  drawGround(ctx, view, state, palette);
  drawRunway(ctx, view, state, timeMs);
  drawFarmTarget(ctx, view, state, timeMs);
  drawScatter(ctx, view, state);
  drawRings(ctx, view, state, timeMs);
  drawParcelInFlight(ctx, view, state);

  // Distance haze at the horizon.
  const haze = ctx.createLinearGradient(0, view.horizonY - 46, 0, view.horizonY + 90);
  haze.addColorStop(0, 'rgba(255,255,255,0)');
  haze.addColorStop(0.5, palette.fog);
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-80, view.horizonY - 46, view.width + 160, 136);
  ctx.restore();

  // The aircraft itself is not banked twice: drawChasePlane applies full roll.
  if (state.camera === 'cockpit') {
    drawCockpit(ctx, view, state, timeMs);
  } else {
    drawChasePlane(ctx, view, state, timeMs);
  }
  return view;
}
