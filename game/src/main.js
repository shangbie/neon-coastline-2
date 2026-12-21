// Neon Coastline 2 — Night Flight: entry point. Wires the canvas, pilot
// input, simulation, chase-camera renderer, instruments and sound together,
// and runs the title / flying / paused / debrief flow. The mission: thread
// 12 neon rings down a moonlit coast (gold rings boost and refuel), dodge
// towers and balloons, watch the fuel, then land on the runway.

import { createAudio } from './audio.js';
import { MISSION } from './config.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';
import { EVENT, createWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const status = document.getElementById('status');
const pauseButton = document.getElementById('pauseBtn');
const soundButton = document.getElementById('soundBtn');
const restartButton = document.getElementById('restartBtn');

const view = { width: 0, height: 0 };
function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  canvas.width = Math.round(view.width * ratio);
  canvas.height = Math.round(view.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261221;
const world = createWorld(seed);
const audio = createAudio();
let best = 0;

function announce(text) { status.textContent = text; }

function showOverlay(html) {
  overlay.innerHTML = html;
  overlay.classList.remove('hidden');
  const button = overlay.querySelector('button');
  if (button) button.addEventListener('click', takeOff);
}
function hideOverlay() { overlay.classList.add('hidden'); }

function showTitle() {
  world.state = 'menu';
  showOverlay(`
    <h1>Neon Coastline 2</h1>
    <p class="sub">Night Flight — chase view over a moonlit neon coast</p>
    <p>Thread <b>${MISSION.totalRings} neon rings</b>, then land on the runway.<br>
    <span class="gold">⚡ Gold rings</span> boost and refuel · dodge towers &amp; balloons (3 hull)<br>
    Chain rings to raise your <b>combo ×8</b>. Full throttle is fast but thirsty — watch the fuel.</p>
    <p class="keys"><b>←→ / A D</b> bank &amp; turn · <b>↑↓ / W S</b> climb &amp; descend<br>
    <b>Shift / Ctrl</b> or <b>mouse wheel</b> throttle · <b>drag</b> to steer<br>
    <b>Space</b> pause · <b>M</b> sound · <b>R</b> restart</p>
    <button type="button">▶ Take off</button>
    ${best ? `<p class="best">Best score ${best}</p>` : ''}`);
  announce('Neon Coastline 2. Press Take off or Space to fly.');
}

function showDebrief() {
  const result = world.result;
  best = Math.max(best, world.score);
  showOverlay(`
    <h1>${result.win ? '🛬 Landed!' : '💥 ' + result.why}</h1>
    <p>Final score <b>${world.score}</b>${result.win ? ` (landing bonus +${result.bonus})` : ''}<br>
    Rings threaded ${world.ringsHit}/${MISSION.totalRings} · Time ${world.time.toFixed(1)}s ·
    Hull ${world.hull}/${MISSION.hull} · Fuel ${Math.round(world.fuel)}%</p>
    <button type="button">↻ Fly again</button>
    <p class="best">Best score ${best}</p>`);
  announce(result.win ? `Landed. Final score ${world.score}.` : `${result.why}. Final score ${world.score}.`);
}

function takeOff() {
  world.reset();
  world.state = 'flying';
  hideOverlay();
  pauseButton.textContent = '⏸ Pause';
  audio.takeoff();
  announce('Airborne. Thread the neon rings.');
}

function togglePause() {
  if (world.state === 'flying') {
    world.state = 'paused';
    pauseButton.textContent = '▶ Resume';
    announce('Paused.');
  } else if (world.state === 'paused') {
    world.state = 'flying';
    pauseButton.textContent = '⏸ Pause';
    announce('Resumed.');
  }
}

function toggleSound() {
  const on = audio.toggle();
  soundButton.textContent = on ? '🔊 Sound' : '🔇 Muted';
}

const input = createInput(canvas, {
  onPauseKey() {
    if (world.state === 'menu' || world.state === 'over') takeOff();
    else togglePause();
  },
  onMuteKey: toggleSound,
  onRestartKey() { if (world.state !== 'menu') takeOff(); },
});
pauseButton.addEventListener('click', togglePause);
soundButton.addEventListener('click', toggleSound);
restartButton.addEventListener('click', takeOff);

function playEventSounds(events) {
  for (const event of events) {
    if (event === EVENT.ring) audio.ring(world.combo);
    else if (event === EVENT.gold) audio.gold();
    else if (event === EVENT.miss) audio.miss();
    else if (event === EVENT.hit) audio.hit();
    else if (event === EVENT.nearMiss) audio.nearMiss();
    else if (event === EVENT.lowFuel) audio.lowFuel();
    else if (event === EVENT.landed) audio.landed();
    else if (event === EVENT.crashed) audio.crashed();
  }
}

function frame() {
  drawScene(ctx, world, view);
  drawHud(ctx, world, view);
}

// Screenshot mode: stage one frozen scene and draw it once, no loop.
const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  hideOverlay();
  frame();
  document.title = `shot:${shot} rings=${world.ringsHit}/${world.ringsDone} score=${world.score}`;
} else {
  showTitle();
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000 || 0);
    last = now;
    if (world.state === 'flying') {
      const events = world.step(dt, input.sample(view));
      playEventSounds(events);
      if (world.state === 'over') showDebrief();
    } else if (world.state === 'menu') {
      world.time += dt; // keep the coast lights and beacons alive behind the title
    }
    audio.engine(world.plane.throttle, world.boost > 0, world.state === 'flying');
    frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
