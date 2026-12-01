/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Draws an array as bars in an SVG. Highlights never rely on colour alone:
// each kind also gets its own marker shape under the bar.
//   compare ▲   swap or write ◆   marked (pivot, smallest...) ■   done ●
// Faded bars are outside the active range or ruled out.

const NS = "http://www.w3.org/2000/svg";

/** @typedef {"" | "compare" | "swap" | "mark" | "done"} BarKind */
/**
 * @typedef {object} BarModel
 * @property {number[]} values
 * @property {number} max
 * @property {BarKind[]} kinds
 * @property {boolean[]} faded
 * @property {{ lo: number, hi: number, loLabel?: string, hiLabel?: string } | null} range
 * @property {{ lo: number, values: number[], taken: number[], kinds: BarKind[] } | null} [aux]
 * @property {number | null} [target]
 */

/**
 * @param {string} tag
 * @param {Record<string, string | number>} [attrs]
 */
function el(tag, attrs = {}) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/**
 * A marker path centred on (cx, cy) with half-size s.
 * @param {BarKind} kind @param {number} cx @param {number} cy @param {number} s
 */
export function markerPath(kind, cx, cy, s) {
  const f = (/** @type {number} */ n) => n.toFixed(1);
  switch (kind) {
    case "compare":
      return `M${f(cx)},${f(cy - s)}L${f(cx + s)},${f(cy + s * 0.8)}L${f(cx - s)},${f(cy + s * 0.8)}Z`;
    case "swap":
      return `M${f(cx)},${f(cy - s)}L${f(cx + s)},${f(cy)}L${f(cx)},${f(cy + s)}L${f(cx - s)},${f(cy)}Z`;
    case "mark":
      return `M${f(cx - s * 0.8)},${f(cy - s * 0.8)}h${f(s * 1.6)}v${f(s * 1.6)}h${f(-s * 1.6)}Z`;
    case "done": {
      const r = s * 0.6;
      return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0Z`;
    }
    default:
      return "";
  }
}

export class BarView {
  /** @param {SVGSVGElement} svg @param {{ compact?: boolean }} [opts] */
  constructor(svg, opts = {}) {
    this.svg = svg;
    this.compact = !!opts.compact;
    this.n = -1;
    this.withAux = false;
    /** @type {{ rect: SVGRectElement, text: SVGTextElement, marker: SVGPathElement, aux: SVGRectElement, auxMarker: SVGPathElement }[]} */
    this.items = [];
    this.bracket = el("path", { class: "bracket" });
    this.loText = el("text", { class: "bracket-label", "text-anchor": "middle" });
    this.hiText = el("text", { class: "bracket-label", "text-anchor": "middle" });
    this.auxTitle = el("text", { class: "aux-title" });
    this.auxTitle.textContent = "temporary copy";
    this.targetLine = el("line", { class: "target-line" });
    this.targetText = el("text", { class: "target-label", "text-anchor": "end" });
  }

  /** @param {number} n @param {boolean} withAux */
  build(n, withAux) {
    this.n = n;
    this.withAux = withAux;
    this.svg.replaceChildren();
    const bars = el("g", { class: "bar-layer" });
    const markers = el("g", { class: "marker-layer" });
    const auxLayer = el("g", { class: "aux-layer" });
    this.items = [];
    for (let i = 0; i < n; i++) {
      const rect = /** @type {SVGRectElement} */ (el("rect", { class: "bar", rx: 2 }));
      const text = /** @type {SVGTextElement} */ (el("text", { class: "bar-value", "text-anchor": "middle" }));
      const marker = /** @type {SVGPathElement} */ (el("path", { class: "marker" }));
      const aux = /** @type {SVGRectElement} */ (el("rect", { class: "bar aux", rx: 1.5 }));
      const auxMarker = /** @type {SVGPathElement} */ (el("path", { class: "marker" }));
      bars.append(rect, text);
      markers.append(marker);
      auxLayer.append(aux, auxMarker);
      this.items.push({ rect, text, marker, aux, auxMarker });
    }
    this.svg.append(bars, markers, this.bracket, this.loText, this.hiText, this.targetLine, this.targetText);
    if (withAux) this.svg.append(this.auxTitle, auxLayer);
  }

  /** @param {BarModel} m */
  render(m) {
    const n = m.values.length;
    const withAux = m.aux !== undefined;
    if (n !== this.n || withAux !== this.withAux) this.build(n, withAux);
    const W = Math.max(120, this.svg.clientWidth || 600);
    const H = Math.max(120, this.svg.clientHeight || 300);
    this.svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const pad = 6;
    const slot = (W - 2 * pad) / Math.max(1, n);
    const bw = Math.max(1, slot * (slot > 6 ? 0.8 : 0.9));
    const labels = slot >= 22 && !this.compact;
    const labelH = labels ? 20 : 4;
    const markerH = 20;
    const bracketH = 26;
    const auxH = withAux ? Math.round(H * 0.26) : 0;
    const top = labelH + 2;
    const bottom = H - markerH - bracketH - auxH;
    const span = Math.max(10, bottom - top);
    const max = Math.max(1, m.max);
    const s = Math.max(2.5, Math.min(7, slot * 0.38));
    const x = (/** @type {number} */ i) => pad + i * slot + (slot - bw) / 2;
    const cx = (/** @type {number} */ i) => pad + i * slot + slot / 2;

    for (let i = 0; i < n; i++) {
      const it = this.items[i];
      const v = m.values[i];
      const h = Math.max(2, (v / max) * span);
      const kind = m.kinds[i];
      it.rect.setAttribute("x", x(i).toFixed(1));
      it.rect.setAttribute("y", (bottom - h).toFixed(1));
      it.rect.setAttribute("width", bw.toFixed(1));
      it.rect.setAttribute("height", h.toFixed(1));
      it.rect.setAttribute("class", `bar${kind ? ` k-${kind}` : ""}${m.faded[i] ? " faded" : ""}`);
      it.rect.dataset.v = String(v);
      if (labels) {
        it.text.textContent = String(v);
        it.text.setAttribute("x", cx(i).toFixed(1));
        it.text.setAttribute("y", (bottom - h - 5).toFixed(1));
        it.text.setAttribute("class", `bar-value${m.faded[i] ? " faded" : ""}`);
      } else {
        it.text.textContent = "";
      }
      it.marker.setAttribute("d", markerPath(kind, cx(i), bottom + markerH / 2 + 1, s));
      it.marker.setAttribute("class", `marker${kind ? ` k-${kind}` : ""}`);
    }

    // The active range, as a bracket under the markers.
    if (m.range && m.range.hi >= m.range.lo && n > 0) {
      const y = bottom + markerH + 6;
      const x0 = x(m.range.lo);
      const x1 = x(m.range.hi) + bw;
      this.bracket.setAttribute("d", `M${x0.toFixed(1)},${(y - 4).toFixed(1)}V${y}H${x1.toFixed(1)}V${(y - 4).toFixed(1)}`);
      this.loText.textContent = m.range.loLabel ?? "";
      this.hiText.textContent = m.range.hiLabel ?? "";
      this.loText.setAttribute("x", Math.max(10, x0 + bw / 2).toFixed(1));
      this.hiText.setAttribute("x", Math.min(W - 10, x1 - bw / 2).toFixed(1));
      this.loText.setAttribute("y", (y + 15).toFixed(1));
      this.hiText.setAttribute("y", (y + 15).toFixed(1));
    } else {
      this.bracket.setAttribute("d", "");
      this.loText.textContent = "";
      this.hiText.textContent = "";
    }

    // The search target, as a dashed line at its height.
    if (m.target !== undefined && m.target !== null) {
      const y = bottom - Math.min(1, m.target / max) * span;
      this.targetLine.setAttribute("x1", "0");
      this.targetLine.setAttribute("x2", String(W));
      this.targetLine.setAttribute("y1", y.toFixed(1));
      this.targetLine.setAttribute("y2", y.toFixed(1));
      this.targetText.textContent = `target ${m.target}`;
      this.targetText.setAttribute("x", String(W - 4));
      this.targetText.setAttribute("y", Math.max(12, y - 4).toFixed(1));
    } else {
      this.targetLine.setAttribute("y1", "-10");
      this.targetLine.setAttribute("y2", "-10");
      this.targetText.textContent = "";
    }

    // Merge sort's temporary row, under the main bars.
    if (withAux) {
      const a = m.aux;
      const aTop = H - auxH + 18;
      const aBottom = H - 16;
      this.auxTitle.setAttribute("x", "4");
      this.auxTitle.setAttribute("y", String(H - auxH + 12));
      this.auxTitle.textContent = a ? "temporary copy" : "";
      for (let i = 0; i < n; i++) {
        const it = this.items[i];
        const k = a ? i - a.lo : -1;
        if (!a || k < 0 || k >= a.values.length) {
          it.aux.setAttribute("height", "0");
          it.auxMarker.setAttribute("d", "");
          continue;
        }
        const h = Math.max(2, (a.values[k] / max) * (aBottom - aTop));
        const kind = a.kinds[k];
        it.aux.setAttribute("x", x(i).toFixed(1));
        it.aux.setAttribute("y", (aBottom - h).toFixed(1));
        it.aux.setAttribute("width", bw.toFixed(1));
        it.aux.setAttribute("height", h.toFixed(1));
        it.aux.setAttribute("class", `bar aux${kind ? ` k-${kind}` : ""}${a.taken[k] ? " faded" : ""}`);
        it.auxMarker.setAttribute("d", markerPath(kind, cx(i), aBottom + 8, Math.min(s, 5)));
        it.auxMarker.setAttribute("class", `marker${kind ? ` k-${kind}` : ""}`);
      }
    }
  }
}
