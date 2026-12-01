/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// Accessibility checks on every view: names for controls, 44 px targets,
// WCAG AA text contrast, no sideways scrolling. scripts/test-browser.mjs runs
// it at a phone size in light mode and at a desktop size in dark mode.
(async () => {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, ...(detail !== undefined && detail !== "" ? { detail: String(detail) } : {}) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const label = `${innerWidth}px, ${dark ? "dark" : "light"}`;

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
    }
    return !el.closest(".visually-hidden");
  };

  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const background = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    return parse(getComputedStyle(document.body).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 };
  };
  const contrast = (el) => {
    const fg = parse(getComputedStyle(el).color);
    const bg = background(el);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  };

  for (const view of ["sort", "search", "path", "race"]) {
    location.hash = `#${view}`;
    for (let k = 0; k < 40 && document.body.dataset.view !== view; k++) await sleep(50);
    await sleep(100);

    // Every visible control has an accessible name.
    const unnamed = [];
    for (const el of document.querySelectorAll("button, select, input, a[href], summary, canvas[tabindex], [role='application']")) {
      if (!visible(el) && !(el.type === "radio")) continue;
      const name = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || (el.labels && el.labels.length && el.labels[0].textContent.trim()) || el.textContent.trim();
      if (!name) unnamed.push(el.id || el.outerHTML.slice(0, 50));
    }
    check(`${view} (${label}): every control has a name`, unnamed.length === 0, unnamed.join(" | "));

    // Pointer targets are at least 44 × 44 CSS pixels.
    const small = [];
    for (const el of document.querySelectorAll("button, select, input, a[href], summary")) {
      if (!visible(el) || el.classList.contains("skip")) continue;
      const box = el.type === "radio" ? el.parentElement.getBoundingClientRect() : el.getBoundingClientRect();
      if (box.width < 44 - 0.5 || box.height < 44 - 0.5) small.push(`${el.id || el.textContent.trim().slice(0, 20) || el.type} ${Math.round(box.width)}×${Math.round(box.height)}`);
    }
    check(`${view} (${label}): targets are at least 44 px`, small.length === 0, small.join(" | "));

    // Text contrast meets WCAG AA (4.5:1).
    const low = [];
    const texts = document.querySelectorAll("h1, h2, h3, p, li, dt, dd, label, legend, th, td, button, a, summary, select, input[type=text], input[type=number], output, .segmented span");
    for (const el of texts) {
      if (!visible(el) || !el.textContent.trim()) continue;
      const ratio = contrast(el);
      if (ratio < 4.5) low.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} "${el.textContent.trim().slice(0, 18)}" ${ratio.toFixed(2)}`);
    }
    check(`${view} (${label}): text contrast is at least 4.5:1`, low.length === 0, [...new Set(low)].slice(0, 6).join(" | "));

    check(`${view} (${label}): no sideways scrolling`, document.documentElement.scrollWidth <= innerWidth + 1, document.documentElement.scrollWidth > innerWidth + 1 ? `${document.documentElement.scrollWidth} > ${innerWidth}` : "");
  }

  // Highlight colours stand out from plain bars and the background (3:1 for graphics).
  const probe = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  document.body.append(probe);
  const bg = background(document.querySelector(".card"));
  const weak = [];
  for (const k of ["compare", "swap", "mark", "done"]) {
    const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    r.setAttribute("class", `bar k-${k}`);
    probe.append(r);
    const c = parse(getComputedStyle(r).fill);
    const [a, b] = [lum(c), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 3) weak.push(`${k} ${ratio.toFixed(2)}`);
  }
  probe.remove();
  check(`highlight colours have 3:1 contrast with the card (${label})`, weak.length === 0, weak.join(" | "));

  // A visible focus style.
  const btn = document.getElementById("btn-play");
  btn.focus({ focusVisible: true });
  const outline = getComputedStyle(btn).outlineStyle;
  check("focused controls show an outline", outline !== "none" || document.activeElement !== btn, outline);
  btn.blur();

  location.hash = "#sort";
  return results;
})();
