// Seeded random streams for SKYBRIDGE WORKS.
//
// The world, the decorations and the particle effects each get their own
// independent stream, so one subsystem can never drain or disturb another
// and the same seed always rebuilds the same islands, the same clouds and
// the same staged screenshots. Nothing in the game calls Math.random.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One named stream per subsystem, all derived from a single session seed. */
export function makeStreams(seed) {
  const base = seed >>> 0 || 7;
  return {
    island: mulberry32(base ^ 0x1a2b3c4d),
    decor: mulberry32(base ^ 0x5e6f7081),
    dust: mulberry32(base ^ 0x9a8b7c6d),
    clouds: mulberry32(base ^ 0x3c4d5e6f),
    jokes: mulberry32(base ^ 0x11223344),
  };
}

/** Pick one item from a list with a stream. */
export function pick(stream, list) {
  return list[Math.floor(stream() * list.length) % list.length];
}

/** A value in [min, max) from a stream. */
export function range(stream, min, max) {
  return min + stream() * (max - min);
}
