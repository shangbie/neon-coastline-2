// The recognisable terrain under the chase camera: a moonlit sea on the left,
// a curving neon shoreline, and a lit coastal city on the right. Everything is
// a pure function of distance along the course, so the coast is the same on
// every sortie and in every screenshot, with no assets to load.

import { makeRandom } from './random.js';

export const SEGMENT_METRES = 60;   // ground is drawn in 60 m slices
export const VIEW_METRES = 2600;    // how far ahead the coast is drawn

/** Lateral position of the shoreline at a course distance (metres). */
export function shorelineAt(distance) {
  return -120 + Math.sin(distance * 0.0011) * 150 + Math.sin(distance * 0.00037 + 1.7) * 90;
}

const SIGN_COLORS = ['#ff2e88', '#2de2e6', '#ffe95e', '#9b5cff', '#3dff8e'];

/**
 * City blocks for one ground segment, generated from the segment index alone.
 * Each block: lateral offset from the shoreline, width, height, sign colour.
 */
export function buildingsInSegment(segmentIndex) {
  const random = makeRandom(918273 + segmentIndex * 7919);
  const blocks = [];
  const count = 2 + Math.floor(random.next() * 3);
  for (let i = 0; i < count; i++) {
    blocks.push({
      offset: 130 + random.next() * 460,
      along: random.next() * SEGMENT_METRES,
      width: 34 + random.next() * 46,
      depth: 30 + random.next() * 40,
      height: 50 + random.next() * 125,
      sign: SIGN_COLORS[Math.floor(random.next() * SIGN_COLORS.length) % SIGN_COLORS.length],
      seed: random.next() * 100,
    });
  }
  return blocks;
}

/** Street-light dots along the shore road, one per segment side. */
export function shoreLightsInSegment(segmentIndex) {
  const random = makeRandom(555001 + segmentIndex * 104729);
  return [0.25, 0.75].map((fraction) => ({
    along: fraction * SEGMENT_METRES,
    offset: 26 + random.next() * 14,
  }));
}
