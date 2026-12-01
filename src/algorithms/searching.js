/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Searching a sorted array, as pure generators.
// Step kinds: range(lo, hi), probe(i), out(lo, hi), found(i), notfound.

/** @typedef {import("../core/timeline.js").Step} Step */
/**
 * @typedef {{ index: number, comparisons: number }} SearchResult
 * @typedef {(a: readonly number[], target: number) => Generator<Step, SearchResult, unknown>} SearchAlgorithm
 */

/** @type {SearchAlgorithm} */
export function* linearSearch(a, target) {
  const n = a.length;
  let comparisons = 0;
  yield { t: "range", lo: 0, hi: n - 1, line: 0, text: `Check the values one by one from the left until one equals ${target}.` };
  for (let i = 0; i < n; i++) {
    comparisons++;
    yield { t: "probe", i, line: 1, text: `Does a[${i}] = ${a[i]} equal ${target}?` };
    if (a[i] === target) {
      yield { t: "found", i, line: 2, text: `Yes! ${target} is at index ${i}, found after ${comparisons} comparison${comparisons === 1 ? "" : "s"}.` };
      return { index: i, comparisons };
    }
    yield { t: "out", lo: i, hi: i, line: 1, text: `No, ${a[i]} isn't ${target}. Move one place right.` };
  }
  yield { t: "notfound", line: 3, text: `Every one of the ${n} values was checked: ${target} isn't in the list.` };
  return { index: -1, comparisons };
}

/** @type {SearchAlgorithm} */
export function* binarySearch(a, target) {
  let lo = 0;
  let hi = a.length - 1;
  let comparisons = 0;
  yield { t: "range", lo, hi, line: 0, text: `The list is sorted, so each look at the middle can rule out half of what's left. Start with indexes 0 to ${hi}.` };
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    comparisons++;
    yield { t: "probe", i: mid, line: 2, text: `The middle of ${lo}–${hi} is index ${mid}, holding ${a[mid]}. Compare it with ${target}.` };
    if (a[mid] === target) {
      yield { t: "found", i: mid, line: 3, text: `${a[mid]} equals ${target}: found at index ${mid} after ${comparisons} comparison${comparisons === 1 ? "" : "s"}.` };
      return { index: mid, comparisons };
    }
    if (a[mid] < target) {
      yield { t: "out", lo, hi: mid, line: 4, text: `${a[mid]} is smaller than ${target}, so ${target} can only be further right. Rule out indexes ${lo}–${mid}.` };
      lo = mid + 1;
    } else {
      yield { t: "out", lo: mid, hi, line: 5, text: `${a[mid]} is bigger than ${target}, so ${target} can only be further left. Rule out indexes ${mid}–${hi}.` };
      hi = mid - 1;
    }
    if (lo <= hi) yield { t: "range", lo, hi, line: 1, text: `Keep searching indexes ${lo} to ${hi}.` };
  }
  yield { t: "notfound", line: 6, text: `Nothing is left to search, so ${target} isn't in the list. That took ${comparisons} comparison${comparisons === 1 ? "" : "s"}.` };
  return { index: -1, comparisons };
}

/** @type {Record<string, SearchAlgorithm>} */
export const SEARCHES = { linear: linearSearch, binary: binarySearch };

/**
 * @typedef {object} SearchState
 * @property {number[]} a
 * @property {number} target
 * @property {number} lo
 * @property {number} hi
 * @property {number} probe Index being looked at, or -1.
 * @property {number} found Index where the target was found, or -1.
 * @property {number[]} out 1 where a value has been ruled out.
 * @property {number} comparisons
 * @property {boolean} done
 * @property {string} kind
 */

/** @param {readonly number[]} a @param {number} target @returns {SearchState} */
export function searchInitial(a, target) {
  return { a: a.slice(), target, lo: 0, hi: a.length - 1, probe: -1, found: -1, out: new Array(a.length).fill(0), comparisons: 0, done: false, kind: "" };
}

/** @param {SearchState} s @param {Step} st */
export function applySearch(s, st) {
  s.kind = st.t;
  switch (st.t) {
    case "range":
      s.lo = st.lo ?? 0;
      s.hi = st.hi ?? s.a.length - 1;
      s.probe = -1;
      break;
    case "probe":
      s.comparisons++;
      s.probe = st.i ?? -1;
      break;
    case "out":
      for (let k = st.lo ?? 0; k <= (st.hi ?? -1); k++) s.out[k] = 1;
      break;
    case "found":
      s.found = st.i ?? -1;
      s.probe = -1;
      s.done = true;
      break;
    case "notfound":
      s.probe = -1;
      s.lo = 0;
      s.hi = -1;
      s.done = true;
      break;
  }
}
