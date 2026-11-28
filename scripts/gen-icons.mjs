/**
 * Generates the application icons (PNG + ICO) without any image dependency.
 * Renders at 4x and downsamples for clean anti-aliased edges.
 *
 *   node scripts/gen-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function encodeIco(pngBuffers) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngBuffers.length, 4);
  const entries = [];
  let offset = 6 + pngBuffers.length * 16;
  for (const { size, data } of pngBuffers) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e[2] = 0;
    e[3] = 0;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngBuffers.map((p) => p.data)]);
}

/* ------------------------------ drawing ------------------------------ */

const SS = 4;
const SIZE = 256;
const W = SIZE * SS;

function makeCanvas(size) {
  return { size, data: new Float32Array(size * size * 4) };
}

function blend(canvas, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= canvas.size || y >= canvas.size || a <= 0) return;
  const i = (y * canvas.size + x) * 4;
  const d = canvas.data;
  const sa = a;
  const da = d[i + 3];
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  d[i] = (r * sa + d[i] * da * (1 - sa)) / outA;
  d[i + 1] = (g * sa + d[i + 1] * da * (1 - sa)) / outA;
  d[i + 2] = (b * sa + d[i + 2] * da * (1 - sa)) / outA;
  d[i + 3] = outA;
}

function roundRect(canvas, x, y, w, h, radius, color) {
  const [r, g, b, a] = color;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.ceil(x + w);
  const y1 = Math.ceil(y + h);
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const cx = Math.min(Math.max(px + 0.5, x + radius), x + w - radius);
      const cy = Math.min(Math.max(py + 0.5, y + radius), y + h - radius);
      const dx = px + 0.5 - cx;
      const dy = py + 0.5 - cy;
      if (dx * dx + dy * dy <= radius * radius) blend(canvas, px, py, r, g, b, a);
    }
  }
}

function gradientRoundRect(canvas, x, y, w, h, radius, c1, c2) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.ceil(x + w);
  const y1 = Math.ceil(y + h);
  for (let py = y0; py < y1; py++) {
    const t = (py - y) / h;
    const r = c1[0] + (c2[0] - c1[0]) * t;
    const g = c1[1] + (c2[1] - c1[1]) * t;
    const b = c1[2] + (c2[2] - c1[2]) * t;
    for (let px = x0; px < x1; px++) {
      const cx = Math.min(Math.max(px + 0.5, x + radius), x + w - radius);
      const cy = Math.min(Math.max(py + 0.5, y + radius), y + h - radius);
      const dx = px + 0.5 - cx;
      const dy = py + 0.5 - cy;
      if (dx * dx + dy * dy <= radius * radius) blend(canvas, px, py, r, g, b, 1);
    }
  }
}

const COLORS = [
  [239, 68, 68],
  [249, 115, 22],
  [234, 179, 8],
  [34, 197, 94],
  [6, 182, 212],
  [59, 130, 246],
  [168, 85, 247],
  [236, 72, 153]
];

