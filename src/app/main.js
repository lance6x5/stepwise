/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Wires the page together: picks the algorithm and input, records its steps
// in a Timeline, and plays them back through the bar or grid view.

import { collect, Timeline } from "../core/timeline.js";
import { seeded, freshSeed, randInt } from "../core/rng.js";
import { SORTS, sortInitial, applySort } from "../algorithms/sorting.js";
import { SEARCHES, searchInitial, applySearch } from "../algorithms/searching.js";
import { PATHS, makeGrid, pathInitial, applyPath, HEAVY } from "../algorithms/pathfinding.js";
import { recursiveDivision, randomWalls, snapToRoom } from "../algorithms/maze.js";
import { INPUT_KINDS, makeValues, parseList } from "../algorithms/inputs.js";
import { SORT_INFO, SEARCH_INFO, PATH_INFO } from "../algorithms/catalog.js";
import { BarView, markerPath } from "../ui/bars.js";
import { GridView } from "../ui/grid.js";
import { loadPrefs, savePrefs } from "../ui/prefs.js";

/** @typedef {import("../algorithms/sorting.js").SortState} SortState */
/** @typedef {import("../algorithms/searching.js").SearchState} SearchState */
/** @typedef {import("../algorithms/pathfinding.js").PathState} PathState */
/** @typedef {import("../algorithms/catalog.js").AlgorithmInfo} AlgorithmInfo */
/** @typedef {import("../ui/bars.js").BarKind} BarKind */

document.getElementById("boot-error")?.remove();

const ROWS = 21;
const COLS = 35;
const SPEEDS = [1, 2, 4, 8, 15, 30, 60, 120, 250, 500];
const VIEWS = ["sort", "search", "path", "race"];
const READY = "Ready. Press Play (Space) or Step forward (→) to begin.";

