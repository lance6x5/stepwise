/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// Drives the real app, served under /stepwise/ the way GitHub Pages serves
// it. scripts/test-browser.mjs evaluates this file in the page; it resolves
// to a list of results.
(async () => {
  /** @type {{ name: string, ok: boolean, detail?: string }[]} */
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, ...(detail !== undefined ? { detail: String(detail) } : {}) });
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (fn()) return true;
      await sleep(50);
    }
    return false;
  };
  const set = (sel, value, ev = "change") => {
    const el = $(sel);
    el.value = String(value);
    el.dispatchEvent(new Event(ev, { bubbles: true }));
  };
  const key = (k) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  const scrub = () => $("#scrub");
  const pos = () => Number(scrub().value);
  const barValues = (root = "#bars") => [...document.querySelectorAll(`${root} rect.bar:not(.aux)`)].map((r) => Number(r.dataset.v));
  const stat = (k, root = document) => root.querySelector(`[data-stat="${k}"]`)?.textContent ?? "";
  const playLabel = () => $("#btn-play").getAttribute("aria-label");
  const goTo = async (view) => {
    location.hash = `#${view}`;
    return until(() => document.body.dataset.view === view);
  };

  check("served from the /stepwise/ sub-path", location.pathname === "/stepwise/", location.pathname);
  check("the app started", !document.getElementById("boot-error") && barValues().length > 0);

  // ---- Sorting: play merge sort to the end at top speed.
  await goTo("sort");
  set("#sort-algo", "merge");
  set("#input-kind", "reversed");
  set("#size", 16, "input");
  set("#speed", 10, "input");
  check("the size slider sets the number of bars", barValues().length === 16, barValues().length);
  check("reversed input starts in descending order", barValues().every((v, i, a) => i === 0 || a[i - 1] > v), barValues().join(","));
  $("#btn-play").click();
  check("Play turns into Pause", playLabel() === "Pause");
  const finished = await until(() => document.body.dataset.done === "true" && playLabel() === "Play");
  const max = Number(scrub().max);
  check("merge sort plays to completion", finished && pos() === max && max > 0, `${pos()} of ${max}`);
  const sorted = barValues();
  check("the bars end up sorted", sorted.every((v, i) => i === 0 || sorted[i - 1] <= v), sorted.join(","));
  check("every bar is marked as in its final place", document.querySelectorAll("#bars rect.bar.k-done:not(.aux)").length === 16);
  check("the explanation reports the result", /^Sorted/.test($("#explain").textContent), $("#explain").textContent);
  check("the counters show work was done", Number(stat("comparisons")) > 0 && Number(stat("writes")) > 0, `${stat("comparisons")} / ${stat("writes")}`);

  // ---- Step back, and the keyboard.
  $("#btn-back").click();
  check("Step back goes back one step", pos() === max - 1, pos());
  check("the step's pseudocode line is highlighted", !!$("#code li.current[aria-current='step']"));
  check("a screen-reader update describes the step", /^Step \d+ of \d+\./.test($("#sr").textContent), $("#sr").textContent.slice(0, 90));
  check("the hidden state text lists the values", /^Values: /.test($("#state-text").textContent));
  key("ArrowRight");
  check("→ steps forward", pos() === max, pos());
  key("ArrowLeft");
  key("ArrowLeft");
  check("← steps back", pos() === max - 2, pos());
  key("Home");
  check("Home goes to the start", pos() === 0);
  key(" ");
  check("Space starts playback", playLabel() === "Pause");
  key(" ");
  check("Space pauses", playLabel() === "Play");
  key("End");
  check("End jumps to the end", pos() === max);

  // ---- Each sort finishes sorted.
  set("#input-kind", "random");
  for (const algo of ["bubble", "insertion", "selection", "quick", "heap"]) {
    set("#sort-algo", algo);
    $("#btn-end").click();
    const v = barValues();
    check(`${algo} sort ends sorted`, v.length === 16 && v.every((x, i) => i === 0 || v[i - 1] <= x), v.join(","));
  }

  // ---- A custom list.
  set("#input-kind", "custom");
  $("#custom").value = "9, 4, 7, 1";
  $("#custom-apply").click();
  check("a custom list is used as typed", barValues().join() === "9,4,7,1", barValues().join());
  $("#btn-end").click();
  check("and gets sorted", barValues().join() === "1,4,7,9", barValues().join());
  $("#custom").value = "3, x";
  $("#custom-apply").click();
  check("a bad custom list shows an error", $("#custom").getAttribute("aria-invalid") === "true" && $("#custom-msg").textContent.length > 0);
  set("#input-kind", "random");

  // ---- Searching.
  await goTo("search");
  set("#search-algo", "binary");
  $("#target-present").click();
  $("#btn-end").click();
  check("binary search finds a value in the list", /^found at \d+$/.test(stat("result")), stat("result"));
  $("#target-missing").click();
  $("#btn-end").click();
  check("binary search reports a missing value", stat("result") === "not found", stat("result"));
  check("binary search needs few comparisons", Number(stat("comparisons")) <= 7, stat("comparisons"));

  // ---- Path finding: A* on a maze, checked against Dijkstra.
  await goTo("path");
  check("the grid is drawn", $("#grid").width > 0 && !$("#grid-wrap").hidden);
  $("#grid-maze").click();
  set("#path-algo", "astar");
  set("#speed", 10, "input");
  $("#btn-play").click();
  const aDone = await until(() => document.body.dataset.done === "true" && playLabel() === "Play");
  const aCost = stat("cost");
  const aVisited = Number(stat("visited"));
  check("A* runs to the end and finds a path", aDone && /^\d+ moves$/.test(stat("moves")), stat("moves"));
  set("#path-algo", "dijkstra");
  $("#btn-end").click();
  check("A* finds a path as cheap as Dijkstra's", aCost !== "–" && stat("cost") === aCost, `${aCost} vs ${stat("cost")}`);
  check("A* visits no more cells than Dijkstra", aVisited <= Number(stat("visited")), `${aVisited} vs ${stat("visited")}`);
  $("#btn-back").click();
  check("stepping back on the grid works", pos() === Number(scrub().max) - 1);
  $("#grid-clear").click();
  set("#path-algo", "bfs");
  $("#btn-end").click();
  check("BFS on an empty grid finds a path", /^\d+ moves$/.test(stat("moves")), stat("moves"));

  // ---- Race.
  await goTo("race");
  set("#race-a", "insertion");
  set("#race-b", "merge");
  $("#btn-end").click();
  check("the race hides the single-view counters", $("#stats").hidden);
  check("both racers finish", $("#race-a-badge").textContent.length > 0 && $("#race-b-badge").textContent.length > 0);
  check("the race names a winner or a tie", /won|tie/i.test($("#explain").textContent), $("#explain").textContent);
  const ra = barValues("#race-a-bars");
  const rb = barValues("#race-b-bars");
  check("both sides end with the same sorted values", ra.join() === rb.join() && ra.every((x, i) => i === 0 || ra[i - 1] <= x));

  // ---- Offline and preferences.
  const reg = await Promise.race([navigator.serviceWorker.ready, sleep(15000).then(() => null)]);
  check("the service worker is active for /stepwise/", reg && new URL(reg.scope).pathname === "/stepwise/", reg?.scope);
  const prefs = JSON.parse(localStorage.getItem("stepwise.prefs.v1") ?? "{}");
  check("preferences are kept in localStorage", prefs.view === "race" && prefs.raceB === "merge", JSON.stringify(prefs));
  await goTo("sort");
  return results;
})();
