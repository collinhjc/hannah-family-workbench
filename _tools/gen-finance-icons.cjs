/* 生成财务管家专属 PWA 图标（纯 Node，无外部依赖） */
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const OUT = path.resolve(__dirname, '..', 'finance');

function crc32(buf) {
  let c, table = [];
  for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, pixels) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rr(x, y, rx, ry, w, h, r) {
  const dx = Math.abs(x - (rx + w / 2)) - (w / 2 - r);
  const dy = Math.abs(y - (ry + h / 2)) - (h / 2 - r);
  if (dx <= 0 || dy <= 0) return (x >= rx && x <= rx + w && y >= ry && y <= ry + h) ? 1 : 0;
  return (dx * dx + dy * dy <= r * r) ? 1 : 0;
}
function seg(x, y, x1, y1, x2, y2, w) {
  const vx = x2 - x1, vy = y2 - y1, L = vx * vx + vy * vy;
  const t = L ? clamp(((x - x1) * vx + (y - y1) * vy) / L, 0, 1) : 0;
  const dx = x - (x1 + t * vx), dy = y - (y1 + t * vy);
  return dx * dx + dy * dy <= (w / 2) * (w / 2) ? 1 : 0;
}
function dot(x, y, cx, cy, r) { return (x - cx) ** 2 + (y - cy) ** 2 <= r * r ? 1 : 0; }

function make(size) {
  const px = Buffer.alloc(size * size * 4);
  const k = 512 / size, SS = 2; // 2x 超采样
  const bars = [[148, 300, 62, 92], [225, 240, 62, 152], [302, 180, 62, 212]];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const X = (x + (sx + .5) / SS) * k, Y = (y + (sy + .5) / SS) * k;
        const bg = rr(X, Y, 0, 0, 512, 512, 112);
        let R = 0, G = 0, B = 0, A = 0;
        if (bg) {
          const t = clamp((X + Y) / 1024, 0, 1);
          R = 232 - 22 * t; G = 148 - 48 * t; B = 111 - 36 * t; A = 255;
          // 白色图形
          let fg = 0;
          bars.forEach(([bx, by, bw, bh]) => { if (rr(X, Y, bx, by, bw, bh, 16)) fg = 1; });
          if (seg(X, Y, 148, 268, 225, 208, 13)) fg = 1;
          if (seg(X, Y, 225, 208, 302, 146, 13)) fg = 1;
          if (dot(X, Y, 148, 268, 15) || dot(X, Y, 225, 208, 15) || dot(X, Y, 302, 146, 15)) fg = 1;
          if (fg) { R = 255; G = 252; B = 248; }
        }
        r += R; g += G; b += B; a += A;
      }
      const n = SS * SS, i = (y * size + x) * 4;
      px[i] = Math.round(r / n); px[i + 1] = Math.round(g / n); px[i + 2] = Math.round(b / n); px[i + 3] = Math.round(a / n);
    }
  }
  return png(size, px);
}
[192, 512].forEach((s) => {
  const f = path.join(OUT, 'icon-' + s + '.png');
  fs.writeFileSync(f, make(s));
  console.log('wrote', f, fs.statSync(f).size, 'bytes');
});
