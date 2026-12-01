/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// After the server has stopped: the app still loads and runs from the cache.
(async () => {
  const results = [];
  for (let k = 0; k < 60 && !document.querySelector("#bars rect.bar"); k++) await new Promise((r) => setTimeout(r, 100));
  results.push({ name: "offline: the page is served by the service worker", ok: !!navigator.serviceWorker.controller });
  results.push({ name: "offline: the app starts and draws bars", ok: document.querySelectorAll("#bars rect.bar").length > 0 && !document.getElementById("boot-error") });
  document.getElementById("btn-end").click();
  const v = [...document.querySelectorAll("#bars rect.bar:not(.aux)")].map((r) => Number(r.dataset.v));
  results.push({ name: "offline: a sort still runs", ok: v.length > 1 && v.every((x, i) => i === 0 || v[i - 1] <= x) });
  return results;
})();
