/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// A small seeded random number generator (mulberry32), so inputs and mazes
// can be reproduced in tests.

/**
 * @param {number} seed
 * @returns {() => number} Returns numbers in [0, 1).
 */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh seed for interactive use. */
export function freshSeed() {
  return Math.floor(Math.random() * 2 ** 32);
}

/**
 * Whole number from lo to hi, inclusive.
 * @param {() => number} rng @param {number} lo @param {number} hi
 */
export function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
