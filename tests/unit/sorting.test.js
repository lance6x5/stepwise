/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SORTS, sortInitial, applySort } from "../../src/algorithms/sorting.js";
import { makeValues } from "../../src/algorithms/inputs.js";
import { collect, Timeline } from "../../src/core/timeline.js";
import { seeded } from "../../src/core/rng.js";
import { SORT_INFO } from "../../src/algorithms/catalog.js";

const STABLE = ["bubble", "insertion", "merge"];

function inputs() {
  const rng = seeded(42);
  const list = [[], [7], [2, 1], [1, 2], [3, 3, 3], [5, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5]];
  for (const kind of ["random", "nearly", "reversed", "few"]) {
    for (const n of [2, 3, 10, 31, 64]) list.push(makeValues(kind, n, rng));
  }
  return list;
}

for (const [name, sort] of Object.entries(SORTS)) {
  test(`${name}: replayed final state is sorted and the counts match the steps`, () => {
    for (const input of inputs()) {
      const before = input.slice();
      const { steps, result } = collect(sort(input));
      const expected = input.slice().sort((a, b) => a - b);
      assert.deepEqual(result.result, expected, `result for ${input}`);
      const tl = new Timeline(sortInitial(input), steps, applySort);
      const end = tl.at(tl.length);
      assert.deepEqual(end.a, expected, `replayed array for ${input}`);
      assert.ok(end.done && end.sorted.every((x) => x === 1));
      const count = (t) => steps.filter((s) => s.t === t).length;
      assert.equal(count("compare"), result.comparisons);
      assert.equal(count("swap"), result.swaps);
      assert.equal(count("write"), result.writes);
      assert.equal(end.comparisons, result.comparisons);
      assert.equal(end.swaps, result.swaps);
      assert.equal(end.writes, result.writes);
      assert.deepEqual(input, before, "input untouched");
    }
  });

  test(`${name}: every step points at a real pseudocode line and explains itself`, () => {
    const lines = SORT_INFO[name].code.length;
    const { steps } = collect(sort(makeValues("random", 20, seeded(1))));
    for (const s of steps) {
      assert.ok(Number.isInteger(s.line) && s.line >= 0 && s.line < lines, `${s.t} line ${s.line}`);
      assert.ok(typeof s.text === "string" && s.text.length > 5);
    }
    assert.equal(steps.at(-1).t, "done");
  });
}

for (const name of STABLE) {
  test(`${name} sort is stable`, () => {
    const rng = seeded(7);
    for (let round = 0; round < 20; round++) {
      const items = makeValues("few", 40, rng).map((v, id) => ({ v, id }));
      const { result } = collect(SORTS[name](items, (x) => x.v));
      for (let k = 1; k < result.result.length; k++) {
        const a = result.result[k - 1];
        const b = result.result[k];
        assert.ok(a.v < b.v || (a.v === b.v && a.id < b.id), `order broken at ${k}`);
      }
    }
  });
}

test("bubble sort stops early on sorted input", () => {
  const { result } = collect(SORTS.bubble([1, 2, 3, 4, 5, 6]));
  assert.equal(result.comparisons, 5);
  assert.equal(result.swaps, 0);
});

test("quick sort uses the Lomuto scheme: the last value is the first pivot", () => {
  const { steps } = collect(SORTS.quick([4, 9, 1, 6]));
  const mark = steps.find((s) => s.t === "mark");
  assert.equal(mark.i, 3);
  assert.equal(mark.label, "pivot");
});

test("merge sort shows its temporary row while merging", () => {
  const { steps } = collect(SORTS.merge([4, 3, 2, 1]));
  const tl = new Timeline(sortInitial([4, 3, 2, 1]), steps, applySort);
  const k = steps.findIndex((s) => s.t === "copy") + 1;
  assert.deepEqual(tl.at(k).aux, [4, 3]);
  assert.equal(tl.at(tl.length).aux, null);
});
