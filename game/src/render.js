// Chase-camera rendering: night sky and moon, the neon coast in ground
// segments (sea, shoreline, lit city), rings and traffic ahead, the runway
// on final approach, and the aircraft in frame with its lights lit.
// Pure canvas 2D with a simple perspective projection — no assets, no library.

import { COLORS, MISSION } from './config.js';
import { makeRandom } from './random.js';
import { SEGMENT_METRES, VIEW_METRES, buildingsInSegment, shoreLightsInSegment, shorelineAt } from './terrain.js';
import { balloonAltitude, nextRing } from './world.js';

const stars = (() => {
  const random = makeRandom(424242);
  return Array.from({ length: 170 }, () => ({
    x: random.next(), y: random.next() * 0.5, r: 0.5 + random.next() * 1.5,
    twinkle: random.next() * Math.PI * 2,
  }));
})();

/** Perspective projection of a course point to screen pixels, or null behind us. */
export function project(world, view, lateral, altitude, at) {
  const plane = world.plane;
  const ahead = at - plane.distance;
  if (ahead < -30) return null;
  const horizon = view.height * 0.4 + plane.pitch * view.height * 0.045;
  const factor = (view.height * 1.05) / (Math.max(ahead, 0) + 90);
  return {
    x: view.width / 2 + (lateral - plane.lateral) * factor,
    y: horizon + (plane.altitude - altitude) * factor,
    factor,
    ahead,
  };
}

export function drawScene(ctx, world, view) {
  const { width: w, height: h } = view;
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, world, view);
  drawGround(ctx, world, view);
  drawCity(ctx, world, view);
  drawRunway(ctx, world, view); // after the city: no block stands on the strip
  drawObjects(ctx, world, view);
  drawGuide(ctx, world, view);
  drawAircraft(ctx, world, view);
  ctx.restore();
  // Soft vignette so the lit instruments and the ring ahead carry the frame.
  const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,10,0)');
  vignette.addColorStop(1, 'rgba(0,0,16,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function drawSky(ctx, world, view) {
  const { width: w, height: h } = view;
  const horizon = h * 0.4 + world.plane.pitch * h * 0.045;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 2);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.62, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyGlow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);
  ctx.fillStyle = COLORS.sea;
  ctx.fillRect(0, horizon, w, h - horizon);

  const headingShift = (world.plane.heading / 360) * w * 1.6;
  for (const star of stars) {
    const x = ((star.x * w * 1.6 - headingShift) % (w * 1.6) + w * 1.6) % (w * 1.6) - w * 0.3;
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(world.time * 2 + star.twinkle);
    ctx.fillStyle = '#cfeaff';
    ctx.fillRect(x, star.y * horizon, star.r, star.r);
  }
  ctx.globalAlpha = 1;

  // Moon with a halo, fixed over the sea side of the coast.
  const moonX = w * 0.8 - (world.plane.heading - 42) * 1.2;
  const moonY = h * 0.15;
  ctx.beginPath();
  ctx.arc(moonX, moonY, h * 0.045, 0, Math.PI * 2);
  ctx.fillStyle = '#fdf6d8';
  ctx.shadowColor = COLORS.neonGold;
  ctx.shadowBlur = 42;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(moonX - h * 0.018, moonY - h * 0.01, h * 0.04, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,26,77,0.28)';
  ctx.fill();

  // Distant headland ridge along the horizon.
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= w; x += 24) {
    const ridge = Math.sin((x + headingShift) * 0.008) * 14 + Math.sin((x + headingShift) * 0.021) * 7;
    ctx.lineTo(x, horizon - 16 - Math.max(0, ridge));
  }
  ctx.lineTo(w, horizon + 2);
  ctx.closePath();
  ctx.fillStyle = '#0b1030';
  ctx.fill();
}

