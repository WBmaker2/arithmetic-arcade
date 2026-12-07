// PWA 아이콘(PNG)을 만든다. 한 번만 실행하는 개발 도구이며 앱 런타임에는 포함되지 않는다.
// 사용법: node tools/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BACKGROUND = [0x13, 0x1a, 0x33];
const MINT = [0x5e, 0xe0, 0xb5];
const AMBER = [0xff, 0xc8, 0x57];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function createCanvas(size) {
  return { size, data: Buffer.alloc(size * size * 4) };
}

const clamp01 = (value) => Math.min(1, Math.max(0, value));

function blend(canvas, x, y, color, alpha) {
  if (alpha <= 0 || x < 0 || y < 0 || x >= canvas.size || y >= canvas.size) return;
  const i = (y * canvas.size + x) * 4;
  const src = clamp01(alpha);
  const dst = canvas.data[i + 3] / 255;
  const out = src + dst * (1 - src);
  if (out <= 0) return;
  for (let channel = 0; channel < 3; channel += 1) {
    canvas.data[i + channel] = Math.round(
      (color[channel] * src + canvas.data[i + channel] * dst * (1 - src)) / out,
    );
  }
  canvas.data[i + 3] = Math.round(out * 255);
}

function fillRoundedRect(canvas, radius) {
  const half = canvas.size / 2;
  for (let y = 0; y < canvas.size; y += 1) {
    for (let x = 0; x < canvas.size; x += 1) {
      const px = x + 0.5 - half;
      const py = y + 0.5 - half;
      const qx = Math.abs(px) - (half - radius);
      const qy = Math.abs(py) - (half - radius);
      const distance = Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
        + Math.min(Math.max(qx, qy), 0)
        - radius;
      blend(canvas, x, y, BACKGROUND, clamp01(0.5 - distance));
    }
  }
}

function segmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq)) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function drawLine(canvas, x1, y1, x2, y2, width, color) {
  const half = width / 2;
  const minX = Math.max(0, Math.floor(Math.min(x1, x2) - half - 1));
  const maxX = Math.min(canvas.size - 1, Math.ceil(Math.max(x1, x2) + half + 1));
  const minY = Math.max(0, Math.floor(Math.min(y1, y2) - half - 1));
  const maxY = Math.min(canvas.size - 1, Math.ceil(Math.max(y1, y2) + half + 1));

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const distance = segmentDistance(x + 0.5, y + 0.5, x1, y1, x2, y2);
      blend(canvas, x, y, color, clamp01(half + 0.5 - distance));
    }
  }
}

function drawMark(canvas) {
  const s = canvas.size;
  const plusX = s * 0.36;
  const plusY = s * 0.5;
  const plusArm = s * 0.15;
  const plusWidth = s * 0.085;
  drawLine(canvas, plusX - plusArm, plusY, plusX + plusArm, plusY, plusWidth, MINT);
  drawLine(canvas, plusX, plusY - plusArm, plusX, plusY + plusArm, plusWidth, MINT);

  const timesX = s * 0.68;
  const timesY = s * 0.5;
  const timesRadius = s * 0.115;
  const timesWidth = s * 0.06;
  drawLine(canvas, timesX - timesRadius, timesY - timesRadius, timesX + timesRadius, timesY + timesRadius, timesWidth, AMBER);
  drawLine(canvas, timesX - timesRadius, timesY + timesRadius, timesX + timesRadius, timesY - timesRadius, timesWidth, AMBER);
}

function makeIcon(size, { rounded = true } = {}) {
  const canvas = createCanvas(size);
  fillRoundedRect(canvas, rounded ? size * 0.22 : 0);
  drawMark(canvas);
  return encodePng(size, size, canvas.data);
}

mkdirSync('icons', { recursive: true });
writeFileSync('icons/icon-192.png', makeIcon(192));
writeFileSync('icons/icon-512.png', makeIcon(512));
writeFileSync('icons/maskable-512.png', makeIcon(512, { rounded: false }));
writeFileSync('icons/apple-touch-icon.png', makeIcon(180, { rounded: false }));
console.log('icons: 192, 512, maskable 512, apple 180');
