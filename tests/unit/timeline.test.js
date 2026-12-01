/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { collect, Timeline } from "../../src/core/timeline.js";
import { SORTS, sortInitial, applySort } from "../../src/algorithms/sorting.js";
import { PATHS, makeGrid, pathInitial, applyPath } from "../../src/algorithms/pathfinding.js";
import { binarySearch, searchInitial, applySearch } from "../../src/algorithms/searching.js";
import { recursiveDivision } from "../../src/algorithms/maze.js";
import { makeValues } from "../../src/algorithms/inputs.js";
import { seeded } from "../../src/core/rng.js";

/** The state after k steps, replayed from scratch with nothing cached. */
function fresh(initial, steps, apply, k) {
  const s = structuredClone(initial);
  for (let i = 0; i < k; i++) apply(s, steps[i]);
  return s;
}

function cases() {
  const values = makeValues("random", 40, seeded(2));
  const g = makeGrid(21, 35);
  g.walls = recursiveDivision(21, 35, seeded(4));
  const sorted = values.slice().sort((a, b) => a - b);
  return [
    ...Object.entries(SORTS).map(([name, fn]) => ({ name, initial: sortInitial(values), steps: collect(fn(values)).steps, apply: applySort })),
    ...Object.entries(PATHS).map(([name, fn]) => ({ name, initial: pathInitial(g), steps: collect(fn(g)).steps, apply: applyPath })),
    { name: "binary", initial: searchInitial(sorted, sorted[7]), steps: collect(binarySearch(sorted, sorted[7])).steps, apply: applySearch },
  ];
}

test("random seeks back and forth reproduce the exact replayed state", () => {
  const rng = seeded(10);
  for (const c of cases()) {
    const tl = new Timeline(c.initial, c.steps, c.apply, 16);
    for (let round = 0; round < 40; round++) {
      const k = Math.floor(rng() * (tl.length + 1));
      assert.deepEqual(tl.at(k), fresh(c.initial, c.steps, c.apply, k), `${c.name} at ${k}`);
    }
  }
});

test("stepping back one at a time from the end, then forward again, matches", () => {
  for (const c of cases()) {
    const tl = new Timeline(c.initial, c.steps, c.apply, 32);
    const end = structuredClone(tl.at(tl.length));
    assert.deepEqual(end, tl.final, c.name);
    const back = Math.min(tl.length, 100);
    for (let k = tl.length; k >= tl.length - back; k--) {
      assert.deepEqual(tl.at(k), fresh(c.initial, c.steps, c.apply, k), `${c.name} back to ${k}`);
    }
    for (let k = tl.length - back; k <= tl.length; k++) tl.at(k);
    assert.deepEqual(tl.at(tl.length), end, `${c.name} forward again`);
  }
});

test("the start state is untouched and positions are clamped", () => {
  const values = [3, 1, 2];
  const initial = sortInitial(values);
  const copy = structuredClone(initial);
  const tl = new Timeline(initial, collect(SORTS.bubble(values)).steps, applySort);
  tl.at(tl.length);
  assert.deepEqual(initial, copy);
  assert.deepEqual(tl.at(-5), copy);
  assert.deepEqual(tl.at(1e9).a, [1, 2, 3]);
  assert.equal(tl.stepBefore(0), null);
  assert.equal(tl.stepBefore(tl.length).t, "done");
});
