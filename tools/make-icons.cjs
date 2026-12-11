#!/usr/bin/env node
/* Erzeugt die PWA-Icons als echte PNG-Dateien (Chrome verweigert die
 * PWA-Installation, wenn das Manifest nur SVG-Data-URLs enthaelt).
 * Aufruf: node tools/make-icons.cjs */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const crcTab = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  crcTab[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = crcTab[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

/* Zeichnet das SaniAlarm-Tropfen-Logo: dunkles abgerundetes Karo,
 * weisser Tropfen (Kreis unten + nach oben verjuengende Spitze) mit rotem Inneren. */
function roundedSquare(x, y, size, r) {
  // Punkt im abgerundeten Quadrat [0..size]
  const rx = Math.min(x, size - 1 - x), ry = Math.min(y, size - 1 - y);
  if (rx >= r || ry >= r) return true;
  const dx = r - rx, dy = r - ry;
  return dx * dx + dy * dy <= r * r;
}
function dropFilled(x, y) {
  const cx = 256, cy = 300, r = 100;
  const dx = x - cx, dy = y - cy;
  if (dx * dx + dy * dy <= r * r) return true;
  const tipW = 52, tipTop = 128, tipBase = 252;
  if (y >= tipTop && y <= tipBase) {
    const w = tipW * (1 - (tipBase - y) / (tipBase - tipTop) * 0.6) + tipW * 0.4 * ((tipBase - y) / (tipBase - tipTop));
    return Math.abs(x - cx) <= w;
  }
  return false;
}
function px(x, y) {
  const dark = [0x27, 0x27, 0x27, 255];
  const white = [255, 255, 255, 255];
  const red = [0xDC, 0x35, 0x54, 255];
  if (!roundedSquare(x, y, 512, 110)) return [0, 0, 0, 0];
  if (!dropFilled(x, y)) return dark;
  // Innerer Tropfen (rot): gleiche Form skaliert um Zentrum (256,300)
  const s = 0.5;
  const ix = 256 + (x - 256) / s, iy = 300 + (y - 300) / s;
  return dropFilled(ix, iy) ? red : white;
}
function png(size, file) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 4)] = 0; // Filter: None
    for (let x = 0; x < size; x++) {
      const sx = Math.round((x / size) * 512), sy = Math.round((y / size) * 512);
      const c = px(sx, sy);
      const o = y * (1 + size * 4) + 1 + x * 4;
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = c[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const out = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  fs.writeFileSync(file, out);
  console.log(`OK ${file} (${out.length} Bytes, ${size}x${size})`);
}
const dir = path.resolve(__dirname, "..", "icons");
fs.mkdirSync(dir, { recursive: true });
png(512, path.join(dir, "icon-512.png"));
png(192, path.join(dir, "icon-192.png"));
png(144, path.join(dir, "icon-144.png"));
