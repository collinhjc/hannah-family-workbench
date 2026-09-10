/* make-icons.mjs · 生成 PWA 图标（纯 Node，无依赖） */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
  return t;
})();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makePng(S) {
  const raw = Buffer.alloc((S * 4 + 1) * S);
  const cx = S / 2, cy = S / 2;
  for (let y = 0; y < S; y++) {
    raw[y * (S * 4 + 1)] = 0;
    for (let x = 0; x < S; x++) {
      const o = y * (S * 4 + 1) + 1 + x * 4;
      // 背景渐变 + 圆角
      const t = (x / S + y / S) / 2;
      let r = Math.round(255 - 30 * t), g = Math.round(184 - 60 * t), b = Math.round(107 + 60 * t);
      let a = 255;
      const rad = S * 0.22, inCorner = (px, py) => {
        const dx = Math.max(0, Math.abs(px - cx) - (S / 2 - rad));
        const dy = Math.max(0, Math.abs(py - cy) - (S / 2 - rad));
        return Math.hypot(dx, dy) <= rad;
      };
      if (!inCorner(x + .5, y + .5)) a = 0;
      // 白色爱心
      const nx = (x - cx) / (S * 0.29), ny = -(y - cy - S * 0.04) / (S * 0.29);
      const v = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * Math.pow(ny, 3);
      if (v <= 0) { r = 255; g = 255; b = 255; a = 255; }
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const dir = path.join(process.cwd(), 'assets', 'icons');
fs.mkdirSync(dir, { recursive: true });
[[512, 'icon-512.png'], [192, 'icon-192.png'], [180, 'icon-180.png'], [32, 'favicon.png']].forEach(([s, n]) => {
  const buf = makePng(s);
  fs.writeFileSync(path.join(dir, n), buf);
  console.log(n, buf.length, 'bytes');
});
