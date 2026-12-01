/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// Draw the app icons as PNGs with Node built-ins only (zlib for PNG).
// The design matches icons/icon.svg: four rising bars on the brand colour.
//   node scripts/make-icons.mjs
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "./serve.mjs";

const BRAND = [0x0e, 0x6f, 0x68];
const WHITE = [0xff, 0xff, 0xff];
const ACCENT = [0xf5, 0xb0, 0x41];
// In 512-unit artwork space, as in icon.svg: [x, y, w, h, colour].
const BARS = [
  [96, 290, 64, 126, WHITE],
  [184, 226, 64, 190, WHITE],
  [272, 162, 64, 254, WHITE],
  [360, 96, 64, 320, ACCENT],
];

/** Inside a rounded rectangle? */
function inRounded(x, y, rx, ry, w, h, r) {
  if (x < rx || y < ry || x > rx + w || y > ry + h) return false;
  const cx = Math.min(Math.max(x, rx + r), rx + w - r);
  const cy = Math.min(Math.max(y, ry + r), ry + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** @param {number} size @param {boolean} maskable */
function draw(size, maskable) {
  const px = Buffer.alloc(size * size * 4);
  const u = 512 / size;
  const SS = 4;
  // Maskable icons fill the square and keep the artwork in the middle 80%.
  const art = maskable ? (v) => (v - 51.2) / 0.8 : (v) => v;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const fx = (x + (sx + 0.5) / SS) * u;
          const fy = (y + (sy + 0.5) / SS) * u;
          if (!maskable && !inRounded(fx, fy, 0, 0, 512, 512, 112)) continue;
          let col = BRAND;
          const ax = art(fx);
          const ay = art(fy);
          for (const [bx, by, bw, bh, c] of BARS) if (inRounded(ax, ay, bx, by, bw, bh, 14)) col = c;
          acc[0] += col[0];
          acc[1] += col[1];
          acc[2] += col[2];
          acc[3] += 255;
        }
      }
      const n = SS * SS;
      const i = (y * size + x) * 4;
      const a = acc[3] / n;
      for (let c = 0; c < 3; c++) px[i + c] = a ? Math.round((acc[c] / n) * (255 / a)) : 0;
      px[i + 3] = Math.round(a);
    }
  }
  return png(size, size, px);
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const [name, size, maskable] of [["icon-180.png", 180, true], ["icon-192.png", 192, false], ["icon-512.png", 512, false], ["icon-maskable-512.png", 512, true]]) {
  const file = path.join(ROOT, "icons", /** @type {string} */ (name));
  fs.writeFileSync(file, draw(/** @type {number} */ (size), /** @type {boolean} */ (maskable)));
  console.log(`wrote icons/${name}`);
}
