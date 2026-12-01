/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Path finding on a grid, as pure generators. Cells are numbered row by row
// (cell = row * cols + col). Moves go up, right, down and left. Entering a
// cell costs its weight: 1 normally, HEAVY for a heavy cell.
// Step kinds: frontier(cell), visit(cell), path(cells, cost), nopath.

/** @typedef {import("../core/timeline.js").Step} Step */
/**
 * @typedef {object} Grid
 * @property {number} rows
 * @property {number} cols
 * @property {Uint8Array} walls 1 where there's a wall.
 * @property {Uint8Array} weights Cost to enter each cell (1 or more).
 * @property {number} start
 * @property {number} end
 */
/**
 * @typedef {{ path: number[], cost: number, visited: number }} PathResult
 * @typedef {(g: Grid) => Generator<Step, PathResult, unknown>} PathAlgorithm
 */

export const HEAVY = 5;

/** @param {number} rows @param {number} cols @returns {Grid} */
export function makeGrid(rows, cols) {
  const mid = Math.floor(rows / 2);
  // Even columns, so the default spots are open in a recursive-division maze.
  const startCol = Math.max(0, 2 * Math.round(cols / 10));
  const endCol = Math.max(0, cols - 1 - 2 * Math.round(cols / 10));
  return {
    rows,
    cols,
    walls: new Uint8Array(rows * cols),
    weights: new Uint8Array(rows * cols).fill(1),
    start: (mid - (mid % 2)) * cols + startCol,
    end: (mid - (mid % 2)) * cols + endCol - ((endCol % 2)),
  };
}

/**
 * Parse a grid from text rows: "#" wall, "S" start, "E" end, "w" heavy cell
 * (S and E sit on normal cells), anything else open. Used by tests.
 * @param {string[]} lines
 * @returns {Grid}
 */
export function gridFromText(lines) {
  const rows = lines.length;
  const cols = lines[0].length;
  const g = makeGrid(rows, cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = lines[r][c];
      const cell = r * cols + c;
      if (ch === "#") g.walls[cell] = 1;
      if (ch === "w") g.weights[cell] = HEAVY;
      if (ch === "S") g.start = cell;
      if (ch === "E") g.end = cell;
    }
  }
  return g;
}

/** @param {Grid} g @param {number} cell */
export function where(g, cell) {
  return `row ${Math.floor(cell / g.cols) + 1}, column ${(cell % g.cols) + 1}`;
}

/**
 * Open neighbours in a fixed order: up, right, down, left.
 * @param {Grid} g @param {number} cell
 */
export function neighbours(g, cell) {
  const r = Math.floor(cell / g.cols);
  const c = cell % g.cols;
  /** @type {number[]} */
  const out = [];
  if (r > 0) out.push(cell - g.cols);
  if (c < g.cols - 1) out.push(cell + 1);
  if (r < g.rows - 1) out.push(cell + g.cols);
  if (c > 0) out.push(cell - 1);
  return out.filter((n) => !g.walls[n]);
}

/** @param {Grid} g @param {number} a @param {number} b */
export function manhattan(g, a, b) {
  return Math.abs(Math.floor(a / g.cols) - Math.floor(b / g.cols)) + Math.abs((a % g.cols) - (b % g.cols));
}

/** Cost of a path: the weights of every cell entered after the start. @param {Grid} g @param {number[]} path */
export function pathCost(g, path) {
  let cost = 0;
  for (let k = 1; k < path.length; k++) cost += g.weights[path[k]];
  return cost;
}

/** @param {Int32Array} parent @param {number} end */
function trace(parent, end) {
  const path = [end];
  while (parent[path[path.length - 1]] >= 0) path.push(parent[path[path.length - 1]]);
  return path.reverse();
}

