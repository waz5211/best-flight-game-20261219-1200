// Drawing the courier plane itself: chase view, cockpit nose, and parcel.

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Rear three-quarter chase view. The nose points up-screen (away from camera),
// the tail is nearest the viewer, so the tailplane reads large and low.
export function drawChasePlane(ctx, view, state, timeMs) {
  const cx = view.width / 2;
  const cy = view.height * 0.545 + state.pitch * 2.2;
  const s = Math.min(view.width, view.height) / 765;
  const bank = (state.roll * Math.PI) / 180;

  // Soft shadow far below when low over the ground.
  if (state.alt < 900) {
    const shadowY = view.horizonY + 190 + (900 - state.alt) * 0.12;
    ctx.save();
    ctx.fillStyle = 'rgba(20,40,20,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 60, Math.min(view.height - 150, shadowY), 150 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  ctx.scale(s, s * (1 - Math.abs(state.pitch) * 0.002));

  // Main wing (behind fuselage, slightly swept, cream with teal tips).
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#0f7d86');
  wingGrad.addColorStop(0.18, '#f3ead2');
  wingGrad.addColorStop(0.5, '#fff7e0');
  wingGrad.addColorStop(0.82, '#f3ead2');
  wingGrad.addColorStop(1, '#0f7d86');
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = 'rgba(60,50,30,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-268, 26);
  ctx.quadraticCurveTo(-270, 2, -238, -8);
  ctx.lineTo(-52, -30);
  ctx.lineTo(52, -30);
  ctx.lineTo(238, -8);
  ctx.quadraticCurveTo(270, 2, 268, 26);
  ctx.quadraticCurveTo(150, 40, 52, 34);
  ctx.lineTo(-52, 34);
  ctx.quadraticCurveTo(-150, 40, -268, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Aileron hinge lines and roundels.
  ctx.strokeStyle = 'rgba(90,80,60,0.5)';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 110, 30);
    ctx.lineTo(side * 240, 16);
    ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.arc(side * 185, 8, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath();
    ctx.arc(side * 185, 8, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tailplane.
  ctx.fillStyle = '#f3ead2';
  ctx.strokeStyle = 'rgba(60,50,30,0.45)';
  ctx.beginPath();
  ctx.moveTo(-118, 128);
  ctx.quadraticCurveTo(-120, 108, -96, 104);
  ctx.lineTo(-26, 96);
  ctx.lineTo(26, 96);
  ctx.lineTo(96, 104);
  ctx.quadraticCurveTo(120, 108, 118, 128);
  ctx.quadraticCurveTo(60, 140, 0, 138);
  ctx.quadraticCurveTo(-60, 140, -118, 128);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f7d86';
  ctx.fillRect(-118, 112, 26, 18);
  ctx.fillRect(92, 112, 26, 18);

  // Fuselage: tapered body from tail (near, bottom) to nose (far, top).
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, '#cbbd97');
  bodyGrad.addColorStop(0.32, '#fff3d6');
  bodyGrad.addColorStop(0.55, '#fffaf0');
  bodyGrad.addColorStop(1, '#b7a67f');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -168);
  ctx.bezierCurveTo(30, -160, 44, -110, 46, -40);
  ctx.bezierCurveTo(47, 40, 34, 110, 18, 146);
  ctx.quadraticCurveTo(0, 156, -18, 146);
  ctx.bezierCurveTo(-34, 110, -47, 40, -46, -40);
  ctx.bezierCurveTo(-44, -110, -30, -160, 0, -168);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,66,40,0.5)';
  ctx.stroke();

  // Courier stripe along the spine.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-7, -150);
  ctx.lineTo(7, -150);
  ctx.lineTo(10, 130);
  ctx.quadraticCurveTo(0, 140, -10, 130);
  ctx.closePath();
  ctx.fill();

  // Vertical fin.
  ctx.fillStyle = '#0f7d86';
  ctx.beginPath();
  ctx.moveTo(-6, 86);
  ctx.quadraticCurveTo(0, 44, 8, 80);
  ctx.lineTo(14, 138);
  ctx.quadraticCurveTo(0, 146, -14, 138);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AP', 0, 122);

  // Canopy glass with a sky reflection streak.
  const glass = ctx.createLinearGradient(-30, -105, 30, -35);
  glass.addColorStop(0, '#9fd8f2');
  glass.addColorStop(0.45, '#2c6e9e');
  glass.addColorStop(1, '#173f5e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -68, 27, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,60,0.7)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-13, -100);
  ctx.quadraticCurveTo(-20, -70, -12, -44);
  ctx.stroke();
  // Canopy frame bars.
  ctx.strokeStyle = 'rgba(30,50,70,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-27, -68);
  ctx.lineTo(27, -68);
  ctx.moveTo(0, -112);
  ctx.lineTo(0, -26);
  ctx.stroke();

  // Engine cowling and exhausts.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.ellipse(0, -150, 30, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,66,40,0.55)';
  ctx.stroke();
  ctx.fillStyle = '#5a5148';
  ctx.beginPath();
  ctx.ellipse(-24, -132, 6, 10, 0.4, 0, Math.PI * 2);
  ctx.ellipse(24, -132, 6, 10, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Spinning propeller: translucent disc plus two blurred blades.
  const propAngle = (timeMs / 9) % Math.PI;
  ctx.fillStyle = 'rgba(230,238,244,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -172, 96, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,246,250,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -172, 96, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -172);
  ctx.rotate(propAngle * 0.16);
  ctx.fillStyle = 'rgba(52,44,36,0.55)';
  roundedRect(ctx, -94, -5, 188, 10, 5);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.ellipse(0, -172, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Landing gear when lowered.
  if (state.gearDown) {
    ctx.strokeStyle = '#3c4650';
    ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, 26);
      ctx.lineTo(side * 58, 74);
      ctx.stroke();
      ctx.fillStyle = '#22282e';
      ctx.beginPath();
      ctx.ellipse(side * 60, 84, 13, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cfd6dc';
      ctx.beginPath();
      ctx.arc(side * 60, 84, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Navigation lights: red port, green starboard, white tail strobe.
  const strobe = Math.floor(timeMs / 480) % 2 === 0;
  const lights = [
    { x: -266, y: 14, color: '#ff3b30' },
    { x: 266, y: 14, color: '#2ee66b' },
  ];
  for (const light of lights) {
    const glow = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, 26);
    glow.addColorStop(0, light.color);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = light.color;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (strobe) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(0, 148, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// Cockpit view furniture: nose, prop blur, window frame and glareshield.
// The instrument panel itself is drawn by hud.js.
export function drawCockpit(ctx, view, state, timeMs) {
  const { width, height } = view;
  const cx = width / 2;
  const panelTop = height - 148;

  // Nose cowling ahead, dipping with pitch.
  const noseY = panelTop - 26 + state.pitch * 1.6;
  const noseGrad = ctx.createLinearGradient(cx - 150, 0, cx + 150, 0);
  noseGrad.addColorStop(0, '#c9b98f');
  noseGrad.addColorStop(0.5, '#fff3d6');
  noseGrad.addColorStop(1, '#b3a17a');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 158, panelTop + 6);
  ctx.quadraticCurveTo(cx - 96, noseY - 34, cx - 34, noseY - 40);
  ctx.lineTo(cx + 34, noseY - 40);
  ctx.quadraticCurveTo(cx + 96, noseY - 34, cx + 158, panelTop + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(cx - 9, noseY - 40, 18, 52);

  // Propeller disc.
  ctx.fillStyle = 'rgba(235,242,248,0.13)';
  ctx.beginPath();
  ctx.ellipse(cx, noseY - 46, 235, 118, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,250,255,0.30)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, noseY - 46, 235, 118, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, noseY - 46);
  ctx.rotate((timeMs / 11) % Math.PI);
  ctx.fillStyle = 'rgba(52,44,36,0.34)';
  roundedRect(ctx, -228, -7, 456, 14, 7);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(cx, noseY - 46, 14, 0, Math.PI * 2);
  ctx.fill();

  // Window pillars and roof.
  ctx.fillStyle = '#202b36';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  ctx.lineTo(width, 34);
  ctx.quadraticCurveTo(cx, 74, 0, 34);
  ctx.closePath();
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const x0 = side < 0 ? 0 : width;
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + side * -118, 0);
    ctx.lineTo(x0 + side * -196, panelTop + 4);
    ctx.lineTo(x0, panelTop + 4);
    ctx.closePath();
    ctx.fill();
    // Riveted pillar trim.
    ctx.fillStyle = '#31424f';
    ctx.fillRect(side < 0 ? 54 : width - 66, 70, 12, panelTop - 120);
    ctx.fillStyle = '#202b36';
  }

  // Centre post and rear-view mirror.
  ctx.fillStyle = '#202b36';
  ctx.fillRect(cx - 5, 30, 10, 92);
  roundedRect(ctx, cx - 62, 52, 124, 40, 9);
  ctx.fillStyle = '#141e28';
  ctx.fill();
  const mirror = ctx.createLinearGradient(cx - 56, 56, cx + 56, 88);
  mirror.addColorStop(0, '#bfe2f5');
  mirror.addColorStop(1, '#5d8fb4');
  roundedRect(ctx, cx - 56, 57, 112, 30, 6);
  ctx.fillStyle = mirror;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AURORA POST', cx, 76);

  // Control yoke.
  ctx.save();
  ctx.translate(cx - 345, panelTop - 58);
  ctx.rotate((state.roll * Math.PI) / 360);
  ctx.strokeStyle = '#10161d';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(-58, -24);
  ctx.quadraticCurveTo(0, 16, 58, -24);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(0, 54);
  ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(0, 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawParcel(ctx, x, y, scale) {
  const s = Math.max(0.25, scale);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Little parachute canopy.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(0, -16, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(0, -16, 22, Math.PI * 1.25, Math.PI * 1.75);
  ctx.lineTo(0, -16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,40,0.7)';
  ctx.lineWidth = 1.6;
  for (const dx of [-20, -8, 8, 20]) {
    ctx.beginPath();
    ctx.moveTo(dx, -16);
    ctx.lineTo(0, 4);
    ctx.stroke();
  }
  // The parcel box.
  ctx.fillStyle = '#b07a45';
  ctx.fillRect(-13, 4, 26, 20);
  ctx.strokeStyle = '#7c5228';
  ctx.strokeRect(-13, 4, 26, 20);
  ctx.beginPath();
  ctx.moveTo(-13, 14);
  ctx.lineTo(13, 14);
  ctx.moveTo(0, 4);
  ctx.lineTo(0, 24);
  ctx.stroke();
  ctx.restore();
}
