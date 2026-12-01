/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { recursiveDivision, randomWalls, snapToRoom } from "../../src/algorithms/maze.js";
import { makeGrid, neighbours } from "../../src/algorithms/pathfinding.js";
import { seeded } from "../../src/core/rng.js";

/** How many open cells can be reached from `from`. */
function reachable(g, from) {
  const seen = new Uint8Array(g.rows * g.cols);
  const stack = [from];
  seen[from] = 1;
  let count = 0;
  while (stack.length) {
    const c = stack.pop();
    count++;
    for (const n of neighbours(g, c)) {
      if (!seen[n]) {
        seen[n] = 1;
        stack.push(n);
      }
    }
  }
  return count;
}

for (const [rows, cols] of [[21, 35], [5, 5], [3, 9], [15, 15], [20, 30], [31, 41]]) {
  test(`recursive division makes a connected maze (${rows}×${cols})`, () => {
    for (let seed = 1; seed <= 25; seed++) {
      const g = makeGrid(rows, cols);
      g.walls = recursiveDivision(rows, cols, seeded(seed));
      g.start = snapToRoom(rows, cols, g.start);
      g.end = snapToRoom(rows, cols, g.end);
      assert.equal(g.walls[g.start], 0, "start is open");
      assert.equal(g.walls[g.end], 0, "end is open");
      const open = g.walls.length - g.walls.reduce((a, b) => a + b, 0);
      assert.equal(reachable(g, g.start), open, `seed ${seed}: every open cell is reachable`);
      if (rows >= 5 && cols >= 5) assert.ok(open < g.walls.length * 0.8, "it has walls");
    }
  });
}

test("a recursive-division maze is perfect: exactly one route between any two cells", () => {
  const rows = 21;
  const cols = 35;
  const g = makeGrid(rows, cols);
  g.walls = recursiveDivision(rows, cols, seeded(11));
  // A connected graph is a tree exactly when it has one edge fewer than vertices.
  let vertices = 0;
  let edges = 0;
  for (let c = 0; c < g.walls.length; c++) {
    if (g.walls[c]) continue;
    vertices++;
    edges += neighbours(g, c).length;
  }
  assert.equal(edges / 2, vertices - 1);
});

test("the default start and end are open in any maze", () => {
  const g = makeGrid(21, 35);
  for (let seed = 1; seed < 30; seed++) {
    const walls = recursiveDivision(21, 35, seeded(seed));
    assert.equal(walls[g.start], 0);
    assert.equal(walls[g.end], 0);
  }
});

test("random walls keep the start and end open and roughly match the density", () => {
  const walls = randomWalls(20, 40, seeded(8), [0, 799], 0.3);
  assert.equal(walls[0], 0);
  assert.equal(walls[799], 0);
  const share = walls.reduce((a, b) => a + b, 0) / walls.length;
  assert.ok(share > 0.22 && share < 0.38, String(share));
});
