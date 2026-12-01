/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeValues, parseList, MAX_SIZE } from "../../src/algorithms/inputs.js";
import { seeded } from "../../src/core/rng.js";

test("input kinds have the shape their names promise", () => {
  const rng = seeded(1);
  const rev = makeValues("reversed", 30, rng);
  assert.ok(rev.every((v, i) => i === 0 || rev[i - 1] > v));
  const few = makeValues("few", 50, rng);
  assert.ok(new Set(few).size <= 4);
  const nearly = makeValues("nearly", 50, rng);
  const sorted = nearly.slice().sort((a, b) => a - b);
  const misplaced = nearly.filter((v, i) => v !== sorted[i]).length;
  assert.ok(misplaced > 0 && misplaced <= 20, String(misplaced));
  for (const kind of ["random", "nearly", "reversed", "few"]) {
    for (const n of [2, 5, 100]) {
      const a = makeValues(kind, n, rng);
      assert.equal(a.length, n);
      assert.ok(a.every((v) => Number.isInteger(v) && v >= 1 && v <= 99));
    }
  }
});

test("the same seed gives the same input", () => {
  assert.deepEqual(makeValues("random", 20, seeded(5)), makeValues("random", 20, seeded(5)));
});

test("custom lists: commas, spaces and semicolons; clear errors otherwise", () => {
  assert.deepEqual(parseList("5, 3 8;1"), { values: [5, 3, 8, 1] });
  assert.deepEqual(parseList("  0,999  "), { values: [0, 999] });
  for (const bad of ["7", "", "1, 2, x", "1, -2", "1.5, 2", "1, 1000", Array(MAX_SIZE + 1).fill(1).join(",")]) {
    assert.ok("error" in parseList(bad), bad);
  }
  assert.ok("values" in parseList(Array(MAX_SIZE).fill(1).join(",")));
});
