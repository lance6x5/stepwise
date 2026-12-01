/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// What the side panel shows for each algorithm: pseudocode (the step
// generators refer to its lines by index), complexity, and when to use it.

/**
 * @typedef {object} AlgorithmInfo
 * @property {string} name
 * @property {string} summary One-line idea.
 * @property {string[]} code Pseudocode lines; leading spaces show nesting.
 * @property {{ best: string, average: string, worst: string, space: string }} cost
 * @property {string} [stable] For sorts: "Yes" or "No", with a reason.
 * @property {string} when When to reach for it.
 */

/** @type {Record<string, AlgorithmInfo>} */
export const SORT_INFO = {
  bubble: {
    name: "Bubble sort",
    summary: "Sweep through the list again and again, swapping neighbours that are out of order, until a sweep makes no swaps.",
    code: [
      "for end from n − 1 down to 1",
      "  swapped ← false",
      "  for i from 0 to end − 1",
      "    if a[i] > a[i + 1]",
      "      swap a[i] and a[i + 1]; swapped ← true",
      "  a[end] is now in its final place",
      "  if not swapped: stop, the rest is in order",
      "done",
    ],
    cost: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    stable: "Yes: neighbours only swap when the left one is strictly bigger.",
    when: "Mostly for learning. Its one practical trick is the early stop: on a list that is already sorted, or nearly so, one or two passes finish the job.",
  },
  insertion: {
    name: "Insertion sort",
    summary: "Grow a sorted part on the left, sliding each new value left until it fits, the way many people sort a hand of cards.",
    code: [
      "for i from 1 to n − 1",
      "  j ← i",
      "  while j > 0 and a[j − 1] > a[j]",
      "    swap a[j − 1] and a[j]",
      "    j ← j − 1",
      "done",
    ],
    cost: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    stable: "Yes: a value never slides past an equal one.",
    when: "Small lists (a few dozen items) and lists that are nearly sorted, where it does very little work. Fast library sorts often switch to it for short pieces.",
  },
  selection: {
    name: "Selection sort",
    summary: "Find the smallest value that's left and swap it to the front of the unsorted part. Repeat.",
    code: [
      "for i from 0 to n − 2",
      "  min ← i",
      "  for j from i + 1 to n − 1",
      "    if a[j] < a[min]",
      "      min ← j",
      "  swap a[i] and a[min] (if they differ)",
      "  a[i] is now in its final place",
      "done",
    ],
    cost: { best: "O(n²)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    stable: "No: the long-distance swap can jump a value past an equal one.",
    when: "When writes are expensive and comparisons are cheap: it makes at most n − 1 swaps. It always does the same number of comparisons, whatever the input.",
  },
  merge: {
    name: "Merge sort",
    summary: "Split the list in half, sort each half, then merge the two sorted halves by repeatedly taking the smaller front value.",
    code: [
      "mergeSort(lo, hi):",
      "  if lo ≥ hi: return (one value is sorted)",
      "  mid ← ⌊(lo + hi) / 2⌋",
      "  mergeSort(lo, mid); mergeSort(mid + 1, hi)",
      "  copy a[lo..hi] into temp",
      "  i ← lo; j ← mid + 1",
      "  for k from lo to hi",
      "    if j > hi or (i ≤ mid and temp[i] ≤ temp[j])",
      "      a[k] ← temp[i]; i ← i + 1",
      "    else a[k] ← temp[j]; j ← j + 1",
      "done",
    ],
    cost: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(n)" },
    stable: "Yes: on a tie, the value from the left half goes first.",
    when: "When you need a guaranteed O(n log n) and a stable result, or data that doesn't fit in memory (merging works well on files and streams). The cost is the extra temporary space.",
  },
  quick: {
    name: "Quick sort (Lomuto)",
    summary: "Pick a pivot, move smaller values to its left and the rest to its right, then sort each side the same way. This version uses the Lomuto partition, with the last value as the pivot.",
    code: [
      "quickSort(lo, hi):",
      "  if lo ≥ hi: return",
      "  pivot ← a[hi]",
      "  i ← lo",
      "  for j from lo to hi − 1",
      "    if a[j] < pivot",
      "      swap a[i] and a[j]; i ← i + 1",
      "  swap a[i] and a[hi] (the pivot is now in place)",
      "  quickSort(lo, i − 1); quickSort(i + 1, hi)",
      "done",
    ],
    cost: { best: "O(n log n)", average: "O(n log n)", worst: "O(n²)", space: "O(log n) to O(n)" },
    stable: "No: partitioning swaps values over long distances.",
    when: "A fast general-purpose in-memory sort. Taking the last value as the pivot goes badly on sorted, reversed and few-unique input (try them); real libraries choose pivots more carefully and switch strategy when things go wrong.",
  },
  heap: {
    name: "Heap sort",
    summary: "Arrange the list as a max-heap so the largest value sits at the front, swap it to the end, repair the heap, and repeat.",
    code: [
      "build a max-heap: siftDown(i, n) for i from ⌊n/2⌋ − 1 down to 0",
      "for end from n − 1 down to 1",
      "  swap a[0] and a[end]",
      "  siftDown(0, end)",
      "siftDown(i, size):",
      "  c ← the larger child of i (inside size)",
      "  if a[c] > a[i]",
      "    swap a[i] and a[c]; i ← c; repeat",
      "  else stop",
      "done",
    ],
    cost: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(1)" },
    stable: "No: swaps with the root move values far past equal ones.",
    when: "When you want O(n log n) even in the worst case without extra memory. In practice it's often slower than quick sort because it jumps around the array.",
  },
};

/** @type {Record<string, AlgorithmInfo>} */
export const SEARCH_INFO = {
  linear: {
    name: "Linear search",
    summary: "Look at each value in turn until you find the one you want or run out.",
    code: ["for i from 0 to n − 1", "  if a[i] = target", "    return i", "return \"not found\""],
    cost: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)" },
    when: "Short lists, unsorted lists, or a one-off search where sorting first would cost more than it saves. It needs nothing from the data.",
  },
  binary: {
    name: "Binary search",
    summary: "On a sorted list, look at the middle value and throw away the half that can't hold the target. Repeat.",
    code: [
      "lo ← 0; hi ← n − 1",
      "while lo ≤ hi",
      "  mid ← ⌊(lo + hi) / 2⌋",
      "  if a[mid] = target: return mid",
      "  if a[mid] < target: lo ← mid + 1",
      "  else: hi ← mid − 1",
      "return \"not found\"",
    ],
    cost: { best: "O(1)", average: "O(log n)", worst: "O(log n)", space: "O(1)" },
    when: "Any sorted list you search more than once. A million values take at most 20 looks. With repeated values it finds one of them, not necessarily the first.",
  },
};

