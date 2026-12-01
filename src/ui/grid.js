/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Draws the path-finding grid on a canvas and lets people edit it with a
// mouse, touch or the keyboard. Each state has a shape as well as a colour:
//   waiting (frontier): ring   visited: dot   path: thick line
//   heavy cell: "5" label      start: triangle   end: target rings
//   the cell just visited: outlined square

import { HEAVY } from "../algorithms/pathfinding.js";

/** @typedef {import("../algorithms/pathfinding.js").Grid} Grid */
/** @typedef {import("../algorithms/pathfinding.js").PathState} PathState */

const COLOURS = ["bg", "line", "wall", "heavy", "heavy-ink", "visited", "visited-dot", "frontier", "path", "path-fill", "current", "start", "end", "cursor"];

export class GridView {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ tool: () => string, onEdit: () => void, announce: (text: string) => void }} opts
   */
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.opts = opts;
    /** @type {Grid | null} */
    this.grid = null;
    /** @type {PathState | null} */
    this.state = null;
    this.cursor = -1;
    this.focused = false;
    /** @type {Record<string, string>} */
    this.colours = {};
    this.readColours();
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      this.readColours();
      this.draw();
    });

    /** @type {{ mode: string, paint: number, last: number } | null} */
    this.drag = null;
    canvas.addEventListener("pointerdown", (e) => this.down(e));
    canvas.addEventListener("pointermove", (e) => this.move(e));
    canvas.addEventListener("pointerup", () => (this.drag = null));
    canvas.addEventListener("pointercancel", () => (this.drag = null));
    canvas.addEventListener("keydown", (e) => this.key(e));
    canvas.addEventListener("focus", () => {
      this.focused = true;
      if (this.cursor < 0 && this.grid) this.cursor = this.grid.start;
      this.draw();
      this.describe();
    });
    canvas.addEventListener("blur", () => {
      this.focused = false;
      this.draw();
    });
  }

  readColours() {
    const cs = getComputedStyle(document.documentElement);
    for (const k of COLOURS) this.colours[k] = cs.getPropertyValue(`--g-${k}`).trim() || "#888";
  }

  /** @param {Grid} g */
  setGrid(g) {
    this.grid = g;
    this.canvas.style.aspectRatio = `${g.cols} / ${g.rows}`;
  }

  /** @param {PathState | null} state */
  render(state) {
    this.state = state;
    this.draw();
  }

  /** @param {PointerEvent} e */
  cellAt(e) {
    const g = /** @type {Grid} */ (this.grid);
    const r = this.canvas.getBoundingClientRect();
    const c = Math.floor(((e.clientX - r.left) / r.width) * g.cols);
    const row = Math.floor(((e.clientY - r.top) / r.height) * g.rows);
    if (c < 0 || row < 0 || c >= g.cols || row >= g.rows) return -1;
    return row * g.cols + c;
  }

  /** @param {PointerEvent} e */
  down(e) {
    if (!this.grid || e.button > 0) return;
    const cell = this.cellAt(e);
    if (cell < 0) return;
    e.preventDefault();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Not a live pointer (a synthetic event): dragging still works inside the canvas.
    }
    const g = this.grid;
    let mode = this.opts.tool();
    if (cell === g.start) mode = "start";
    else if (cell === g.end) mode = "end";
    const paint = mode === "wall" ? (g.walls[cell] ? 0 : 1) : mode === "heavy" ? (g.weights[cell] > 1 ? 0 : 1) : 1;
    this.drag = { mode, paint, last: -1 };
    this.cursor = cell;
    this.applyAt(cell);
  }

  /** @param {PointerEvent} e */
  move(e) {
    if (!this.drag) return;
    const cell = this.cellAt(e);
    if (cell >= 0 && cell !== this.drag.last) this.applyAt(cell);
  }

  /** @param {number} cell */
  applyAt(cell) {
    if (!this.drag) return;
    this.drag.last = cell;
    if (this.edit(cell, this.drag.mode, this.drag.paint)) this.opts.onEdit();
  }

  /**
   * Change one cell. Returns whether anything changed.
   * @param {number} cell @param {string} mode @param {number} paint
   */
  edit(cell, mode, paint) {
    const g = /** @type {Grid} */ (this.grid);
    const fixed = cell === g.start || cell === g.end;
    switch (mode) {
      case "wall":
        if (fixed || g.walls[cell] === paint) return false;
        g.walls[cell] = paint;
        g.weights[cell] = 1;
        return true;
      case "heavy": {
        const w = paint ? HEAVY : 1;
        if (fixed || g.walls[cell] || g.weights[cell] === w) return false;
        g.weights[cell] = w;
        return true;
      }
      case "erase":
        if (!g.walls[cell] && g.weights[cell] === 1) return false;
        g.walls[cell] = 0;
        g.weights[cell] = 1;
        return true;
      case "start":
        if (cell === g.end || cell === g.start) return false;
        g.start = cell;
        g.walls[cell] = 0;
        return true;
      case "end":
        if (cell === g.start || cell === g.end) return false;
        g.end = cell;
        g.walls[cell] = 0;
        return true;
    }
    return false;
  }

  /** @param {KeyboardEvent} e */
  key(e) {
    const g = this.grid;
    if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.cursor < 0) this.cursor = g.start;
    const r = Math.floor(this.cursor / g.cols);
    const c = this.cursor % g.cols;
    /** @type {number | null} */
    let next = null;
    if (e.key === "ArrowUp") next = Math.max(0, r - 1) * g.cols + c;
    else if (e.key === "ArrowDown") next = Math.min(g.rows - 1, r + 1) * g.cols + c;
    else if (e.key === "ArrowLeft") next = r * g.cols + Math.max(0, c - 1);
    else if (e.key === "ArrowRight") next = r * g.cols + Math.min(g.cols - 1, c + 1);
    if (next !== null) {
      e.preventDefault();
      e.stopPropagation();
      this.cursor = next;
      this.draw();
      this.describe();
      return;
    }
    /** @type {string | null} */
    let mode = null;
    if (e.key === " " || e.key === "Enter") mode = this.opts.tool();
    else if (e.key === "s" || e.key === "S") mode = "start";
    else if (e.key === "e" || e.key === "E") mode = "end";
    if (!mode) return;
    e.preventDefault();
    e.stopPropagation();
    const cell = this.cursor;
    const paint = mode === "wall" ? (g.walls[cell] ? 0 : 1) : mode === "heavy" ? (g.weights[cell] > 1 ? 0 : 1) : 1;
    if (this.edit(cell, mode, paint)) this.opts.onEdit();
    this.describe();
  }

  /** Say what's under the keyboard cursor. */
  describe() {
    const g = this.grid;
    if (!g || this.cursor < 0) return;
    const cell = this.cursor;
    const what =
      cell === g.start ? "the start" :
      cell === g.end ? "the end" :
      g.walls[cell] ? "a wall" :
      g.weights[cell] > 1 ? `a heavy cell (cost ${g.weights[cell]})` : "open";
    const st = this.state?.status[cell];
    const seen = this.state?.path.includes(cell) ? ", on the path" : st === 2 ? ", visited" : st === 1 ? ", waiting" : "";
    this.opts.announce(`Row ${Math.floor(cell / g.cols) + 1}, column ${(cell % g.cols) + 1}: ${what}${seen}.`);
  }

  draw() {
    const g = this.grid;
    if (!g) return;
    const cv = this.canvas;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = cv.clientWidth || g.cols * 20;
    const size = W / g.cols;
    const H = size * g.rows;
    const pw = Math.round(W * dpr);
    const ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    const ctx = /** @type {CanvasRenderingContext2D} */ (cv.getContext("2d"));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const C = this.colours;
    const st = this.state;
    const onPath = new Set(st?.path ?? []);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    for (let cell = 0; cell < g.rows * g.cols; cell++) {
      const x = (cell % g.cols) * size;
      const y = Math.floor(cell / g.cols) * size;
      if (g.walls[cell]) {
        ctx.fillStyle = C.wall;
        ctx.fillRect(x, y, size, size);
        continue;
      }
      const status = st?.status[cell] ?? 0;
      if (onPath.has(cell)) {
        ctx.fillStyle = C["path-fill"];
        ctx.fillRect(x, y, size, size);
      } else if (status === 2) {
        ctx.fillStyle = C.visited;
        ctx.fillRect(x, y, size, size);
      } else if (g.weights[cell] > 1) {
        ctx.fillStyle = C.heavy;
        ctx.fillRect(x, y, size, size);
      }
      if (g.weights[cell] > 1) {
        ctx.fillStyle = C["heavy-ink"];
        ctx.font = `600 ${Math.max(8, size * 0.42)}px system-ui, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(String(g.weights[cell]), x + size * 0.12, y + size * 0.06);
      }
      if (status === 2 && !onPath.has(cell)) {
        ctx.fillStyle = C["visited-dot"];
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size * 0.13, 0, Math.PI * 2);
        ctx.fill();
      } else if (status === 1) {
        ctx.strokeStyle = C.frontier;
        ctx.lineWidth = Math.max(1.5, size * 0.1);
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size * 0.28, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Grid lines.
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < g.cols; c++) {
      ctx.moveTo(Math.round(c * size) + 0.5, 0);
      ctx.lineTo(Math.round(c * size) + 0.5, H);
    }
    for (let r = 1; r < g.rows; r++) {
      ctx.moveTo(0, Math.round(r * size) + 0.5);
      ctx.lineTo(W, Math.round(r * size) + 0.5);
    }
    ctx.stroke();

    const centre = (/** @type {number} */ cell) => [(cell % g.cols) * size + size / 2, Math.floor(cell / g.cols) * size + size / 2];

    // The path, as a thick line through the cell centres.
    if (st && st.path.length > 1) {
      ctx.strokeStyle = C.path;
      ctx.lineWidth = Math.max(3, size * 0.26);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      st.path.forEach((cell, k) => {
        const [px, py] = centre(cell);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // The cell just visited.
    if (st && st.current >= 0 && !st.done) {
      const [px, py] = centre(st.current);
      ctx.strokeStyle = C.current;
      ctx.lineWidth = Math.max(2, size * 0.12);
      ctx.strokeRect(px - size * 0.42, py - size * 0.42, size * 0.84, size * 0.84);
    }

    // Start: a triangle pointing right. End: target rings.
    {
      const [sx, sy] = centre(g.start);
      const r = size * 0.36;
      ctx.fillStyle = C.start;
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.75, sy - r);
      ctx.lineTo(sx + r, sy);
      ctx.lineTo(sx - r * 0.75, sy + r);
      ctx.closePath();
      ctx.fill();
      const [ex, ey] = centre(g.end);
      ctx.strokeStyle = C.end;
      ctx.fillStyle = C.end;
      ctx.lineWidth = Math.max(1.5, size * 0.09);
      ctx.beginPath();
      ctx.arc(ex, ey, size * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, ey, size * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.focused && this.cursor >= 0) {
      const x = (this.cursor % g.cols) * size;
      const y = Math.floor(this.cursor / g.cols) * size;
      ctx.strokeStyle = C.cursor;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
      ctx.setLineDash([]);
    }
  }
}