/** @param {number} n @param {string} word */
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Breadth-first search: explores in rings; shortest in number of moves. @type {PathAlgorithm} */
export function* bfs(g) {
  const seen = new Uint8Array(g.rows * g.cols);
  const parent = new Int32Array(g.rows * g.cols).fill(-1);
  const queue = [g.start];
  let head = 0;
  let visited = 0;
  seen[g.start] = 1;
  yield { t: "frontier", cell: g.start, line: 0, text: `Start at ${where(g, g.start)}: put it in the queue.` };
  while (head < queue.length) {
    const cell = queue[head++];
    visited++;
    yield { t: "visit", cell, line: 2, text: `Take the oldest cell in the queue, ${where(g, cell)}, and visit it.` };
    if (cell === g.end) {
      const path = trace(parent, cell);
      const cost = pathCost(g, path);
      yield { t: "path", cells: path, cost, line: 3, text: `Reached the end. Following the links back gives a path of ${plural(path.length - 1, "move")}, the fewest possible (BFS ignores heavy cells).` };
      return { path, cost, visited };
    }
    for (const nb of neighbours(g, cell)) {
      if (seen[nb]) continue;
      seen[nb] = 1;
      parent[nb] = cell;
      queue.push(nb);
      yield { t: "frontier", cell: nb, line: 5, text: `Neighbour ${where(g, nb)} is new: remember we came from ${where(g, cell)} and add it to the back of the queue.` };
    }
  }
  yield { t: "nopath", line: 6, text: `The queue is empty and the end was never reached: walls cut it off. ${plural(visited, "cell")} visited.` };
  return { path: [], cost: -1, visited };
}

/** Depth-first search: follows one route as far as it goes, then backs up. @type {PathAlgorithm} */
export function* dfs(g) {
  const done = new Uint8Array(g.rows * g.cols);
  const parent = new Int32Array(g.rows * g.cols).fill(-1);
  /** @type {[number, number][]} */
  const stack = [[g.start, -1]];
  let visited = 0;
  yield { t: "frontier", cell: g.start, line: 0, text: `Start at ${where(g, g.start)}: push it onto the stack.` };
  while (stack.length) {
    const [cell, from] = /** @type {[number, number]} */ (stack.pop());
    if (done[cell]) continue;
    done[cell] = 1;
    parent[cell] = from;
    visited++;
    yield { t: "visit", cell, line: 4, text: `Pop the newest cell, ${where(g, cell)}, off the stack and visit it.` };
    if (cell === g.end) {
      const path = trace(parent, cell);
      const cost = pathCost(g, path);
      yield { t: "path", cells: path, cost, line: 4, text: `Reached the end along a path of ${plural(path.length - 1, "move")}. DFS finds a path, but not necessarily the shortest one.` };
      return { path, cost, visited };
    }
    // Push in reverse so the first neighbour (up) is explored first.
    const nbs = neighbours(g, cell).reverse();
    for (const nb of nbs) {
      if (done[nb]) continue;
      stack.push([nb, cell]);
      yield { t: "frontier", cell: nb, line: 6, text: `Push neighbour ${where(g, nb)} onto the stack.` };
    }
  }
  yield { t: "nopath", line: 7, text: `The stack is empty and the end was never reached: walls cut it off. ${plural(visited, "cell")} visited.` };
  return { path: [], cost: -1, visited };
}

/** A binary min-heap of [priority, tiebreak, seq, cell]. */
class MinHeap {
  constructor() {
    /** @type {[number, number, number, number][]} */
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  /** @param {[number, number, number, number]} a @param {[number, number, number, number]} b */
  static less(a, b) {
    return a[0] !== b[0] ? a[0] < b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2];
  }
  /** @param {[number, number, number, number]} item */
  push(item) {
    const h = this.items;
    h.push(item);
    let i = h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!MinHeap.less(h[i], h[p])) break;
      [h[i], h[p]] = [h[p], h[i]];
      i = p;
    }
  }
  pop() {
    const h = this.items;
    const top = h[0];
    const last = /** @type {[number, number, number, number]} */ (h.pop());
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < h.length && MinHeap.less(h[l], h[m])) m = l;
        if (r < h.length && MinHeap.less(h[r], h[m])) m = r;
        if (m === i) break;
        [h[i], h[m]] = [h[m], h[i]];
        i = m;
      }
    }
    return top;
  }
}

/**
 * Dijkstra's algorithm, or A* when `astar` is set (Manhattan distance as the
 * estimate; it never overestimates because every move costs at least 1).
 * @param {Grid} g @param {boolean} astar
 * @returns {Generator<Step, PathResult, unknown>}
 */
