/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The bar and grid views in a real browser: what they draw and how the grid
// responds to pointer and keyboard editing.
import { test, assert, run } from "./harness.js";
import { BarView, markerPath } from "../../src/ui/bars.js";
import { GridView } from "../../src/ui/grid.js";
import { makeGrid, pathInitial, HEAVY } from "../../src/algorithms/pathfinding.js";

const svg = /** @type {SVGSVGElement} */ (/** @type {unknown} */ (document.getElementById("bars")));
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById("grid"));

test("bars: one bar per value, heights follow the values", () => {
  const view = new BarView(svg);
  view.render({ values: [10, 40, 20, 80], max: 80, kinds: ["", "compare", "swap", "done"], faded: [true, false, false, false], range: { lo: 1, hi: 3 } });
  const rects = [...svg.querySelectorAll("rect.bar:not(.aux)")];
  assert(rects.length === 4, `${rects.length} bars`);
  const h = rects.map((r) => Number(r.getAttribute("height")));
  assert(h[3] > h[1] && h[1] > h[2] && h[2] > h[0], h.join(","));
  assert(rects.map((r) => /** @type {HTMLElement} */ (/** @type {unknown} */ (r)).dataset.v).join() === "10,40,20,80");
  assert(rects[0].classList.contains("faded"));
  assert(rects[1].classList.contains("k-compare") && rects[2].classList.contains("k-swap"));
  assert(svg.querySelector(".bracket")?.getAttribute("d"), "range bracket drawn");
});

test("bars: each highlight has its own marker shape, not just a colour", () => {
  const shapes = ["compare", "swap", "mark", "done"].map((k) => markerPath(/** @type {any} */ (k), 10, 10, 5));
  assert(new Set(shapes).size === 4, "four distinct shapes");
  assert(markerPath("", 10, 10, 5) === "", "plain bars have no marker");
  const markers = [...svg.querySelectorAll("path.marker")].filter((p) => p.getAttribute("d"));
  assert(markers.length === 3, `${markers.length} markers`);
});

test("bars: merge sort's temporary row and the search target line", () => {
  const view = new BarView(svg);
  view.render({ values: [5, 6, 7, 8], max: 8, kinds: ["", "", "", ""], faded: [false, false, false, false], range: null, aux: { lo: 2, values: [8, 7], taken: [1, 0], kinds: ["", "compare"] }, target: 6 });
  const aux = [...svg.querySelectorAll("rect.aux")].filter((r) => Number(r.getAttribute("height")) > 0);
  assert(aux.length === 2, `${aux.length} temporary bars`);
  assert(aux[0].classList.contains("faded") && aux[1].classList.contains("k-compare"));
  assert(svg.querySelector(".target-label")?.textContent === "target 6");
});

test("bars: value labels appear only when there's room", () => {
  const view = new BarView(svg);
  const many = Array.from({ length: 100 }, (_, i) => i + 1);
  view.render({ values: many, max: 100, kinds: many.map(() => /** @type {""} */ ("")), faded: many.map(() => false), range: null });
  assert([...svg.querySelectorAll(".bar-value")].every((t) => t.textContent === ""), "no labels on 100 bars");
});

/** @returns {[GridView, import("../../src/algorithms/pathfinding.js").Grid, { edits: number, said: string, tool: string }]} */
function gridSetup() {
  const g = makeGrid(9, 15);
  const log = { edits: 0, said: "", tool: "wall" };
  const view = new GridView(canvas, { tool: () => log.tool, onEdit: () => log.edits++, announce: (t) => (log.said = t) });
  view.setGrid(g);
  view.render(pathInitial(g));
  return [view, g, log];
}

/** @param {number} cell @param {import("../../src/algorithms/pathfinding.js").Grid} g @param {string} type */
function pointer(cell, g, type) {
  const r = canvas.getBoundingClientRect();
  const x = r.left + ((cell % g.cols) + 0.5) * (r.width / g.cols);
  const y = r.top + (Math.floor(cell / g.cols) + 0.5) * (r.height / g.rows);
  canvas.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1, button: 0 }));
}

test("grid: draws at the canvas size", () => {
  const [, g] = gridSetup();
  assert(canvas.width > 0 && canvas.height > 0, "canvas has pixels");
  const ratio = canvas.width / canvas.height;
  assert(Math.abs(ratio - g.cols / g.rows) < 0.05, `aspect ${ratio}`);
});

test("grid: click and drag draws walls, clicking a wall again removes it", () => {
  const [, g, log] = gridSetup();
  pointer(0, g, "pointerdown");
  pointer(1, g, "pointermove");
  pointer(2, g, "pointermove");
  pointer(2, g, "pointerup");
  assert(g.walls[0] === 1 && g.walls[1] === 1 && g.walls[2] === 1, "three walls");
  assert(log.edits === 3, `${log.edits} edits`);
  pointer(1, g, "pointerdown");
  pointer(1, g, "pointerup");
  assert(g.walls[1] === 0, "wall removed");
});

test("grid: dragging the start moves it; walls never cover start or end", () => {
  const [, g, log] = gridSetup();
  const from = g.start;
  pointer(from, g, "pointerdown");
  pointer(from + 1, g, "pointermove");
  pointer(from + 1, g, "pointerup");
  assert(g.start === from + 1, "start moved");
  log.tool = "wall";
  pointer(g.end, g, "pointerdown");
  pointer(g.end, g, "pointerup");
  assert(g.walls[g.end] === 0, "end stays open");
});

test("grid: heavy cells and erase", () => {
  const [, g, log] = gridSetup();
  log.tool = "heavy";
  pointer(3, g, "pointerdown");
  pointer(3, g, "pointerup");
  assert(g.weights[3] === HEAVY, "heavy");
  log.tool = "erase";
  pointer(3, g, "pointerdown");
  pointer(3, g, "pointerup");
  assert(g.weights[3] === 1, "erased");
});

test("grid: keyboard cursor, tool and announcements", () => {
  const [, g, log] = gridSetup();
  canvas.focus();
  const key = (/** @type {string} */ k) => canvas.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  assert(/the start/.test(log.said), log.said);
  key("ArrowUp");
  assert(/Row \d+, column \d+: open/.test(log.said), log.said);
  key(" ");
  const cell = g.start - g.cols;
  assert(g.walls[cell] === 1, "space drew a wall");
  assert(/a wall/.test(log.said), log.said);
  key("ArrowRight");
  key("s");
  assert(g.start === cell + 1, "S moved the start");
  canvas.blur();
});

run();
