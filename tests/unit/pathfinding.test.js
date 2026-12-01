/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PATHS, gridFromText, makeGrid, neighbours, pathCost, pathInitial, applyPath, HEAVY } from "../../src/algorithms/pathfinding.js";
import { PATH_INFO } from "../../src/algorithms/catalog.js";
import { randomWalls } from "../../src/algorithms/maze.js";
import { collect, Timeline } from "../../src/core/timeline.js";
import { seeded } from "../../src/core/rng.js";

/** Reference cheapest cost by repeated relaxation: slow, simple, independent. */
function referenceCost(g) {
  const n = g.rows * g.cols;
  const d = new Array(n).fill(Infinity);
  d[g.start] = 0;
  let changed = true;
  while (changed) {
    changed = false;
    for (let c = 0; c < n; c++) {
      if (g.walls[c] || d[c] === Infinity) continue;
      for (const nb of neighbours(g, c)) {
        if (d[c] + g.weights[nb] < d[nb]) {
          d[nb] = d[c] + g.weights[nb];
          changed = true;
        }
      }
    }
  }
  return d[g.end] === Infinity ? -1 : d[g.end];
}

/** The path runs from start to end through open, adjacent cells. */
function assertValidPath(g, path) {
  assert.equal(path[0], g.start);
  assert.equal(path.at(-1), g.end);
  for (let k = 1; k < path.length; k++) {
    assert.ok(!g.walls[path[k]], "path crosses a wall");
    assert.ok(neighbours(g, path[k - 1]).includes(path[k]), "path jumps");
  }
}

const MAZE = [
  "S..#......",
  ".#.#.####.",
  ".#...#....",
  ".####.#.#.",
  "......#.#E",
];

test("BFS finds the fewest moves on a fixed maze", () => {
  const g = gridFromText(MAZE);
  const { result } = collect(PATHS.bfs(g));
  assertValidPath(g, result.path);
  assert.equal(result.path.length - 1, referenceCost(g));
  assert.equal(result.path.length - 1, 17);
});

test("Dijkstra and A* go around heavy cells when that's cheaper; BFS doesn't", () => {
  const g = gridFromText([
    "..........",
    "S.wwwwww.E",
    "..........",
  ]);
  const bfs = collect(PATHS.bfs(g)).result;
  const dij = collect(PATHS.dijkstra(g)).result;
  const ast = collect(PATHS.astar(g)).result;
  assert.equal(bfs.path.length - 1, 9);
  assert.equal(pathCost(g, bfs.path), 6 * HEAVY + 3);
  assert.equal(dij.cost, 11);
  assert.equal(ast.cost, 11);
  assertValidPath(g, dij.path);
  assertValidPath(g, ast.path);
  assert.equal(pathCost(g, ast.path), ast.cost);
});

test("A* cost equals Dijkstra cost (and the reference) on many random grids", () => {
  const rng = seeded(99);
  let solvable = 0;
  for (let round = 0; round < 60; round++) {
    const g = makeGrid(13, 19);
    g.start = Math.floor(rng() * g.walls.length);
    g.end = Math.floor(rng() * g.walls.length);
    g.walls = randomWalls(13, 19, rng, [g.start, g.end], 0.3);
    for (let k = 0; k < g.weights.length; k++) g.weights[k] = rng() < 0.2 ? HEAVY : 1;
    const ref = referenceCost(g);
    const dij = collect(PATHS.dijkstra(g)).result;
    const ast = collect(PATHS.astar(g)).result;
    const bfs = collect(PATHS.bfs(g)).result;
    const dfs = collect(PATHS.dfs(g)).result;
    assert.equal(dij.cost, ref);
    assert.equal(ast.cost, ref);
    assert.ok(ast.visited <= dij.visited, "A* settles no more cells than Dijkstra");
    for (const r of [dij, ast, bfs, dfs]) {
      if (ref === -1) assert.deepEqual(r.path, []);
      else assertValidPath(g, r.path);
    }
    if (ref !== -1) {
      solvable++;
      assert.equal(pathCost(g, dij.path), ref);
    }
  }
  assert.ok(solvable > 20, `only ${solvable} solvable grids`);
});

test("BFS path length equals Dijkstra cost when no cell is heavy", () => {
  const rng = seeded(5);
  for (let round = 0; round < 30; round++) {
    const g = makeGrid(11, 17);
    g.walls = randomWalls(11, 17, rng, [g.start, g.end], 0.25);
    const bfs = collect(PATHS.bfs(g)).result;
    const dij = collect(PATHS.dijkstra(g)).result;
    assert.equal(bfs.path.length ? bfs.path.length - 1 : -1, dij.cost);
  }
});

test("a walled-off end gives no path, and the state says so", () => {
  const g = gridFromText(["S.#..", "..#.E", "..#.."]);
  for (const [name, fn] of Object.entries(PATHS)) {
    const { steps, result } = collect(fn(g));
    assert.deepEqual(result.path, [], name);
    const end = new Timeline(pathInitial(g), steps, applyPath).at(steps.length);
    assert.ok(end.done && !end.found, name);
    assert.equal(end.visited, 6, `${name} visits every reachable cell`);
  }
});

test("replayed state matches the result: visited cells, path and cost", () => {
  const g = gridFromText(MAZE);
  for (const [name, fn] of Object.entries(PATHS)) {
    const { steps, result } = collect(fn(g));
    const end = new Timeline(pathInitial(g), steps, applyPath).at(steps.length);
    assert.equal(end.visited, result.visited, name);
    assert.deepEqual(end.path, result.path, name);
    assert.equal(end.cost, result.cost, name);
    assert.equal(end.frontier, end.status.filter((x) => x === 1).length, name);
    const lines = PATH_INFO[name].code.length;
    for (const s of steps) assert.ok(s.line >= 0 && s.line < lines, `${name} ${s.t} line ${s.line}`);
  }
});