function groundQuad(ctx, world, view, lateralA, lateralB, atNear, atFar, fill) {
  const a = project(world, view, lateralA, 0, atNear);
  const b = project(world, view, lateralB, 0, atNear);
  const c = project(world, view, lateralB, 0, atFar);
  const d = project(world, view, lateralA, 0, atFar);
  if (!a || !b || !c || !d) return;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawGround(ctx, world, view) {
  const plane = world.plane;
  const firstSegment = Math.floor(plane.distance / SEGMENT_METRES);
  const lastSegment = Math.floor((plane.distance + VIEW_METRES) / SEGMENT_METRES);
  for (let segment = lastSegment; segment >= firstSegment; segment--) {
    const atNear = segment * SEGMENT_METRES;
    const atFar = atNear + SEGMENT_METRES;
    const shoreNear = shorelineAt(atNear);
    const shoreFar = shorelineAt(atFar);
    const even = segment % 2 === 0;
    // Sea to the left of the shoreline, city land to the right. The two
    // quads share the shoreline edge, drawn as a glowing coast road.
    groundQuad(ctx, world, view, -6000, shoreNear, atNear, atFar, even ? COLORS.sea : COLORS.seaLight);
    // Land quad needs the far shore on its far edge: approximate with a
    // second quad using the far shoreline for both edges when they differ.
    const landNear = project(world, view, shoreNear, 0, atNear);
    const landFar = project(world, view, shoreFar, 0, atFar);
    const rightNear = project(world, view, 6000, 0, atNear);
    const rightFar = project(world, view, 6000, 0, atFar);
    if (landNear && landFar && rightNear && rightFar) {
      ctx.beginPath();
      ctx.moveTo(landNear.x, landNear.y);
      ctx.lineTo(rightNear.x, rightNear.y);
      ctx.lineTo(rightFar.x, rightFar.y);
      ctx.lineTo(landFar.x, landFar.y);
      ctx.closePath();
      ctx.fillStyle = even ? COLORS.land : COLORS.landLight;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(landNear.x, landNear.y);
      ctx.lineTo(landFar.x, landFar.y);
      ctx.strokeStyle = 'rgba(45,226,230,0.75)';
      ctx.lineWidth = Math.max(1, landNear.factor * 2.2);
      ctx.shadowColor = COLORS.neonCyan;
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // Moonlight shimmer on the water, left of the shore.
    if (segment % 2 === 0) {
      const shimmer = project(world, view, shoreNear - 260 - (segment % 5) * 60, 0, atNear + 30);
      if (shimmer && shimmer.ahead < 1500) {
        ctx.fillStyle = 'rgba(255,233,94,0.28)';
        const width = Math.max(4, shimmer.factor * 46);
        ctx.fillRect(shimmer.x - width / 2, shimmer.y, width, Math.max(1, shimmer.factor * 2));
      }
    }
  }
}

function drawRunway(ctx, world, view) {
  if (world.runwayAt - world.plane.distance > VIEW_METRES) return;
  const halfWidth = 46;
  groundQuad(ctx, world, view, -halfWidth, halfWidth, world.runwayAt, world.courseEnd, '#2a3358');
  groundQuad(ctx, world, view, -halfWidth, -halfWidth + 3, world.runwayAt, world.courseEnd, '#eaf6ff');
  groundQuad(ctx, world, view, halfWidth - 3, halfWidth, world.runwayAt, world.courseEnd, '#eaf6ff');
  // Threshold piano keys, centreline dashes and green edge lights.
  for (let i = -3; i <= 3; i++) {
    groundQuad(ctx, world, view, i * 12 - 3.4, i * 12 + 3.4,
      world.runwayAt + 8, world.runwayAt + 58, '#eaf6ff');
  }
  for (let at = world.runwayAt + 110; at < world.courseEnd - 60; at += 120) {
    groundQuad(ctx, world, view, -2.4, 2.4, at, at + 52, COLORS.neonGold);
  }
  for (let at = world.runwayAt; at <= world.courseEnd; at += 95) {
    for (const side of [-halfWidth - 7, halfWidth + 7]) {
      const light = project(world, view, side, 0, at);
      if (!light) continue;
      ctx.beginPath();
      ctx.arc(light.x, light.y, Math.max(1.4, light.factor * 2.6), 0, Math.PI * 2);
      ctx.fillStyle = COLORS.neonGreen;
      ctx.shadowColor = COLORS.neonGreen;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  // Approach chevrons pointing the pilot down the strip.
  if (world.ringsDone >= MISSION.totalRings) {
    const gate = project(world, view, 0, 90, world.runwayAt);
    if (gate) {
      ctx.strokeStyle = COLORS.neonGreen;
      ctx.lineWidth = 3;
      ctx.shadowColor = COLORS.neonGreen;
      ctx.shadowBlur = 12;
      for (let i = 0; i < 2; i++) {
        const y = gate.y - i * 22 - (world.time * 30) % 22;
        ctx.beginPath();
        ctx.moveTo(gate.x - 34, y - 14);
        ctx.lineTo(gate.x, y + 6);
        ctx.lineTo(gate.x + 34, y - 14);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
  }
}

function drawCity(ctx, world, view) {
  const plane = world.plane;
  const firstSegment = Math.floor(plane.distance / SEGMENT_METRES);
  const lastSegment = Math.floor((plane.distance + 1900) / SEGMENT_METRES);
  for (let segment = lastSegment; segment >= firstSegment; segment--) {
    const at = segment * SEGMENT_METRES;
    const shore = shorelineAt(at);
    for (const light of shoreLightsInSegment(segment)) {
      const point = project(world, view, shore + light.offset, 0, at + light.along);
      if (!point) continue;
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(1, point.factor * 1.8), 0, Math.PI * 2);
      ctx.fillStyle = '#ffd98a';
      ctx.shadowColor = '#ffb84d';
      ctx.shadowBlur = 7;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    for (const block of buildingsInSegment(segment)) {
      const base = project(world, view, shore + block.offset, 0, at + block.along);
      if (!base || base.ahead < 150 || base.x < -160 || base.x > view.width + 160) continue;
      const widthPx = block.width * base.factor;
      const heightPx = block.height * base.factor;
      if (heightPx < 3 || widthPx > 240) continue;
      const left = base.x - widthPx / 2;
      const top = base.y - heightPx;
      // Side face, then the lit front face with its neon sign band.
      ctx.fillStyle = '#0a0f2a';
      ctx.beginPath();
      ctx.moveTo(left + widthPx, top);
      ctx.lineTo(left + widthPx + widthPx * 0.32, top - heightPx * 0.05);
      ctx.lineTo(left + widthPx + widthPx * 0.32, base.y - heightPx * 0.05);
      ctx.lineTo(left + widthPx, base.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0d1230';
      ctx.fillRect(left, top, widthPx, heightPx);
      ctx.strokeStyle = block.sign;
      ctx.lineWidth = Math.max(1, base.factor * 1.6);
      ctx.shadowColor = block.sign;
      ctx.shadowBlur = 9;
      ctx.strokeRect(left + 2, top + 2, Math.max(2, widthPx - 4), Math.max(3, heightPx * 0.14));
      ctx.shadowBlur = 0;
      if (widthPx > 20 && heightPx > 26) {
        ctx.fillStyle = 'rgba(255,240,180,0.85)';
        const cols = Math.floor(widthPx / 11);
        const rows = Math.floor(heightPx / 15);
        for (let row = 1; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            if (Math.sin(block.seed + col * 1.7 + row * 2.3) > 0.1) {
              ctx.fillRect(left + 5 + col * 11, top + 6 + row * 15, 5, 7);
            }
          }
        }
      }
    }
  }
}

function drawObjects(ctx, world, view) {
  const upcoming = world.objects
    .filter((object) => object.at - world.plane.distance > -40
      && object.at - world.plane.distance < VIEW_METRES)
    .sort((a, b) => b.at - a.at);
  const target = nextRing(world);
  for (const object of upcoming) {
    if (object.kind === 'ring' || object.kind === 'gold') drawRing(ctx, world, view, object, object === target);
    else if (object.type === 'tower') drawTower(ctx, world, view, object);
    else drawBalloon(ctx, world, view, object);
  }
}

function drawRing(ctx, world, view, ring, isTarget) {
  const centre = project(world, view, ring.lateral, ring.altitude, ring.at);
  if (!centre) return;
  const radiusPx = ring.radius * centre.factor;
  if (radiusPx < 2) return;
  const colour = ring.hit ? COLORS.neonGreen
    : ring.kind === 'gold' ? COLORS.neonGold : COLORS.neonCyan;
  const pulse = isTarget ? 1 + Math.sin(world.time * 5) * 0.035 : 1;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radiusPx * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, centre.factor * (ring.kind === 'gold' ? 5 : 4));
  ctx.shadowColor = colour;
  ctx.shadowBlur = isTarget ? 26 : 15;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radiusPx * 0.82 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,46,136,0.8)';
  ctx.lineWidth = Math.max(1, centre.factor * 1.8);
  ctx.stroke();
  // Four chevrons on the rim point the pilot through the middle.
  ctx.fillStyle = colour;
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + world.time * 0.7;
    const x = centre.x + Math.cos(angle) * radiusPx * 1.14;
    const y = centre.y + Math.sin(angle) * radiusPx * 1.14;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.6, centre.factor * 2.4), 0, Math.PI * 2);
    ctx.fill();
  }
  if (ring.kind === 'gold' && radiusPx > 16) {
    ctx.fillStyle = COLORS.neonGold;
    ctx.font = `800 ${Math.min(30, radiusPx * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', centre.x, centre.y);
  }
  if (isTarget && centre.ahead > 60) {
    ctx.fillStyle = COLORS.ink;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 6;
    ctx.fillText(`${Math.round(centre.ahead)} m`, centre.x, centre.y - radiusPx - 16);
    ctx.shadowBlur = 0;
  }
}

function drawTower(ctx, world, view, tower) {
  const base = project(world, view, tower.lateral, 0, tower.at);
  const top = project(world, view, tower.lateral, tower.height, tower.at);
  if (!base || !top) return;
  const halfWidth = Math.max(2, 15 * base.factor);
  ctx.beginPath();
  ctx.moveTo(base.x - halfWidth, base.y);
  ctx.lineTo(top.x - halfWidth * 0.45, top.y);
  ctx.lineTo(top.x + halfWidth * 0.45, top.y);
  ctx.lineTo(base.x + halfWidth, base.y);
  ctx.closePath();
  ctx.fillStyle = '#141a3d';
  ctx.fill();
  ctx.strokeStyle = COLORS.neonPink;
  ctx.lineWidth = Math.max(1, base.factor * 1.7);
  ctx.shadowColor = COLORS.neonPink;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Cross braces and lit windows up the mast.
  ctx.strokeStyle = 'rgba(255,46,136,0.55)';
  ctx.lineWidth = 1;
  const levels = 5;
  for (let i = 0; i < levels; i++) {
    const y1 = base.y + (top.y - base.y) * (i / levels);
    const y2 = base.y + (top.y - base.y) * ((i + 1) / levels);
    const w1 = halfWidth * (1 - i / levels * 0.55);
    const w2 = halfWidth * (1 - (i + 1) / levels * 0.55);
    ctx.beginPath();
    ctx.moveTo(base.x - w1, y1); ctx.lineTo(base.x + w2, y2);
    ctx.moveTo(base.x + w1, y1); ctx.lineTo(base.x - w2, y2);
    ctx.stroke();
  }
  const beaconOn = Math.sin(world.time * 6 + tower.phase) > 0;
  ctx.beginPath();
  ctx.arc(top.x, top.y - 5, Math.max(2, base.factor * 3.4), 0, Math.PI * 2);
  ctx.fillStyle = beaconOn ? '#ff3355' : '#661122';
  ctx.shadowColor = '#ff3355';
  ctx.shadowBlur = beaconOn ? 14 : 0;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawBalloon(ctx, world, view, balloon) {
  const altitude = balloonAltitude(world, balloon);
  const centre = project(world, view, balloon.lateral, altitude, balloon.at);
  if (!centre) return;
  const radiusX = 24 * centre.factor;
  const radiusY = 30 * centre.factor;
  if (radiusX < 2) return;
  const gradient = ctx.createLinearGradient(centre.x - radiusX, 0, centre.x + radiusX, 0);
  gradient.addColorStop(0, COLORS.neonPink);
  gradient.addColorStop(0.5, COLORS.neonGold);
  gradient.addColorStop(1, COLORS.neonPink);
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.shadowColor = COLORS.neonPink;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(234,246,255,0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(centre.x - radiusX * 0.45, centre.y + radiusY * 0.9);
  ctx.lineTo(centre.x - radiusX * 0.28, centre.y + radiusY * 1.45);
  ctx.moveTo(centre.x + radiusX * 0.45, centre.y + radiusY * 0.9);
  ctx.lineTo(centre.x + radiusX * 0.28, centre.y + radiusY * 1.45);
  ctx.stroke();
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(centre.x - radiusX * 0.36, centre.y + radiusY * 1.45, radiusX * 0.72, radiusY * 0.42);
  // Lantern glow in the basket.
  ctx.beginPath();
  ctx.arc(centre.x, centre.y + radiusY * 1.62, Math.max(1.4, centre.factor * 2.2), 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = COLORS.neonGold;
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawGuide(ctx, world, view) {
  if (world.state !== 'flying') return;
  const target = nextRing(world);
  const planeX = view.width / 2;
  const planeY = view.height * 0.7;
  let point = null;
  if (target) point = project(world, view, target.lateral, target.altitude, target.at);
  else if (world.ringsDone >= MISSION.totalRings) {
    point = project(world, view, 0, 90, Math.max(world.runwayAt, world.plane.distance + 120));
  }
  if (!point || point.ahead < 40) return;
  ctx.save();
  ctx.setLineDash([3, 11]);
  ctx.strokeStyle = 'rgba(61,255,142,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(planeX, planeY - view.height * 0.09);
  ctx.lineTo(point.x, point.y);
  ctx.stroke();
  ctx.restore();
}

/** The aircraft from behind and slightly above: wings, tail, lit engines. */
export function aircraftScreenPosition(view) {
  return { x: view.width / 2, y: view.height * 0.7 };
}

function drawAircraft(ctx, world, view) {
  const plane = world.plane;
  const { x, y } = aircraftScreenPosition(view);
  const s = view.height / 720;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(plane.bank * 0.92);
  ctx.scale(s, s);
  if (plane.invulnerable > 0 && Math.sin(world.time * 22) > 0) ctx.globalAlpha = 0.4;

  const boosting = world.boost > 0;
  // Engine flames first, behind the airframe.
  for (const engineX of [-52, 52]) {
    const flame = (boosting ? 86 : 30 + plane.throttle * 30) * (0.85 + Math.random() * 0.3);
    const gradient = ctx.createLinearGradient(0, 26, 0, 26 + flame);
    gradient.addColorStop(0, boosting ? 'rgba(255,233,94,0.95)' : 'rgba(45,226,230,0.75)');
    gradient.addColorStop(1, 'rgba(255,46,136,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(engineX - 9, 24);
    ctx.lineTo(engineX, 26 + flame);
    ctx.lineTo(engineX + 9, 24);
    ctx.closePath();
    ctx.fill();
  }

  // Swept main wings with neon leading edges.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, -16);
    ctx.lineTo(side * 168, 34);
    ctx.lineTo(side * 176, 48);
    ctx.lineTo(side * 30, 26);
    ctx.closePath();
    const wing = ctx.createLinearGradient(0, -16, 0, 48);
    wing.addColorStop(0, '#dfeeff');
    wing.addColorStop(1, '#7d9cc4');
    ctx.fillStyle = wing;
    ctx.fill();
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = COLORS.neonCyan;
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(side * 14, -16);
    ctx.lineTo(side * 168, 34);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Engine nacelle under each wing.
    ctx.beginPath();
    ctx.ellipse(side * 52, 16, 13, 22, side * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#a9c6e8';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(side * 52, 30, 8.5, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = boosting ? COLORS.neonGold : '#123a5e';
    ctx.shadowColor = boosting ? COLORS.neonGold : COLORS.neonCyan;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Fuselage running away from the camera, nose toward the ring ahead.
  const body = ctx.createLinearGradient(-24, 0, 24, 0);
  body.addColorStop(0, '#8fb4dc');
  body.addColorStop(0.5, '#f4faff');
  body.addColorStop(1, '#8fb4dc');
  ctx.beginPath();
  ctx.ellipse(0, -26, 23, 78, 0, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.shadowColor = COLORS.neonCyan;
  ctx.shadowBlur = 16;
  ctx.fill();
  ctx.shadowBlur = 0;
  // Neon cheatline and canopy glass.
  ctx.strokeStyle = COLORS.neonPink;
  ctx.lineWidth = 3.4;
  ctx.shadowColor = COLORS.neonPink;
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.moveTo(-15, -84);
  ctx.quadraticCurveTo(-21, -20, -13, 34);
  ctx.moveTo(15, -84);
  ctx.quadraticCurveTo(21, -20, 13, 34);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.ellipse(0, -66, 11, 24, 0, 0, Math.PI * 2);
  const canopy = ctx.createLinearGradient(0, -90, 0, -42);
  canopy.addColorStop(0, '#bffcff');
  canopy.addColorStop(1, '#1c5f8a');
  ctx.fillStyle = canopy;
  ctx.fill();

  // Vertical fin and tailplane, closest to the camera.
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(0, 52);
  ctx.lineTo(-7, 52);
  ctx.lineTo(-5, 2);
  ctx.closePath();
  ctx.fillStyle = COLORS.neonPink;
  ctx.shadowColor = COLORS.neonPink;
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 8, 34);
    ctx.lineTo(side * 66, 58);
    ctx.lineTo(side * 70, 68);
    ctx.lineTo(side * 14, 52);
    ctx.closePath();
    ctx.fillStyle = '#c7dcf5';
    ctx.fill();
  }

  // Navigation lights: red left, green right, white strobe on the tail.
  const blink = Math.sin(world.time * 7) > 0.35;
  const lights = [
    { x: -172, y: 42, colour: '#ff3355', on: true },
    { x: 172, y: 42, colour: COLORS.neonGreen, on: true },
    { x: 0, y: 54, colour: '#ffffff', on: blink },
  ];
  for (const light of lights) {
    if (!light.on) continue;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = light.colour;
    ctx.shadowColor = light.colour;
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}