function* cheapest(g, astar) {
  const n = g.rows * g.cols;
  const dist = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const settled = new Uint8Array(n);
  const h = (/** @type {number} */ c) => (astar ? manhattan(g, c, g.end) : 0);
  const pq = new MinHeap();
  let seq = 0;
  let visited = 0;
  dist[g.start] = 0;
  pq.push([h(g.start), h(g.start), seq++, g.start]);
  yield {
    t: "frontier",
    cell: g.start,
    line: 0,
    text: astar
      ? `Start at ${where(g, g.start)}. Its cost so far (g) is 0 and its estimate to the end (h, the Manhattan distance) is ${h(g.start)}.`
      : `Start at ${where(g, g.start)} with cost 0. Every other cell starts at "unknown" (infinity).`,
  };
  while (pq.size) {
    const cell = pq.pop()[3];
    if (settled[cell]) continue; // An older, more expensive entry for a cell we've already settled.
    settled[cell] = 1;
    visited++;
    yield {
      t: "visit",
      cell,
      line: 4,
      text: astar
        ? `Settle ${where(g, cell)}: it has the lowest f = g + h = ${dist[cell]} + ${h(cell)} = ${dist[cell] + h(cell)} of all waiting cells.`
        : `Settle ${where(g, cell)}: at cost ${dist[cell]} it's the cheapest waiting cell, so no cheaper route to it can exist.`,
    };
    if (cell === g.end) {
      const path = trace(parent, cell);
      yield { t: "path", cells: path, cost: dist[cell], line: 4, text: `Reached the end. The cheapest path costs ${dist[cell]} over ${plural(path.length - 1, "move")}.` };
      return { path, cost: dist[cell], visited };
    }
    for (const nb of neighbours(g, cell)) {
      if (settled[nb]) continue;
      const nd = dist[cell] + g.weights[nb];
      if (nd < dist[nb]) {
        const better = dist[nb] !== Infinity;
        dist[nb] = nd;
        parent[nb] = cell;
        pq.push([nd + h(nb), h(nb), seq++, nb]);
        const heavy = g.weights[nb] > 1 ? ` (a heavy cell costs ${g.weights[nb]} to enter)` : "";
        const est = astar ? `; f = ${nd} + ${h(nb)} = ${nd + h(nb)}` : "";
        yield {
          t: "frontier",
          cell: nb,
          line: 7,
          text: better
            ? `Found a cheaper way into ${where(g, nb)}: cost ${nd}${heavy}${est}.`
            : `Reach ${where(g, nb)} for cost ${nd}${heavy}${est}. Add it to the waiting cells.`,
        };
      }
    }
  }
  yield { t: "nopath", line: 8, text: `No waiting cells are left and the end was never reached: walls cut it off. ${plural(visited, "cell")} settled.` };
  return { path: [], cost: -1, visited };
}

/** @type {PathAlgorithm} */
export function dijkstra(g) {
  return cheapest(g, false);
}

/** @type {PathAlgorithm} */
export function astar(g) {
  return cheapest(g, true);
}

/** @type {Record<string, PathAlgorithm>} */
export const PATHS = { bfs, dfs, dijkstra, astar };

/**
 * @typedef {object} PathState
 * @property {number[]} status Per cell: 0 untouched, 1 frontier (waiting), 2 visited.
 * @property {number} current The cell just visited, or -1.
 * @property {number} touched The cell the last step was about, or -1.
 * @property {number[]} path
 * @property {number} cost
 * @property {number} visited
 * @property {number} frontier
 * @property {boolean} done
 * @property {boolean} found
 * @property {string} kind
 */

/** @param {Grid} g @returns {PathState} */
export function pathInitial(g) {
  return { status: new Array(g.rows * g.cols).fill(0), current: -1, touched: -1, path: [], cost: -1, visited: 0, frontier: 0, done: false, found: false, kind: "" };
}

/** @param {PathState} s @param {Step} st */
export function applyPath(s, st) {
  s.kind = st.t;
  const cell = st.cell ?? -1;
  s.touched = cell;
  switch (st.t) {
    case "frontier":
      if (s.status[cell] === 0) {
        s.status[cell] = 1;
        s.frontier++;
      }
      break;
    case "visit":
      if (s.status[cell] === 1) s.frontier--;
      if (s.status[cell] !== 2) s.visited++;
      s.status[cell] = 2;
      s.current = cell;
      break;
    case "path":
      s.path = (st.cells ?? []).slice();
      s.cost = st.cost ?? -1;
      s.done = true;
      s.found = true;
      break;
    case "nopath":
      s.done = true;
      s.current = -1;
      break;
  }
}
