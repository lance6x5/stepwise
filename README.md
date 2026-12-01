<!-- Stepwise · © 2026 Silverlight DevTech. All rights reserved. -->
# Stepwise

Learn algorithms by stepping through them visually. Part of the "Learn"
category of the Silverlight DevTech app collection.

Use it online: https://lance6x5.github.io/stepwise/

## What's inside

- **Sorting**: bubble, insertion, selection, merge, quick (Lomuto partition,
  last value as pivot) and heap sort, drawn as bars with comparison, swap and
  write counters.
- **Searching**: linear and binary search on a sorted list.
- **Path finding** on an editable grid: BFS, DFS, Dijkstra and A* (Manhattan
  distance). Draw walls and heavy cells (cost 5), move the start and end, or
  generate random walls or a recursive-division maze.
- **Race**: two sorting algorithms side by side on the same input.

Every algorithm is a generator that yields small steps (compare, swap, visit,
...). The app records them in a timeline, so you can play, pause, step back
and forward, scrub and change speed. Alongside the animation you get the
pseudocode with the current line highlighted, a plain-language explanation of
the step, and a card with time and space complexity and when to use it.

Highlights use colour-blind-safe colours plus shapes (▲ compared, ◆ swapped or
written, ■ marked, ● in place; on the grid: ring waiting, dot visited, line
path). Light and dark themes follow your system.

Keyboard: <kbd>Space</kbd> play or pause, <kbd>←</kbd> <kbd>→</kbd> step,
<kbd>Home</kbd> <kbd>End</kbd> jump, <kbd>[</kbd> <kbd>]</kbd> speed. On the
grid, arrow keys move a cursor, <kbd>Space</kbd> uses the tool, <kbd>S</kbd>
and <kbd>E</kbd> place the start and end.

Everything runs in the browser. The app makes no network requests beyond its
own files, keeps preferences in this browser's localStorage, works offline
after the first visit and can be installed.

## Run it locally

You need a local web server, because browsers don't run module scripts from
`file://`.

- **Windows**: double-click `start.cmd`. It uses Node.js if installed,
  otherwise the PowerShell server built into Windows.
- **Mac or Linux**: double-click `start.command` (or run `./start.command`).
  Needs Node.js 22 or later.
- **Any system with Node**: `node scripts/serve.mjs`, then open
  http://localhost:5189/

Options: `--port=5200` for another port, `--base=/stepwise/` to serve under a
sub-path the way GitHub Pages does (http://localhost:5189/stepwise/), and
`--open` to open the browser.

## Develop and test

There are no dependencies and no build step: plain ES modules with
`// @ts-check` and JSDoc types.

```
node --test "tests/unit/*.test.js"   # unit tests (npm test does the same)
node scripts/typecheck.mjs           # type check with the TypeScript inside VS Code
node scripts/test-browser.mjs        # headless Chrome or Edge, app served at /stepwise/
node scripts/make-icons.mjs          # redraw the PNG icons
```

Set `CHROME_PATH` to choose the browser for the browser tests, and
`SCREENSHOTS=<folder>` to save a screenshot after each suite.

When the app's files change, bump `VERSION` in `sw.js` together with the
version in `package.json` and add a `CHANGELOG.md` entry; a unit test checks
they match.

## Publishing

The site is static. GitHub Pages serves the repository root as is; `.nojekyll`
stops Jekyll from processing it, and every URL in the app is relative, so it
works under `/stepwise/`.

© 2026 Silverlight DevTech. All rights reserved. See LICENSE.