/** @param {string} id @returns {any} */
function $(id) {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} is missing`);
  return e;
}

const ui = {
  title: /** @type {HTMLElement} */ ($("stage-title")),
  summary: /** @type {HTMLElement} */ ($("stage-summary")),
  sortAlgo: /** @type {HTMLSelectElement} */ ($("sort-algo")),
  searchAlgo: /** @type {HTMLSelectElement} */ ($("search-algo")),
  pathAlgo: /** @type {HTMLSelectElement} */ ($("path-algo")),
  raceA: /** @type {HTMLSelectElement} */ ($("race-a")),
  raceB: /** @type {HTMLSelectElement} */ ($("race-b")),
  kind: /** @type {HTMLSelectElement} */ ($("input-kind")),
  size: /** @type {HTMLInputElement} */ ($("size")),
  sizeOut: /** @type {HTMLOutputElement} */ ($("size-out")),
  newInput: /** @type {HTMLButtonElement} */ ($("new-input")),
  customField: /** @type {HTMLElement} */ ($("custom-field")),
  custom: /** @type {HTMLInputElement} */ ($("custom")),
  customApply: /** @type {HTMLButtonElement} */ ($("custom-apply")),
  customMsg: /** @type {HTMLElement} */ ($("custom-msg")),
  target: /** @type {HTMLInputElement} */ ($("target")),
  barsWrap: /** @type {HTMLElement} */ ($("bars-wrap")),
  gridWrap: /** @type {HTMLElement} */ ($("grid-wrap")),
  raceWrap: /** @type {HTMLElement} */ ($("race-wrap")),
  stateText: /** @type {HTMLElement} */ ($("state-text")),
  legend: /** @type {HTMLElement} */ ($("legend")),
  stats: /** @type {HTMLElement} */ ($("stats")),
  play: /** @type {HTMLButtonElement} */ ($("btn-play")),
  scrub: /** @type {HTMLInputElement} */ ($("scrub")),
  posOut: /** @type {HTMLOutputElement} */ ($("pos-out")),
  speed: /** @type {HTMLInputElement} */ ($("speed")),
  speedOut: /** @type {HTMLOutputElement} */ ($("speed-out")),
  explain: /** @type {HTMLElement} */ ($("explain")),
  raceExplain: /** @type {HTMLElement} */ ($("race-explain")),
  codeCard: /** @type {HTMLElement} */ ($("code-card")),
  code: /** @type {HTMLOListElement} */ ($("code")),
  cx: /** @type {HTMLTableElement} */ ($("cx")),
  cxNote: /** @type {HTMLElement} */ ($("cx-note")),
  when: /** @type {HTMLElement} */ ($("when")),
  sr: /** @type {HTMLElement} */ ($("sr")),
  gridCursor: /** @type {HTMLElement} */ ($("grid-cursor")),
};

const prefs = loadPrefs();
const rng = seeded(freshSeed());
/** @type {number[]} */
let values = [];
let target = 0;
const grid = makeGrid(ROWS, COLS);
let view = "sort";
let pos = 0;
let playing = false;
/** @type {Timeline<any> | null} */
let tl = null;
/** @type {{ a: Timeline<SortState>, b: Timeline<SortState>, nameA: string, nameB: string } | null} */
let race = null;

const bars = new BarView(/** @type {SVGSVGElement} */ ($("bars")));
const raceBars = [new BarView(/** @type {SVGSVGElement} */ ($("race-a-bars"))), new BarView(/** @type {SVGSVGElement} */ ($("race-b-bars")))];
const gridView = new GridView(/** @type {HTMLCanvasElement} */ ($("grid")), {
  tool: () => /** @type {HTMLInputElement | null} */ (document.querySelector('input[name="tool"]:checked'))?.value ?? "wall",
  onEdit: () => rebuild(),
  announce: (text) => (ui.gridCursor.textContent = text),
});

// ---------------------------------------------------------------- setup

for (const k of INPUT_KINDS) ui.kind.add(new Option(k.label, k.id));
for (const [id, info] of Object.entries(SORT_INFO)) {
  ui.raceA.add(new Option(info.name, id));
  ui.raceB.add(new Option(info.name, id));
}

/** @param {HTMLSelectElement} sel @param {string} value */
function choose(sel, value) {
  if ([...sel.options].some((o) => o.value === value)) sel.value = value;
}
choose(ui.sortAlgo, prefs.sortAlgo);
choose(ui.searchAlgo, prefs.searchAlgo);
choose(ui.pathAlgo, prefs.pathAlgo);
choose(ui.raceA, prefs.raceA);
choose(ui.raceB, prefs.raceB);
choose(ui.kind, prefs.kind);
ui.size.value = String(Math.min(Number(ui.size.max), Math.max(Number(ui.size.min), prefs.size)));
ui.sizeOut.value = ui.size.value;
ui.speed.value = String(Math.min(SPEEDS.length, Math.max(1, prefs.speed)));
ui.custom.value = prefs.custom;
const toolRadio = /** @type {HTMLInputElement | null} */ (document.querySelector(`input[name="tool"][value="${prefs.tool}"]`));
if (toolRadio) toolRadio.checked = true;
showSpeed();

// A starting grid that shows off the difference between the algorithms: a
// wall between start and end with a gap at each end, and a heavy patch.
for (let r = 3; r < ROWS - 3; r++) grid.walls[r * COLS + Math.floor(COLS / 2)] = 1;
for (let r = 6; r < 15; r++) for (let c = 9; c < 13; c++) grid.weights[r * COLS + c] = HEAVY;

if (ui.kind.value === "custom") {
  const parsed = parseList(ui.custom.value);
  if ("values" in parsed) values = parsed.values;
  else {
    ui.kind.value = "random";
    values = makeValues("random", Number(ui.size.value), rng);
  }
} else {
  values = makeValues(ui.kind.value, Number(ui.size.value), rng);
}
pickTarget(true);

// ---------------------------------------------------------------- building

function sortedValues() {
  return values.slice().sort((a, b) => a - b);
}

/** @param {boolean} present */
function pickTarget(present) {
  if (present || values.length === 0) {
    target = values[randInt(rng, 0, Math.max(0, values.length - 1))] ?? 0;
  } else {
    const have = new Set(values);
    const max = Math.max(...values) + 5;
    const free = [];
    for (let v = 0; v <= max; v++) if (!have.has(v)) free.push(v);
    target = free[randInt(rng, 0, free.length - 1)];
  }
  ui.target.value = String(target);
}

/** @param {string} id */
function sortTimeline(id) {
  return new Timeline(sortInitial(values), collect(SORTS[id](values)).steps, applySort);
}

/** Record the steps for the current view and go back to step 0. */
function rebuild() {
  pause(false);
  tl = null;
  race = null;
  if (view === "sort") {
    tl = sortTimeline(ui.sortAlgo.value);
  } else if (view === "search") {
    const a = sortedValues();
    tl = new Timeline(searchInitial(a, target), collect(SEARCHES[ui.searchAlgo.value](a, target)).steps, applySearch);
  } else if (view === "path") {
    gridView.setGrid(grid);
    tl = new Timeline(pathInitial(grid), collect(PATHS[ui.pathAlgo.value](grid)).steps, applyPath);
  } else {
    race = { a: sortTimeline(ui.raceA.value), b: sortTimeline(ui.raceB.value), nameA: SORT_INFO[ui.raceA.value].name, nameB: SORT_INFO[ui.raceB.value].name };
  }
  pos = 0;
  updateInfo();
  render(false);
}

function length() {
  if (tl) return tl.length;
  if (race) return Math.max(race.a.length, race.b.length);
  return 0;
}

/** @returns {AlgorithmInfo} */
function currentInfo() {
  if (view === "search") return SEARCH_INFO[ui.searchAlgo.value];
  if (view === "path") return PATH_INFO[ui.pathAlgo.value];
  return SORT_INFO[view === "race" ? ui.raceA.value : ui.sortAlgo.value];
}

// ---------------------------------------------------------------- side panel

/** @type {HTMLLIElement[]} */
let codeLines = [];
let currentLine = -1;

function updateInfo() {
  const info = currentInfo();
  if (view === "race" && race) {
    ui.title.textContent = `Race: ${race.nameA} vs ${race.nameB}`;
    ui.summary.textContent = "Both sort the same input, one step each per tick. Every comparison, swap or write is one step. Which finishes first?";
    $("race-a-title").textContent = race.nameA;
    $("race-b-title").textContent = race.nameB;
    $("race-a-name").textContent = race.nameA;
    $("race-b-name").textContent = race.nameB;
  } else {
    ui.title.textContent = info.name;
    ui.summary.textContent = info.summary;
  }

  ui.code.replaceChildren();
  codeLines = info.code.map((line) => {
    const li = document.createElement("li");
    const indent = line.length - line.trimStart().length;
    li.textContent = line.trimStart();
    li.className = `indent-${Math.min(6, Math.floor(indent / 2))}`;
    ui.code.append(li);
    return li;
  });
  currentLine = -1;

  // Complexity table: one column, or two in a race.
  const infos = view === "race" ? [SORT_INFO[ui.raceA.value], SORT_INFO[ui.raceB.value]] : [info];
  ui.cx.replaceChildren();
  if (infos.length > 1) {
    const head = ui.cx.createTHead().insertRow();
    head.append(cell("th", "", "col"), ...infos.map((i) => cell("th", i.name, "col")));
  }
  const body = ui.cx.createTBody();
  /** @type {[string, (i: AlgorithmInfo) => string][]} */
  const rows = [
    ["Best time", (i) => i.cost.best],
    ["Average time", (i) => i.cost.average],
    ["Worst time", (i) => i.cost.worst],
    ["Extra space", (i) => i.cost.space],
  ];
  if (view === "sort" || view === "race") rows.push(["Stable", (i) => i.stable ?? ""]);
  for (const [label, get] of rows) {
    const tr = body.insertRow();
    tr.append(cell("th", label, "row"), ...infos.map((i) => cell("td", get(i))));
  }
  ui.cxNote.textContent =
    view === "path" ? "V is the number of cells and E the number of connections between them; d is the length of the path." :
    view === "search" ? "n is the number of values." : "n is the number of values to sort.";
  ui.when.replaceChildren(...infos.map((i) => {
    const p = document.createElement("p");
    if (infos.length > 1) {
      const b = document.createElement("strong");
      b.textContent = `${i.name}: `;
      p.append(b);
    }
    p.append(i.when);
    return p;
  }));
  buildLegend();
}

/** @param {"th" | "td"} tag @param {string} text @param {string} [scope] */
function cell(tag, text, scope) {
  const c = document.createElement(tag);
  c.textContent = text;
  if (scope) c.setAttribute("scope", scope);
  return c;
}

const MARK_LABELS = /** @type {Record<string, string>} */ ({
  insertion: "Value being inserted",
  selection: "Smallest so far",
  quick: "Pivot",
  heap: "Value sifting down",
});

function buildLegend() {
  const NS = "http://www.w3.org/2000/svg";
  /** @type {[string, string][]} */
  let items;
  if (view === "path") {
    items = [["g-start", "Start"], ["g-end", "End"], ["g-wall", "Wall"], ["g-heavy", `Heavy cell (cost ${HEAVY})`], ["g-frontier", "Waiting (frontier)"], ["g-visited", "Visited"], ["g-current", "Just visited"], ["g-path", "Path"]];
  } else if (view === "search") {
    items = [["compare", "Looking at"], ["done", "Found"], ["faded", "Ruled out"], ["target", "Target value"]];
    if (ui.searchAlgo.value === "binary") items.push(["bracket", "Still possible (lo to hi)"]);
  } else {
    items = [["compare", "Compared"], ["swap", "Swapped or written"]];
    const ids = view === "race" ? [ui.raceA.value, ui.raceB.value] : [ui.sortAlgo.value];
    const marks = [...new Set(ids.map((id) => MARK_LABELS[id]).filter(Boolean))];
    if (marks.length) items.push(["mark", marks.join(" / ")]);
    items.push(["done", "In its final place"], ["faded", "Outside the part being worked on"]);
  }
  ui.legend.replaceChildren(...items.map(([kind, label]) => {
    const li = document.createElement("li");
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", `swatch sw-${kind}`);
    const add = (/** @type {string} */ tag, /** @type {Record<string, string | number>} */ attrs) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
      svg.append(e);
    };
    if (["compare", "swap", "mark", "done"].includes(kind)) {
      add("rect", { x: 2, y: 2, width: 20, height: 9, rx: 2, class: `bar k-${kind}` });
      add("path", { d: markerPath(/** @type {BarKind} */ (kind), 12, 18, 5), class: `marker k-${kind}` });
    } else if (kind === "faded") {
      add("rect", { x: 2, y: 2, width: 20, height: 14, rx: 2, class: "bar faded" });
    } else if (kind === "target") {
      add("line", { x1: 1, x2: 23, y1: 12, y2: 12, class: "target-line" });
    } else if (kind === "bracket") {
      add("path", { d: "M3,8V14H21V8", class: "bracket" });
    } else {
      add("rect", { x: 1, y: 1, width: 22, height: 22, rx: 3, class: "cell-bg" });
      if (kind === "g-start") add("path", { d: "M7,5L19,12L7,19Z", class: "fill-start" });
      if (kind === "g-end") {
        add("circle", { cx: 12, cy: 12, r: 8, class: "ring-end" });
        add("circle", { cx: 12, cy: 12, r: 3.2, class: "fill-end" });
      }
      if (kind === "g-wall") add("rect", { x: 1, y: 1, width: 22, height: 22, rx: 3, class: "fill-wall" });
      if (kind === "g-heavy") {
        add("rect", { x: 1, y: 1, width: 22, height: 22, rx: 3, class: "fill-heavy" });
        const t = document.createElementNS(NS, "text");
        t.setAttribute("x", "5");
        t.setAttribute("y", "13");
        t.setAttribute("class", "heavy-label");
        t.textContent = String(HEAVY);
        svg.append(t);
      }
      if (kind === "g-frontier") add("circle", { cx: 12, cy: 12, r: 6.5, class: "ring-frontier" });
      if (kind === "g-visited") {
        add("rect", { x: 1, y: 1, width: 22, height: 22, rx: 3, class: "fill-visited" });
        add("circle", { cx: 12, cy: 12, r: 3, class: "fill-visited-dot" });
      }
      if (kind === "g-current") add("rect", { x: 3, y: 3, width: 18, height: 18, class: "ring-current" });
      if (kind === "g-path") add("path", { d: "M2,16L12,16L12,8L22,8", class: "line-path" });
    }
    li.append(svg, document.createTextNode(label));
    return li;
  }));
}

// ---------------------------------------------------------------- rendering

/** @type {Map<HTMLElement, Map<string, HTMLElement>>} */
const statCache = new Map();
/**
 * @param {HTMLElement} dl
 * @param {[string, string, string | number][]} entries key, label, value
 */
function setStats(dl, entries) {
  let cache = statCache.get(dl);
  const keys = entries.map((e) => e[0]).join();
  if (!cache || dl.dataset.keys !== keys) {
    cache = new Map();
    statCache.set(dl, cache);
    dl.dataset.keys = keys;
    dl.replaceChildren();
    for (const [key, label] of entries) {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.dataset.stat = key;
      div.append(dt, dd);
      dl.append(div);
      cache.set(key, dd);
    }
  }
  for (const [key, , value] of entries) {
    const dd = /** @type {HTMLElement} */ (cache.get(key));
    const text = String(value);
    if (dd.textContent !== text) dd.textContent = text;
  }
}

/** @param {number} line */
function highlightLine(line) {
  if (line === currentLine) return;
  codeLines[currentLine]?.classList.remove("current");
  codeLines[currentLine]?.removeAttribute("aria-current");
  currentLine = line;
  codeLines[line]?.classList.add("current");
  codeLines[line]?.setAttribute("aria-current", "step");
}

/** @param {SortState} s @param {string} algo @returns {import("../ui/bars.js").BarModel} */
function sortModel(s, algo) {
  /** @type {BarKind[]} */
  const kinds = s.a.map((_, i) => (s.sorted[i] ? "done" : ""));
  if (s.mark >= 0 && !s.done) kinds[s.mark] = "mark";
  /** @type {BarKind} */
  const hl = s.kind === "compare" ? "compare" : "swap";
  if (!s.auxHi) {
    if (s.hi1 >= 0) kinds[s.hi1] = hl;
    if (s.hi2 >= 0 && !(s.kind === "write" && s.aux)) kinds[s.hi2] = hl;
  }
  let aux;
  if (algo === "merge") {
    aux = null;
    if (s.aux) {
      /** @type {BarKind[]} */
      const ak = s.aux.map(() => "");
      if (s.auxHi) {
        ak[s.hi1 - s.auxLo] = "compare";
        ak[s.hi2 - s.auxLo] = "compare";
      } else if (s.kind === "write" && s.hi2 >= 0) {
        ak[s.hi2 - s.auxLo] = "swap";
      }
      aux = { lo: s.auxLo, values: s.aux, taken: s.auxTaken, kinds: ak };
    }
  }
  return {
    values: s.a,
    max: Math.max(1, ...s.a),
    kinds,
    faded: s.a.map((_, i) => !s.done && !s.sorted[i] && (i < s.lo || i > s.hi)),
    range: s.done || s.a.length < 2 ? null : { lo: s.lo, hi: s.hi },
    aux,
  };
}

/** @param {SearchState} s @param {boolean} binary @returns {import("../ui/bars.js").BarModel} */
function searchModel(s, binary) {
  /** @type {BarKind[]} */
  const kinds = s.a.map(() => "");
  if (s.probe >= 0) kinds[s.probe] = "compare";
  if (s.found >= 0) kinds[s.found] = "done";
  return {
    values: s.a,
    max: Math.max(1, s.target, ...s.a),
    kinds,
    faded: s.a.map((_, i) => !!s.out[i] && i !== s.found),
    range: binary && !s.done && s.hi >= s.lo ? { lo: s.lo, hi: s.hi, loLabel: "lo", hiLabel: "hi" } : null,
    target: s.target,
  };
}

/** @param {SortState} s */
function describeSort(s) {
  const done = s.sorted.reduce((a, b) => a + b, 0);
  const writes = s.writes ? `, writes ${s.writes}` : "";
  return `Values: ${s.a.join(", ")}. ${done} of ${s.a.length} in their final place. Comparisons ${s.comparisons}, swaps ${s.swaps}${writes}.`;
}

/** The plain-language summary for screen readers and the spoken update. */
let stateSummary = "";
let explanation = "";

/** @param {boolean} announce */
function render(announce) {
  const len = length();
  ui.scrub.max = String(len);
  ui.scrub.value = String(pos);
  ui.scrub.setAttribute("aria-valuetext", `Step ${pos} of ${len}`);
  ui.posOut.value = `${pos} of ${len}`;
  ui.play.setAttribute("aria-label", playing ? "Pause" : "Play");
  ui.play.classList.toggle("is-playing", playing);
  document.body.dataset.done = String(pos >= len);

  if (view === "sort" && tl) {
    const s = /** @type {SortState} */ (tl.at(pos));
    const step = tl.stepBefore(pos);
    bars.render(sortModel(s, ui.sortAlgo.value));
    /** @type {[string, string, string | number][]} */
    const entries = [["comparisons", "Comparisons", s.comparisons], ["swaps", "Swaps", s.swaps]];
    if (ui.sortAlgo.value === "merge") entries[1] = ["writes", "Writes", s.writes];
    entries.push(["sorted", "In place", `${s.sorted.reduce((a, b) => a + b, 0)} of ${s.a.length}`]);
    setStats(ui.stats, entries);
    explanation = step ? step.text : READY;
    highlightLine(step ? step.line : -1);
    stateSummary = describeSort(s);
  } else if (view === "search" && tl) {
    const s = /** @type {SearchState} */ (tl.at(pos));
    const step = tl.stepBefore(pos);
    bars.render(searchModel(s, ui.searchAlgo.value === "binary"));
    const left = s.done ? 0 : s.out.reduce((n, o, i) => n + (o || i < s.lo || i > s.hi ? 0 : 1), 0);
    setStats(ui.stats, [
      ["comparisons", "Comparisons", s.comparisons],
      ["left", "Still possible", left],
      ["result", "Result", s.found >= 0 ? `found at ${s.found}` : s.done ? "not found" : "searching"],
    ]);
    explanation = step ? step.text : READY;
    highlightLine(step ? step.line : -1);
    stateSummary = `Looking for ${s.target} in ${s.a.length} sorted values: ${s.a.join(", ")}. ${s.comparisons} comparisons so far.${s.found >= 0 ? ` Found at index ${s.found}.` : s.done ? " Not found." : ` ${left} values still possible.`}`;
  } else if (view === "path" && tl) {
    const s = /** @type {PathState} */ (tl.at(pos));
    const step = tl.stepBefore(pos);
    gridView.render(s);
    setStats(ui.stats, [
      ["visited", "Visited", s.visited],
      ["frontier", "Waiting", s.frontier],
      ["moves", "Path length", s.found ? `${s.path.length - 1} moves` : s.done ? "no path" : "–"],
      ["cost", "Path cost", s.found ? s.cost : "–"],
    ]);
    explanation = step ? step.text : READY;
    highlightLine(step ? step.line : -1);
    stateSummary = `Visited ${s.visited} cells; ${s.frontier} waiting.${s.found ? ` Path found: ${s.path.length - 1} moves, cost ${s.cost}.` : s.done ? " There is no path." : ""}`;
  } else if (race) {
    const sides = [race.a, race.b];
    const ids = [ui.raceA.value, ui.raceB.value];
    const names = [race.nameA, race.nameB];
    const summaries = [];
    for (let k = 0; k < 2; k++) {
      const t = sides[k];
      const at = Math.min(pos, t.length);
      const s = t.at(at);
      raceBars[k].render(sortModel(s, ids[k]));
      setStats($(k ? "race-b-stats" : "race-a-stats"), [
        ["steps", "Steps", at],
        ["comparisons", "Comparisons", s.comparisons],
        ["moves", ids[k] === "merge" ? "Writes" : "Swaps", ids[k] === "merge" ? s.writes : s.swaps],
      ]);
      const finished = pos >= t.length;
      const other = sides[1 - k];
      $(k ? "race-b-badge" : "race-a-badge").textContent = finished
        ? `${t.length < other.length ? "Finished first" : t.length === other.length ? "Tied" : "Finished"} in ${t.length} steps`
        : "";
      $(k ? "race-b-text" : "race-a-text").textContent = t.stepBefore(at)?.text ?? READY;
      summaries.push(`${names[k]}: ${finished ? `finished in ${t.length} steps` : `step ${at} of ${t.length}`}, ${s.comparisons} comparisons.`);
    }
    const [la, lb] = [race.a.length, race.b.length];
    explanation = pos >= len
      ? la === lb ? `A tie: both took ${la} steps.` : `${la < lb ? race.nameA : race.nameB} won, with ${Math.min(la, lb)} steps against ${Math.max(la, lb)}.`
      : "";
    stateSummary = summaries.join(" ");
  }
  ui.explain.textContent = explanation;
  ui.stateText.textContent = stateSummary;
  if (announce) speak();
}

function speak() {
  const len = length();
  const what = view === "race" ? `${explanation} ${stateSummary}` : `${explanation} ${stateSummary}`;
  ui.sr.textContent = `Step ${pos} of ${len}. ${what}`.trim();
}

// ---------------------------------------------------------------- playback

let raf = 0;
let last = 0;
let acc = 0;

function rate() {
  return SPEEDS[Number(ui.speed.value) - 1] ?? 15;
}

function showSpeed() {
  const r = rate();
  ui.speedOut.value = `${r} step${r === 1 ? "" : "s"}/s`;
  ui.speed.setAttribute("aria-valuetext", `${r} steps per second`);
}

function play() {
  const len = length();
  if (len === 0) return;
  if (pos >= len) pos = 0;
  playing = true;
  last = performance.now();
  acc = 1; // Take the first step straight away.
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(tick);
  render(false);
}

/** @param {boolean} [announce] */
function pause(announce = true) {
  const was = playing;
  playing = false;
  cancelAnimationFrame(raf);
  if (was) render(announce);
}

/** @param {number} now */
function tick(now) {
  if (!playing) return;
  const dt = Math.min(250, now - last);
  last = now;
  acc += (dt * rate()) / 1000;
  const n = Math.floor(acc);
  const len = length();
  if (n > 0) {
    acc -= n;
    pos = Math.min(len, pos + n);
    render(false);
  }
  if (pos >= len) {
    pause(true);
    return;
  }
  raf = requestAnimationFrame(tick);
}

function toggle() {
  if (playing) pause(true);
  else play();
}

/** @param {number} to */
function seek(to) {
  pause(false);
  pos = Math.max(0, Math.min(length(), to));
  render(true);
}

// ---------------------------------------------------------------- views

/** @param {string} v */
function setView(v) {
  if (!VIEWS.includes(v)) v = "sort";
  view = v;
  document.body.dataset.view = v;
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("[data-views]"))) {
    el.hidden = !(el.dataset.views ?? "").split(" ").includes(v);
  }
  if (ui.kind.value !== "custom") ui.customField.hidden = true;
  ui.size.disabled = ui.kind.value === "custom";
  for (const a of document.querySelectorAll(".tabs a")) {
    if (/** @type {HTMLElement} */ (a).dataset.view === v) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  ui.barsWrap.hidden = !(v === "sort" || v === "search");
  ui.gridWrap.hidden = v !== "path";
  ui.raceWrap.hidden = v !== "race";
  ui.codeCard.hidden = v === "race";
  ui.stats.hidden = v === "race"; // Each racer has its own counters.
  ui.raceExplain.hidden = v !== "race";
  prefs.view = v;
  savePrefs(prefs);
  rebuild();
}

function viewFromHash() {
  const h = location.hash.replace(/^#/, "");
  return VIEWS.includes(h) ? h : null;
}

window.addEventListener("hashchange", () => {
  const v = viewFromHash();
  if (v && v !== view) setView(v);
});

// ---------------------------------------------------------------- inputs

function newValues() {
  const kind = ui.kind.value;
  if (kind === "custom") {
    // Shuffle the custom list.
    for (let i = values.length - 1; i > 0; i--) {
      const j = randInt(rng, 0, i);
      [values[i], values[j]] = [values[j], values[i]];
    }
  } else {
    values = makeValues(kind, Number(ui.size.value), rng);
  }
  pickTarget(true);
  rebuild();
}

function applyCustom() {
  const parsed = parseList(ui.custom.value);
  if ("error" in parsed) {
    ui.customMsg.textContent = parsed.error;
    ui.custom.setAttribute("aria-invalid", "true");
    return;
  }
  ui.custom.removeAttribute("aria-invalid");
  values = parsed.values;
  ui.customMsg.textContent = `Using your ${values.length} numbers.`;
  prefs.custom = ui.custom.value;
  savePrefs(prefs);
  pickTarget(true);
  rebuild();
}

/** @param {HTMLSelectElement} sel @param {"sortAlgo" | "searchAlgo" | "pathAlgo" | "raceA" | "raceB"} key */
function onAlgo(sel, key) {
  sel.addEventListener("change", () => {
    prefs[key] = sel.value;
    savePrefs(prefs);
    rebuild();
  });
}
onAlgo(ui.sortAlgo, "sortAlgo");
onAlgo(ui.searchAlgo, "searchAlgo");
onAlgo(ui.pathAlgo, "pathAlgo");
onAlgo(ui.raceA, "raceA");
onAlgo(ui.raceB, "raceB");

ui.kind.addEventListener("change", () => {
  prefs.kind = ui.kind.value;
  savePrefs(prefs);
  const custom = ui.kind.value === "custom";
  ui.customField.hidden = !custom || view === "path";
  ui.size.disabled = custom;
  if (custom) {
    ui.customMsg.textContent = "";
    if (!ui.custom.value.trim()) ui.custom.value = values.join(", ");
    applyCustom();
  } else {
    newValues();
  }
});
ui.size.addEventListener("input", () => {
  ui.sizeOut.value = ui.size.value;
  prefs.size = Number(ui.size.value);
  savePrefs(prefs);
  newValues();
});
ui.newInput.addEventListener("click", newValues);
ui.customApply.addEventListener("click", applyCustom);
ui.custom.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    applyCustom();
  }
});
$("setup").addEventListener("submit", (/** @type {Event} */ e) => e.preventDefault());
ui.target.addEventListener("change", () => {
  const v = Math.round(Number(ui.target.value));
  target = Number.isFinite(v) ? Math.max(0, Math.min(999, v)) : 0;
  ui.target.value = String(target);
  rebuild();
});
$("target-present").addEventListener("click", () => {
  pickTarget(true);
  rebuild();
});
$("target-missing").addEventListener("click", () => {
  pickTarget(false);
  rebuild();
});
for (const r of document.querySelectorAll('input[name="tool"]')) {
  r.addEventListener("change", () => {
    prefs.tool = /** @type {HTMLInputElement} */ (r).value;
    savePrefs(prefs);
  });
}

/** Keep the start and end open and on the grid's "rooms" after a maze. */
function fixEnds() {
  grid.walls[grid.start] = 0;
  grid.walls[grid.end] = 0;
}
$("grid-maze").addEventListener("click", () => {
  grid.walls = recursiveDivision(ROWS, COLS, rng);
  grid.weights.fill(1);
  grid.start = snapToRoom(ROWS, COLS, grid.start);
  grid.end = snapToRoom(ROWS, COLS, grid.end);
  if (grid.start === grid.end) grid.end = snapToRoom(ROWS, COLS, ROWS * COLS - 1);
  fixEnds();
  rebuild();
});
$("grid-random").addEventListener("click", () => {
  grid.walls = randomWalls(ROWS, COLS, rng, [grid.start, grid.end]);
  for (let k = 0; k < grid.walls.length; k++) if (grid.walls[k]) grid.weights[k] = 1;
  rebuild();
});
$("grid-heavy").addEventListener("click", () => {
  for (let k = 0; k < grid.weights.length; k++) {
    if (!grid.walls[k] && k !== grid.start && k !== grid.end) grid.weights[k] = rng() < 0.22 ? HEAVY : 1;
  }
  rebuild();
});
$("grid-clear").addEventListener("click", () => {
  grid.walls.fill(0);
  grid.weights.fill(1);
  rebuild();
});

// ---------------------------------------------------------------- player controls

$("btn-play").addEventListener("click", toggle);
$("btn-start").addEventListener("click", () => seek(0));
$("btn-end").addEventListener("click", () => seek(length()));
$("btn-back").addEventListener("click", () => seek(pos - 1));
$("btn-fwd").addEventListener("click", () => seek(pos + 1));
let scrubTimer = 0;
ui.scrub.addEventListener("input", () => {
  pause(false);
  pos = Number(ui.scrub.value);
  render(false);
  clearTimeout(scrubTimer);
  scrubTimer = window.setTimeout(speak, 400);
});
ui.speed.addEventListener("input", () => {
  prefs.speed = Number(ui.speed.value);
  savePrefs(prefs);
  showSpeed();
});

/** @param {number} delta */
function nudgeSpeed(delta) {
  ui.speed.value = String(Math.max(1, Math.min(SPEEDS.length, Number(ui.speed.value) + delta)));
  ui.speed.dispatchEvent(new Event("input"));
  ui.sr.textContent = `Speed ${rate()} steps per second.`;
}

document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = /** @type {HTMLElement} */ (e.target);
  const tag = t.tagName;
  const type = tag === "INPUT" ? /** @type {HTMLInputElement} */ (t).type : "";
  const typing = (tag === "INPUT" && !["range", "radio", "checkbox", "button"].includes(type)) || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable;
  if (typing || t.id === "grid") return;
  const widget = tag === "INPUT" && (type === "range" || type === "radio");
  switch (e.key) {
    case " ":
    case "k":
    case "K":
      // Space on a focused button or link presses that button instead.
      if (e.key === " " && (tag === "BUTTON" || tag === "A" || tag === "SUMMARY" || type === "radio" || type === "checkbox")) return;
      e.preventDefault();
      toggle();
      break;
    case "ArrowLeft":
      if (widget) return;
      e.preventDefault();
      seek(pos - 1);
      break;
    case "ArrowRight":
      if (widget) return;
      e.preventDefault();
      seek(pos + 1);
      break;
    case "Home":
      if (widget) return;
      e.preventDefault();
      seek(0);
      break;
    case "End":
      if (widget) return;
      e.preventDefault();
      seek(length());
      break;
    case "[":
      nudgeSpeed(-1);
      break;
    case "]":
      nudgeSpeed(1);
      break;
  }
});

// Redraw at the new size when the layout changes.
let resizeQueued = false;
new ResizeObserver(() => {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    render(false);
  });
}).observe($("stage"));

// ---------------------------------------------------------------- start

const initial = viewFromHash() ?? (VIEWS.includes(prefs.view) ? prefs.view : "sort");
if (viewFromHash() !== initial) history.replaceState(null, "", `#${initial}`);
setView(initial);

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {
    // Offline support is a bonus; the app works without it.
  });
}
