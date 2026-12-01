/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// Before going offline: the service worker is installed and has cached the app.
(async () => {
  const results = [];
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 20000))]);
  results.push({ name: "the service worker is ready", ok: !!reg });
  const keys = await caches.keys();
  const cache = keys.find((k) => k.startsWith("stepwise-"));
  results.push({ name: "a stepwise cache exists", ok: !!cache, detail: keys.join(", ") });
  const hit = cache ? await (await caches.open(cache)).match("./") : null;
  results.push({ name: "the app shell is cached", ok: !!hit });
  return results;
})();
