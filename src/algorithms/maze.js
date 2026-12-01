/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Grid generators: scattered random walls, and a recursive-division maze.
//
// Recursive division: start with an open room, build a wall across it with
// one gap, then do the same to each side, until the rooms are too small to
// split. Walls go on odd rows or columns and gaps on even ones, so no later
// wall can block an earlier gap: every open cell stays reachable, and there
// is exactly one route between any two of them.

import { randInt } from "../core/rng.js";

/**
 * @param {number} rows Odd, for a tidy maze.
 * @param {number} cols Odd, for a tidy maze.
 * @param {() => number} rng
 * @returns {Uint8Array} 1 where there's a wall.
 */
export function recursiveDivision(rows, cols, rng) {
  const walls = new Uint8Array(rows * cols);
  // An explicit stack of rooms (inclusive bounds) instead of recursion.
  /** @type {[number, number, number, number][]} */
  const rooms = [[0, 0, rows - 1 - ((rows - 1) % 2), cols - 1 - ((cols - 1) % 2)]];
  while (rooms.length) {
    const [r0, c0, r1, c1] = /** @type {[number, number, number, number]} */ (rooms.pop());
    const h = r1 - r0 + 1;
    const w = c1 - c0 + 1;
    if (h < 3 && w < 3) continue;
    const horizontal = h < 3 ? false : w < 3 ? true : h > w ? true : w > h ? false : rng() < 0.5;
    if (horizontal) {
      const r = r0 + 1 + 2 * randInt(rng, 0, (r1 - r0) / 2 - 1); // odd offset from r0
      const gap = c0 + 2 * randInt(rng, 0, (c1 - c0) / 2); // even offset from c0
      for (let c = c0; c <= c1; c++) if (c !== gap) walls[r * cols + c] = 1;
      rooms.push([r0, c0, r - 1, c1], [r + 1, c0, r1, c1]);
    } else {
      const c = c0 + 1 + 2 * randInt(rng, 0, (c1 - c0) / 2 - 1);
      const gap = r0 + 2 * randInt(rng, 0, (r1 - r0) / 2);
      for (let r = r0; r <= r1; r++) if (r !== gap) walls[r * cols + c] = 1;
      rooms.push([r0, c0, r1, c - 1], [r0, c + 1, r1, c1]);
    }
  }
  // With an even size, the last row or column is outside the maze: wall it off.
  if (rows % 2 === 0) for (let c = 0; c < cols; c++) walls[(rows - 1) * cols + c] = 1;
  if (cols % 2 === 0) for (let r = 0; r < rows; r++) walls[r * cols + cols - 1] = 1;
  return walls;
}

/**
 * The nearest cell on an even row and even column: always open in a maze.
 * @param {number} rows @param {number} cols @param {number} cell
 */
export function snapToRoom(rows, cols, cell) {
  const even = (/** @type {number} */ x, /** @type {number} */ max) => Math.min(max - 1 - ((max - 1) % 2), x - (x % 2));
  return even(Math.floor(cell / cols), rows) * cols + even(cell % cols, cols);
}

/**
 * Scattered walls; the cells in `keep` stay open. Not always solvable.
 * @param {number} rows @param {number} cols @param {() => number} rng
 * @param {number[]} keep @param {number} [density]
 */
export function randomWalls(rows, cols, rng, keep, density = 0.28) {
  const walls = new Uint8Array(rows * cols);
  for (let k = 0; k < walls.length; k++) if (rng() < density) walls[k] = 1;
  for (const k of keep) walls[k] = 0;
  return walls;
}