/** @type {Record<string, AlgorithmInfo>} */
export const PATH_INFO = {
  bfs: {
    name: "Breadth-first search (BFS)",
    summary: "Explore outward in rings: every cell one move away, then two moves, and so on. A queue keeps the order.",
    code: [
      "add start to the queue; mark it seen",
      "while the queue isn't empty",
      "  cell ← take from the front of the queue",
      "  if cell = end: follow parents back, done",
      "  for each open neighbour n of cell",
      "    if n not seen: mark it; parent[n] ← cell; add n to the back",
      "no path",
    ],
    cost: { best: "O(1)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)" },
    when: "Fewest moves when every move costs the same: mazes, friend-of-a-friend links, puzzle states. It ignores heavy cells, so it can pick a costly route.",
  },
  dfs: {
    name: "Depth-first search (DFS)",
    summary: "Follow one route as far as it goes, then back up to the most recent fork and try the next way. A stack keeps the order.",
    code: [
      "push start onto the stack",
      "while the stack isn't empty",
      "  cell ← pop from the top of the stack",
      "  if cell was visited already: skip it",
      "  visit cell; if cell = end: follow parents back, done",
      "  for each open neighbour n of cell",
      "    if n not visited: push n (came from cell)",
      "no path",
    ],
    cost: { best: "O(1)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)" },
    when: "Asking whether a route exists at all, exploring every option (puzzles, backtracking), or ordering tasks by their dependencies. Not for shortest paths.",
  },
  dijkstra: {
    name: "Dijkstra's algorithm",
    summary: "Always settle the waiting cell with the lowest total cost so far. Once a cell is settled, no cheaper route to it exists.",
    code: [
      "cost[start] ← 0; add start to the waiting cells",
      "while cells are waiting",
      "  cell ← the waiting cell with the lowest cost",
      "  if cell is settled already: skip it",
      "  settle cell; if cell = end: follow parents back, done",
      "  for each open neighbour n of cell",
      "    if cost[cell] + weight(n) < cost[n]",
      "      cost[n] ← cost[cell] + weight(n); parent[n] ← cell; add n",
      "no path",
    ],
    cost: { best: "O(1)", average: "O((V + E) log V)", worst: "O((V + E) log V)", space: "O(V)" },
    when: "Cheapest routes when moves cost different amounts (road lengths, heavy cells), as long as no cost is negative. With a priority queue as here, it scales to large maps.",
  },
  astar: {
    name: "A* search (Manhattan)",
    summary: "Dijkstra plus a guess: settle the cell with the lowest f = g + h, where g is the cost so far and h is the Manhattan distance left to the end.",
    code: [
      "g[start] ← 0; add start to the waiting cells",
      "while cells are waiting",
      "  cell ← the waiting cell with the lowest f = g + h",
      "  if cell is settled already: skip it",
      "  settle cell; if cell = end: follow parents back, done",
      "  for each open neighbour n of cell",
      "    if g[cell] + weight(n) < g[n]",
      "      g[n] ← g[cell] + weight(n); parent[n] ← cell; add n",
      "no path",
    ],
    cost: { best: "O(d)", average: "Depends on the guess", worst: "O((V + E) log V)", space: "O(V)" },
    when: "Cheapest route to one known goal, such as game maps and route planners. The Manhattan guess never overestimates on a grid where each move costs at least 1, so the path is still the cheapest, and far fewer cells get explored.",
  },
};
