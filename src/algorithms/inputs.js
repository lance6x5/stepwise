/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Input lists for the sorting and searching views.

import { randInt } from "../core/rng.js";

export const MIN_SIZE = 2;
export const MAX_SIZE = 100;
export const MAX_VALUE = 999;

/** @type {{ id: string, label: string }[]} */
export const INPUT_KINDS = [
  { id: "random", label: "Random" },
  { id: "nearly", label: "Nearly sorted" },
  { id: "reversed", label: "Reversed" },
  { id: "few", label: "Few unique values" },
  { id: "custom", label: "Custom list" },
];

/** n values spread evenly from 5 to 99, in order. @param {number} n */
function spread(n) {
  if (n === 1) return [50];
  return Array.from({ length: n }, (_, i) => Math.round(5 + (i * 94) / (n - 1)));
}

/**
 * @param {string} kind One of INPUT_KINDS (except "custom").
 * @param {number} n
 * @param {() => number} rng
 * @returns {number[]}
 */
export function makeValues(kind, n, rng) {
  switch (kind) {
    case "nearly": {
      const a = spread(n);
      // A few nearby pairs out of place.
      const swaps = Math.max(1, Math.round(n / 10));
      for (let k = 0; k < swaps; k++) {
        const i = randInt(rng, 0, n - 2);
        const j = Math.min(n - 1, i + randInt(rng, 1, 3));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
    case "reversed":
      return spread(n).reverse();
    case "few": {
      const levels = [20, 45, 70, 95];
      return Array.from({ length: n }, () => levels[randInt(rng, 0, levels.length - 1)]);
    }
    default:
      return Array.from({ length: n }, () => randInt(rng, 5, 99));
  }
}

/**
 * Read a list typed by the user: whole numbers from 0 to 999, separated by
 * commas, spaces or semicolons.
 * @param {string} text
 * @returns {{ values: number[] } | { error: string }}
 */
export function parseList(text) {
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length < MIN_SIZE) return { error: `Type at least ${MIN_SIZE} numbers, separated by commas or spaces.` };
  if (tokens.length > MAX_SIZE) return { error: `That's ${tokens.length} numbers; the most is ${MAX_SIZE}.` };
  /** @type {number[]} */
  const values = [];
  for (const t of tokens) {
    if (!/^\d+$/.test(t)) return { error: `"${t.slice(0, 12)}" isn't a whole number from 0 to ${MAX_VALUE}.` };
    const v = Number(t);
    if (v > MAX_VALUE) return { error: `${t} is too big; use numbers from 0 to ${MAX_VALUE}.` };
    values.push(v);
  }
  return { values };
}
