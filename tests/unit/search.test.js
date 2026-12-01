/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { linearSearch, binarySearch, searchInitial, applySearch } from "../../src/algorithms/searching.js";
import { SEARCH_INFO } from "../../src/algorithms/catalog.js";
import { makeValues } from "../../src/algorithms/inputs.js";
import { collect, Timeline } from "../../src/core/timeline.js";
import { seeded } from "../../src/core/rng.js";

function sortedLists() {
  const rng = seeded(3);
  const lists = [[5], [1, 3], [2, 2, 2, 2], [1, 2, 3, 4, 5, 6, 7, 8]];
  for (const kind of ["random", "few", "nearly"]) {
    for (const n of [2, 7, 16, 33, 100]) lists.push(makeValues(kind, n, rng).sort((a, b) => a - b));
  }
  return lists;
}

test("binary search finds every present value and reports absent ones", () => {
  for (const a of sortedLists()) {
    const limit = Math.floor(Math.log2(a.length)) + 1;
    for (let target = -1; target <= 101; target++) {
      const { steps, result } = collect(binarySearch(a, target));
      if (a.includes(target)) assert.equal(a[result.index], target, `${target} in ${a}`);
      else assert.equal(result.index, -1, `${target} not in ${a}`);
      assert.ok(result.comparisons <= limit, `${result.comparisons} comparisons for n=${a.length}`);
      assert.equal(steps.filter((s) => s.t === "probe").length, result.comparisons);
      const end = new Timeline(searchInitial(a, target), steps, applySearch).at(steps.length);
      assert.equal(end.found, result.index);
      assert.equal(end.comparisons, result.comparisons);
      assert.ok(end.done);
    }
  }
});

test("binary search only rules out values that can't be the target", () => {
  const a = [1, 4, 4, 9, 12, 15, 20, 31, 40];
  for (const target of [4, 13, 40]) {
    const { steps } = collect(binarySearch(a, target));
    const tl = new Timeline(searchInitial(a, target), steps, applySearch);
    for (let k = 0; k <= tl.length; k++) {
      const s = tl.at(k);
      s.out.forEach((o, i) => o && assert.notEqual(a[i], target, `index ${i} ruled out`));
    }
  }
});

test("linear search finds the first match or reports none", () => {
  for (const a of sortedLists()) {
    for (const target of [-1, a[0], a[a.length - 1], 50, 1000]) {
      const { result } = collect(linearSearch(a, target));
      assert.equal(result.index, a.indexOf(target));
      assert.equal(result.comparisons, result.index === -1 ? a.length : result.index + 1);
    }
  }
});

test("search steps point at real pseudocode lines", () => {
  for (const [name, fn] of [["linear", linearSearch], ["binary", binarySearch]]) {
    const lines = SEARCH_INFO[name].code.length;
    for (const target of [1, 50, 99]) {
      for (const s of collect(fn([1, 10, 20, 50, 60, 99], target)).steps) assert.ok(s.line >= 0 && s.line < lines, `${name} ${s.t}`);
    }
  }
});
