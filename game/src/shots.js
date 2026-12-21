// Screenshot scenes behind ?shot=cover|play|boost|land&seed=N. Each scene
// flies the real simulation forward from take-off with a simple autopilot
// (steer for the next ring, hold a cruise throttle), then freezes on a frame
// worth showing: the cover ring ahead, mid-course traffic, a gold boost
// burning, and the runway on final approach. Same seed, same frame.

import { MISSION } from './config.js';
import { clamp } from './input.js';
import { nextRing } from './world.js';

const STEP = 1 / 30;
const MAX_SECONDS = 240;

function autopilotControls(world) {
  const plane = world.plane;
  const target = nextRing(world);
  const wantedLateral = target ? target.lateral : 0;
  const wantedAltitude = target ? target.altitude : 128;
  return {
    bank: clamp((wantedLateral - plane.lateral) / 110, -1, 1),
    pitch: clamp((wantedAltitude - plane.altitude) / 85, -1, 1),
    throttleDelta: clamp(((target ? 0.62 : 0.1) - plane.throttle) * 2, -1, 1),
  };
}

function sceneReached(name, world, boostAge) {
  const target = nextRing(world);
  const ahead = target ? target.at - world.plane.distance : Infinity;
  switch (name) {
    case 'cover': return world.ringsDone >= 2 && ahead < 440;
    case 'play': return world.ringsDone >= 5 && ahead < 540;
    case 'boost': return boostAge > 0.75 && world.boost > 0;
    case 'land':
      return world.ringsDone >= MISSION.totalRings
        && world.plane.distance > world.runwayAt - 430;
    default: return world.ringsDone >= 2 && ahead < 440;
  }
}

/** Fly `world` to the named screenshot scene and leave it frozen there. */
export function stageShot(name, world) {
  world.reset();
  world.state = 'flying';
  let boostAge = -1;
  for (let step = 0; step < MAX_SECONDS / STEP; step++) {
    const events = world.step(STEP, autopilotControls(world));
    if (events.includes('gold')) boostAge = 0;
    else if (boostAge >= 0) boostAge += STEP;
    if (world.state !== 'flying') break;
    if (sceneReached(name, world, boostAge)) break;
  }
  // A gentle bank and a fresh toast make the frozen frame read as flight,
  // not as a parked aircraft; both are ordinary simulation state.
  if (name === 'play') world.plane.bank = Math.max(world.plane.bank, 0.38);
  if (name === 'cover') world.plane.bank = 0.16;
  return world;
}
