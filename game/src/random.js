// A tiny seeded random generator, so a screenshot scene (or a replayed sortie)
// with the same seed always lays out the same coast, rings and traffic.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state ^= state << 13; state >>>= 0;
      state ^= state >> 17;
      state ^= state << 5; state >>>= 0;
      return state / 4294967296;
    },
    range(min, max) { return min + this.next() * (max - min); },
    pick(list) { return list[Math.floor(this.next() * list.length) % list.length]; },
  };
}
