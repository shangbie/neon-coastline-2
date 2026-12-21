// The sortie itself: aircraft state, the ring course down the neon coast,
// towers and balloons in the way, fuel and hull, combo scoring, and the
// runway landing that ends the mission. Rendering and input live elsewhere;
// this module only advances the simulation and reports what happened.

import { FLIGHT, FUEL, MISSION, SCORE } from './config.js';
import { clamp } from './input.js';
import { makeRandom } from './random.js';

export const EVENT = {
  ring: 'ring', gold: 'gold', miss: 'miss', hit: 'hit',
  nearMiss: 'near-miss', lowFuel: 'low-fuel',
  runwayOpen: 'runway-open', landed: 'landed', crashed: 'crashed',
};

export function createWorld(seed = 20261221) {
  const world = {
    state: 'menu', // menu | flying | paused | over
    seed,
    reset() { resetSortie(world); },
    step(dt, controls) { return stepSortie(world, dt, controls); },
  };
  resetSortie(world);
  return world;
}

function resetSortie(world) {
  const random = makeRandom(world.seed);
  world.random = random;
  world.time = 0;
  world.score = 0;
  world.combo = 1;
  world.ringsDone = 0; // rings attempted; ringsHit is the ones threaded
  world.ringsHit = 0;
  world.hull = MISSION.hull;
  world.fuel = FUEL.capacity;
  world.boost = 0;
  world.shake = 0;
  world.toast = '';
  world.toastUntil = 0;
  world.result = null; // {win, why, bonus} once the sortie ends
  world.lowFuelWarned = false;
  world.runwayAnnounced = false;

  // The aircraft, seen from the chase camera behind it.
  world.plane = {
    distance: 0,            // metres flown along the coast course
    lateral: 0,             // metres left(-) / right(+) of the course centre
    altitude: FLIGHT.startAltitude,
    heading: 42,            // degrees, compass: the coast runs north-east
    bank: 0,                // radians, + is right wing down
    pitch: 0,               // -1..1 stick, for the nose and the horizon
    throttle: FLIGHT.startThrottle,
    speedKt: 0,
    invulnerable: 0,        // seconds of grace after a hit
  };
  world.plane.speedKt = speedFor(world.plane.throttle, false);

  // Lay out the whole course up front: 12 rings, gold every 4th, with a
  // tower or balloon between rings once the pilot has found their wings.
  world.objects = [];
  let at = MISSION.firstRingAt;
  for (let index = 0; index < MISSION.totalRings; index++) {
    const gold = (index + 1) % MISSION.goldEvery === 0;
    world.objects.push({
      kind: gold ? 'gold' : 'ring',
      at,
      lateral: random.range(-190, 190),
      altitude: random.range(170, 540),
      radius: gold ? MISSION.goldRadius : MISSION.ringRadius,
      passed: false, hit: false,
    });
    const spacing = MISSION.ringSpacing - index * MISSION.ringSpacingShrink;
    if (index >= 1) {
      const count = index >= 7 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const balloon = random.next() < 0.5;
        world.objects.push({
          kind: 'obstacle',
          type: balloon ? 'balloon' : 'tower',
          at: at + spacing * random.range(0.35, 0.7),
          lateral: random.range(-230, 230),
          altitude: balloon ? random.range(190, 520) : 0,
          height: random.range(190, 300), // tower top, metres
          phase: random.range(0, Math.PI * 2),
          passed: false, hit: false,
        });
      }
    }
    at += spacing;
  }
  world.runwayAt = at + 260; // threshold distance; approach runs runwayLength past it
  world.courseEnd = world.runwayAt + MISSION.runwayLength;
}

export function speedFor(throttle, boosting) {
  return FLIGHT.idleSpeedKt + throttle * (FLIGHT.fullSpeedKt - FLIGHT.idleSpeedKt)
    + (boosting ? FLIGHT.boostSpeedKt : 0);
}

function toast(world, text) {
  world.toast = text;
  world.toastUntil = world.time + 1.6;
}

function finish(world, win, why, events) {
  world.state = 'over';
  let bonus = 0;
  if (win) {
    bonus = Math.max(0, SCORE.landingBase - Math.round(world.time * SCORE.landingTimePenalty))
      + world.hull * SCORE.hullBonus + Math.round(world.fuel) * SCORE.fuelBonus;
    world.score += bonus;
  }
  world.result = { win, why, bonus };
  events.push(win ? EVENT.landed : EVENT.crashed);
}

