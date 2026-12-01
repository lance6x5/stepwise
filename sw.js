/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// Service worker: makes Stepwise work offline after the first visit.
// - The app's files are cached when the worker installs.
// - Requests go to the network first, so a new version on the server always
//   wins, and fall back to the cache when offline.
// - Only same-origin GET requests inside this worker's scope are handled.
// Paths are relative, so this works at / and under a sub-path such as
// GitHub Pages' /stepwise/.

// Matches the version in package.json (tests/unit/project.test.js checks).
const VERSION = "0.1.0";
const CACHE = `stepwise-${VERSION}`;

// PRECACHE-START (tests/unit/project.test.js checks this matches the files on disk)
const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "src/ui/styles.css",
  "src/app/main.js",
  "src/algorithms/catalog.js",
  "src/algorithms/inputs.js",
  "src/algorithms/maze.js",
  "src/algorithms/pathfinding.js",
  "src/algorithms/searching.js",
  "src/algorithms/sorting.js",
  "src/core/rng.js",
  "src/core/timeline.js",
  "src/ui/bars.js",
  "src/ui/grid.js",
  "src/ui/prefs.js",
];
// PRECACHE-END

const sw = /** @type {any} */ (self);

sw.addEventListener("install", (/** @type {any} */ event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new Request(p, { cache: "reload" }))))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener("activate", (/** @type {any} */ event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("stepwise-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener("fetch", (/** @type {any} */ event) => {
  const req = /** @type {Request} */ (event.request);
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !req.url.startsWith(sw.registration.scope)) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === "navigate") {
          const shell = await cache.match("./");
          if (shell) return shell;
        }
        return Response.error();
      }),
  );
});
