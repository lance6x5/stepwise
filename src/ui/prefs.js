/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Preferences kept in this browser's localStorage. Nothing leaves the device.

const KEY = "stepwise.prefs.v1";

/**
 * @typedef {object} Prefs
 * @property {string} view
 * @property {string} sortAlgo
 * @property {string} searchAlgo
 * @property {string} pathAlgo
 * @property {string} raceA
 * @property {string} raceB
 * @property {string} kind
 * @property {number} size
 * @property {number} speed
 * @property {string} tool
 * @property {string} custom
 */

/** @type {Prefs} */
export const DEFAULTS = {
  view: "sort",
  sortAlgo: "bubble",
  searchAlgo: "binary",
  pathAlgo: "astar",
  raceA: "insertion",
  raceB: "merge",
  kind: "random",
  size: 24,
  speed: 5,
  tool: "wall",
  custom: "",
};

/** @returns {Prefs} */
export function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    /** @type {any} */
    const out = { ...DEFAULTS };
    for (const k of /** @type {(keyof Prefs)[]} */ (Object.keys(DEFAULTS))) {
      if (raw && typeof raw[k] === typeof DEFAULTS[k]) out[k] = raw[k];
    }
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

/** @param {Prefs} prefs */
export function savePrefs(prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Private mode or storage full: preferences just won't persist.
  }
}