function stepSortie(world, dt, controls) {
  const events = [];
  if (world.state !== 'flying') return events;
  const plane = world.plane;
  world.time += dt;
  if (world.boost > 0) world.boost -= dt;
  if (plane.invulnerable > 0) plane.invulnerable -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  // Throttle and fuel: full power is fast but thirsty, gold rings refill.
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  if (world.fuel > 0) {
    world.fuel = Math.max(0, world.fuel
      - (FUEL.idleBurnPerSecond + FUEL.throttleBurn * plane.throttle) * dt);
    if (world.fuel <= FUEL.lowWarning && !world.lowFuelWarned) {
      world.lowFuelWarned = true;
      toast(world, 'LOW FUEL — gold rings refuel');
      events.push(EVENT.lowFuel);
    }
  }
  const engineOut = world.fuel <= 0;
  const targetSpeed = engineOut ? 62 : speedFor(plane.throttle, world.boost > 0);
  plane.speedKt += (targetSpeed - plane.speedKt) * Math.min(1, dt * 1.6);

  // Stick: bank turns the heading and drifts the aircraft across the course,
  // pitch climbs and descends. Both answer at every speed, softer when slow.
  const authority = clamp(plane.speedKt / 190, 0.45, 1.25);
  const targetBank = controls.bank * FLIGHT.maxBank;
  plane.bank += (targetBank - plane.bank) * Math.min(1, dt * FLIGHT.bankRate);
  plane.pitch += (controls.pitch - plane.pitch) * Math.min(1, dt * 5);
  plane.heading = (plane.heading + (plane.bank / FLIGHT.maxBank) * FLIGHT.turnRateDeg * authority * dt + 360) % 360;
  plane.lateral = clamp(
    plane.lateral + Math.sin(plane.bank) * FLIGHT.lateralRate * authority * dt,
    -FLIGHT.corridorHalfWidth, FLIGHT.corridorHalfWidth);
  plane.altitude += plane.pitch * FLIGHT.climbRate * authority * dt;
  if (engineOut) plane.altitude -= 26 * dt; // gliding down with a dry tank
  plane.altitude = clamp(plane.altitude, FLIGHT.minAltitude, FLIGHT.maxAltitude);

  const metresPerSecond = plane.speedKt * 0.514;
  const previousDistance = plane.distance;
  plane.distance += metresPerSecond * dt;

  // Rings and obstacles are judged as the aircraft crosses their distance.
  for (const object of world.objects) {
    if (object.passed || previousDistance >= object.at || plane.distance < object.at) continue;
    object.passed = true;
    const lateralGap = Math.abs(plane.lateral - object.lateral);
    if (object.kind === 'ring' || object.kind === 'gold') {
      const altitudeGap = Math.abs(plane.altitude - object.altitude);
      world.ringsDone++;
      if (Math.hypot(lateralGap, altitudeGap) <= object.radius) {
        object.hit = true;
        world.ringsHit++;
        const points = (object.kind === 'gold' ? SCORE.goldRing : SCORE.ring) * world.combo;
        world.score += points;
        if (object.kind === 'gold') {
          world.boost = FLIGHT.boostSeconds;
          world.fuel = Math.min(FUEL.capacity, world.fuel + FUEL.goldRefuel);
          world.lowFuelWarned = world.fuel <= FUEL.lowWarning;
          toast(world, `BOOST +${points} · fuel +${FUEL.goldRefuel}`);
          events.push(EVENT.gold);
        } else {
          toast(world, `+${points}${world.combo > 1 ? `  Combo ×${world.combo}` : ''}`);
          events.push(EVENT.ring);
        }
        world.combo = Math.min(MISSION.comboMax, world.combo + 1);
      } else {
        world.combo = 1;
        toast(world, 'Ring missed — combo reset');
        events.push(EVENT.miss);
      }
      if (world.ringsDone >= MISSION.totalRings && !world.runwayAnnounced) {
        world.runwayAnnounced = true;
        toast(world, 'RUNWAY AHEAD — descend and line up');
        events.push(EVENT.runwayOpen);
      }
    } else {
      const struck = object.type === 'tower'
        ? lateralGap < 26 && plane.altitude < object.height
        : Math.hypot(lateralGap, plane.altitude - balloonAltitude(world, object)) < 34;
      if (struck && plane.invulnerable <= 0) {
        object.hit = true;
        world.hull--;
        world.combo = 1;
        plane.invulnerable = 1.5;
        world.shake = 11;
        toast(world, world.hull > 0 ? `HIT! Hull ${world.hull}/${MISSION.hull}` : 'HULL GONE');
        events.push(EVENT.hit);
        if (world.hull <= 0) {
          finish(world, false, 'Shot down over the neon coast', events);
          return events;
        }
      } else if (!struck && lateralGap < 64) {
        world.score += SCORE.nearMiss;
        toast(world, `Near miss +${SCORE.nearMiss}`);
        events.push(EVENT.nearMiss);
      }
    }
  }

  // Ground and runway: touching down low, slow and lined up wins the sortie.
  const onApproach = world.ringsDone >= MISSION.totalRings && plane.distance >= world.runwayAt;
  if (onApproach && plane.altitude <= 78) {
    if (Math.abs(plane.lateral) <= 55 && plane.speedKt <= 235) {
      finish(world, true, 'Landed on the neon runway', events);
    } else {
      finish(world, false, Math.abs(plane.lateral) > 55
        ? 'Touched down off the runway' : 'Came in too hot and overran', events);
    }
    return events;
  }
  if (plane.altitude <= FLIGHT.minAltitude + 1 && !onApproach) {
    finish(world, false, engineOut ? 'Glided into the sea, tank dry' : 'Flew into the coast', events);
    return events;
  }
  if (plane.distance > world.courseEnd) {
    finish(world, false, world.ringsDone >= MISSION.totalRings
      ? 'Flew past the runway' : 'Ran out of coast with rings still lit', events);
  }
  return events;
}

export function balloonAltitude(world, object) {
  return object.altitude + Math.sin(world.time * 1.3 + object.phase) * 26;
}

/** The next ring still to thread, or null once the runway is the target. */
export function nextRing(world) {
  return world.objects.find((o) => o.kind !== 'obstacle' && !o.passed) || null;
}