function drawIcon() {
  const c = makeCanvas(W);
  const pad = W * 0.045;
  const s = W - pad * 2;

  // soft outer glow
  for (let i = 8; i >= 1; i--) {
    const spread = i * W * 0.008;
    roundRect(c, pad - spread, pad - spread, s + spread * 2, s + spread * 2, W * 0.2, [56, 130, 246, 0.035]);
  }

  gradientRoundRect(c, pad, pad, s, s, W * 0.19, [30, 41, 59], [9, 14, 26]);

  // inner top highlight
  roundRect(c, pad + s * 0.02, pad + s * 0.015, s * 0.96, s * 0.5, W * 0.16, [255, 255, 255, 0.045]);

  // keys
  const cols = 10;
  const rows = 4;
  const gap = s * 0.028;
  const boardX = pad + s * 0.1;
  const boardY = pad + s * 0.2;
  const boardW = s * 0.8;
  const boardH = s * 0.58;
  const kw = (boardW - gap * (cols - 1)) / cols;
  const kh = (boardH - gap * (rows - 1)) / rows;
  let ci = 0;
  const unit = (boardW - gap * (cols - 1)) / cols;
  for (let r = 0; r < rows; r++) {
    if (r === 3) {
      // bottom row: 2u modifier, 6u space bar, 2u modifier
      const y = boardY + r * (kh + gap);
      const leftW = unit * 2 + gap;
      const spaceW = unit * 6 + gap * 5;
      const rightX = boardX + (unit + gap) * 8;
      const rightW = unit * 2 + gap;
      roundRect(c, boardX, y, leftW, kh, W * 0.016, [168, 85, 247, 0.95]);
      roundRect(c, boardX, y, leftW, kh * 0.55, W * 0.016, [255, 255, 255, 0.22]);
      roundRect(c, boardX + (unit + gap) * 2, y, spaceW, kh, W * 0.016, [203, 213, 225, 0.9]);
      roundRect(c, rightX, y, rightW, kh, W * 0.016, [236, 72, 153, 0.95]);
      roundRect(c, rightX, y, rightW, kh * 0.55, W * 0.016, [255, 255, 255, 0.22]);
      continue;
    }
    for (let col = 0; col < cols; col++) {
      const x = boardX + col * (unit + gap);
      const y = boardY + r * (kh + gap);
      const color = COLORS[ci % COLORS.length];
      ci++;
      roundRect(c, x, y, unit, kh, W * 0.016, [color[0], color[1], color[2], 0.95]);
      roundRect(c, x, y, unit, kh * 0.55, W * 0.016, [255, 255, 255, 0.22]);
    }
  }

  // home row bumps
  roundRect(c, boardX + (kw + gap) * 3 + kw / 2 - W * 0.012, boardY + (kh + gap) * 2 + kh * 0.68, W * 0.024, W * 0.008, W * 0.004, [15, 23, 42, 0.9]);
  roundRect(c, boardX + (kw + gap) * 6 + kw / 2 - W * 0.012, boardY + (kh + gap) * 2 + kh * 0.68, W * 0.024, W * 0.008, W * 0.004, [15, 23, 42, 0.9]);

  return c;
}

function downsample(canvas, target) {
  const factor = canvas.size / target;
  const out = Buffer.alloc(target * target * 4);
  for (let y = 0; y < target; y++) {
    for (let x = 0; x < target; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < factor; sy++) {
        for (let sx = 0; sx < factor; sx++) {
          const i = ((y * factor + sy) * canvas.size + (x * factor + sx)) * 4;
          const alpha = canvas.data[i + 3];
          r += canvas.data[i] * alpha;
          g += canvas.data[i + 1] * alpha;
          b += canvas.data[i + 2] * alpha;
          a += alpha;
        }
      }
      const o = (y * target + x) * 4;
      const n = factor * factor;
      out[o] = a > 0 ? Math.round(r / a) : 0;
      out[o + 1] = a > 0 ? Math.round(g / a) : 0;
      out[o + 2] = a > 0 ? Math.round(b / a) : 0;
      out[o + 3] = Math.round((a / n) * 255);
    }
  }
  return out;
}

const canvas = drawIcon();
const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = sizes.map((size) => ({
  size,
  data: encodePng(size, size, downsample(canvas, size))
}));

mkdirSync(join(root, 'resources'), { recursive: true });
mkdirSync(join(root, 'build'), { recursive: true });

const big = pngs[pngs.length - 1].data;
writeFileSync(join(root, 'resources', 'icon.png'), big);
writeFileSync(join(root, 'resources', 'tray.png'), pngs.find((p) => p.size === 32).data);
writeFileSync(join(root, 'build', 'icon.ico'), encodeIco(pngs));
writeFileSync(join(root, 'resources', 'icon.ico'), encodeIco(pngs));

console.log('icons written: resources/icon.png, resources/tray.png, build/icon.ico');
