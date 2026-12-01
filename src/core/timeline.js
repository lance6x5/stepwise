/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Every algorithm is a generator that yields small "steps" (compare, swap,
// visit, ...). A Timeline records them once, then rebuilds the state at any
// position by replaying from the nearest saved checkpoint. That makes step
// back, scrubbing and jumping to the end cheap and exact.

/**
 * One event yielded by an algorithm. `t` names the kind of step, `line` is
 * the pseudocode line it belongs to (0-based) and `text` explains it in
 * plain language. The other fields depend on the kind.
 * @typedef {object} Step
 * @property {string} t
 * @property {number} line
 * @property {string} text
 * @property {number} [i]
 * @property {number} [j]
 * @property {number} [v]
 * @property {number} [lo]
 * @property {number} [hi]
 * @property {number[]} [idx]
 * @property {boolean} [aux]
 * @property {string} [label]
 * @property {number} [cell]
 * @property {number[]} [cells]
 * @property {number} [cost]
 */

/** A safety net: no input in the app comes close. */
export const MAX_STEPS = 400_000;

/**
 * Run a generator to the end, keeping every step and its return value.
 * @template R
 * @param {Generator<Step, R, unknown>} gen
 * @returns {{ steps: Step[], result: R }}
 */
export function collect(gen) {
  /** @type {Step[]} */
  const steps = [];
  for (;;) {
    const r = gen.next();
    if (r.done) return { steps, result: r.value };
    steps.push(r.value);
    if (steps.length > MAX_STEPS) throw new Error(`More than ${MAX_STEPS} steps`);
  }
}

/** @template S */
export class Timeline {
  /**
   * @param {S} initial State before any step. Not modified.
   * @param {Step[]} steps
   * @param {(state: S, step: Step) => void} apply Applies one step to a state, in place.
   * @param {number} [every] Steps between checkpoints.
   */
  constructor(initial, steps, apply, every = 64) {
    this.steps = steps;
    this.apply = apply;
    this.every = every;
    /** @type {S[]} */
    this.checkpoints = [];
    const s = structuredClone(initial);
    for (let k = 0; k <= steps.length; k++) {
      if (k % every === 0) this.checkpoints.push(structuredClone(s));
      if (k < steps.length) apply(s, steps[k]);
    }
    /** State after the last step. */
    this.final = s;
    this.pos = 0;
    /** @type {S} */
    this.cur = structuredClone(initial);
  }

  get length() {
    return this.steps.length;
  }

  /**
   * The state after the first `index` steps. Treat it as read-only: the
   * same object is reused by the next call.
   * @param {number} index
   * @returns {S}
   */
  at(index) {
    const target = Math.max(0, Math.min(this.steps.length, Math.floor(index)));
    if (target < this.pos || target - this.pos > this.every) {
      const c = Math.floor(target / this.every);
      this.cur = structuredClone(this.checkpoints[c]);
      this.pos = c * this.every;
    }
    while (this.pos < target) this.apply(this.cur, this.steps[this.pos++]);
    return this.cur;
  }

  /**
   * The step that led to position `index`, or null at the start.
   * @param {number} index
   */
  stepBefore(index) {
    const k = Math.min(this.steps.length, Math.floor(index));
    return k > 0 ? this.steps[k - 1] : null;
  }
}
