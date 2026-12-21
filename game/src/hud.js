// The lit instruments: altitude, speed and heading readouts with a compass
// tape and attitude ball, throttle and fuel bars, hull, combo and mission
// progress. Drawn on the canvas so the HUD is part of every screenshot.

import { COLORS, FUEL, MISSION } from './config.js';
import { nextRing } from './world.js';

export function drawHud(ctx, world, view) {
  const { width: w, height: h } = view;
  const plane = world.plane;
  ctx.save();
  ctx.textBaseline = 'middle';

  drawMissionStrip(ctx, world, view);
  drawCompassTape(ctx, world, view);
  drawInstrumentPanel(ctx, world, view);

  // Toast: ring points, boost, hits, warnings.
  if (world.toast && world.time < world.toastUntil) {
    ctx.font = `800 ${Math.max(19, h * 0.037)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.neonGold;
    ctx.shadowColor = COLORS.neonPink;
    ctx.shadowBlur = 16;
    ctx.fillText(world.toast, w / 2, h * 0.2);
    ctx.shadowBlur = 0;
  }

  // Next-target readout under the compass: ring number and range, or runway.
  const target = nextRing(world);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 6;
  if (target) {
    const range = Math.max(0, Math.round(target.at - plane.distance));
    ctx.fillText(
      `${target.kind === 'gold' ? '⚡ GOLD RING' : 'RING'} ${world.ringsDone + 1}/${MISSION.totalRings} · ${range} m`,
      w / 2, 74);
  } else if (world.ringsDone >= MISSION.totalRings) {
    const range = Math.max(0, Math.round(world.runwayAt - plane.distance));
    ctx.fillText(`🛬 RUNWAY ${range} m · descend below 80 m, under 235 kt`, w / 2, 74);
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}

function panel(ctx, x, y, width, height) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 12);
  ctx.fillStyle = 'rgba(6,12,36,0.68)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45,226,230,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawMissionStrip(ctx, world, view) {
  const x = 14;
  const y = 12;
  panel(ctx, x, y, 286, 76);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`Score ${world.score}`, x + 14, y + 22);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.neonCyan;
  ctx.fillText(
    world.ringsDone >= MISSION.totalRings
      ? `Rings ${world.ringsHit}/${MISSION.totalRings} LAND`
      : `Rings ${world.ringsHit}/${MISSION.totalRings}`,
    x + 14, y + 50);
  ctx.fillStyle = COLORS.neonGold;
  ctx.fillText(`Combo ×${world.combo}`, x + 150, y + 50);
  // Hull hearts and sortie clock on the second line's right side.
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ff5c7a';
  ctx.fillText('♥'.repeat(Math.max(0, world.hull)) + '♡'.repeat(Math.max(0, MISSION.hull - world.hull)),
    x + 228, y + 22);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`${world.time.toFixed(1)}s`, x + 232, y + 50);
  // Mission progress bar under the strip.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, y + 84, 286, 6);
  const progress = Math.min(1, world.plane.distance / world.courseEnd);
  const gradient = ctx.createLinearGradient(x, 0, x + 286, 0);
  gradient.addColorStop(0, COLORS.neonCyan);
  gradient.addColorStop(1, COLORS.neonPink);
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y + 84, 286 * progress, 6);
}

function drawCompassTape(ctx, world, view) {
  const width = Math.min(380, view.width * 0.42);
  const x = view.width / 2 - width / 2;
  const y = 12;
  panel(ctx, x, y, width, 44);
  const heading = world.plane.heading;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, width - 8, 36, 8);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let mark = -60; mark <= 60; mark += 15) {
    const bearing = ((Math.round(heading / 15) * 15 + mark) % 360 + 360) % 360;
    const offset = ((bearing - heading + 540) % 360) - 180;
    const markX = view.width / 2 + offset * (width / 130);
    const cardinal = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[bearing];
    ctx.fillStyle = cardinal ? COLORS.neonGold : COLORS.dim;
    ctx.font = cardinal ? '800 16px system-ui, sans-serif' : '600 12px system-ui, sans-serif';
    ctx.fillText(cardinal || String(bearing).padStart(3, '0'), markX, y + 17);
    ctx.fillRect(markX - 0.75, y + 29, 1.5, 7);
  }
  ctx.restore();
  // Fixed lubber line and digital heading.
  ctx.fillStyle = COLORS.neonPink;
  ctx.beginPath();
  ctx.moveTo(view.width / 2 - 6, y + 44);
  ctx.lineTo(view.width / 2 + 6, y + 44);
  ctx.lineTo(view.width / 2, y + 34);
  ctx.closePath();
  ctx.fill();
}

function gauge(ctx, x, y, label, value, unit, colour) {
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = colour;
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.shadowColor = colour;
  ctx.shadowBlur = 9;
  ctx.fillText(value, x, y + 26);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(unit, x, y + 46);
}

function bar(ctx, x, y, width, fraction, colour, label, valueText) {
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x, y - 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(valueText, x + width, y - 10);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, 11, 5);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, width * Math.min(1, fraction)), 11, 5);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawInstrumentPanel(ctx, world, view) {
  const plane = world.plane;
  const width = Math.min(560, view.width - 28);
  const height = 104;
  const x = view.width / 2 - width / 2;
  const y = view.height - height - 14;
  panel(ctx, x, y, width, height);

  gauge(ctx, x + 66, y + 24, 'ALT', String(Math.round(plane.altitude)), 'metres', COLORS.neonCyan);
  gauge(ctx, x + 158, y + 24, 'SPD', String(Math.round(plane.speedKt)), 'knots',
    world.boost > 0 ? COLORS.neonGold : COLORS.neonGreen);
  gauge(ctx, x + 250, y + 24, 'HDG', `${String(Math.round(plane.heading) % 360).padStart(3, '0')}°`,
    'heading', COLORS.neonPink);

  drawAttitudeBall(ctx, world, x + 336, y + height / 2, 34);

  const barX = x + 392;
  const barWidth = width - 392 - 18;
  if (barWidth > 70) {
    bar(ctx, barX, y + 34, barWidth, plane.throttle,
      COLORS.neonCyan, 'THR', `${Math.round(plane.throttle * 100)}%`);
    const fuelColour = world.fuel <= FUEL.lowWarning ? '#ff3355' : COLORS.neonGold;
    bar(ctx, barX, y + 74, barWidth, world.fuel / FUEL.capacity,
      fuelColour, 'FUEL', `${Math.round(world.fuel)}%`);
  }
}

/** Mini artificial horizon: sky over sea, tilting with the bank. */
function drawAttitudeBall(ctx, world, cx, cy, radius) {
  const plane = world.plane;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank);
  const pitchOffset = plane.pitch * radius * 0.45;
  ctx.fillStyle = '#1c3f7d';
  ctx.fillRect(-radius * 1.5, -radius * 1.5 + pitchOffset, radius * 3, radius * 1.5);
  ctx.fillStyle = '#0a2a44';
  ctx.fillRect(-radius * 1.5, pitchOffset, radius * 3, radius * 1.5);
  ctx.fillStyle = COLORS.neonGold;
  ctx.fillRect(-radius * 1.5, pitchOffset - 1, radius * 3, 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(45,226,230,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Fixed aircraft symbol over the ball.
  ctx.strokeStyle = COLORS.neonGold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 6, cy);
  ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + 20, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.neonGold;
  ctx.fill();
}
