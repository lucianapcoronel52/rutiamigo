import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = __dirname;

const crcTable = (() => {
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
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const mixColor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function sign(px, py, a, b) {
  return (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1]);
}

function inTriangle(px, py, a, b, c) {
  const d1 = sign(px, py, a, b);
  const d2 = sign(px, py, b, c);
  const d3 = sign(px, py, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function inDiamond(px, py, cx, cy, rx, ry) {
  return Math.abs(px - cx) / rx + Math.abs(py - cy) / ry <= 1;
}

function bgColor(nx, ny) {
  let col = mixColor([0x05, 0x0b, 0x1c], [0x0d, 0x1a, 0x38], clamp(ny, 0, 1));
  const glow = clamp(1 - Math.hypot(nx - 0.5, ny - 0.12) / 0.95, 0, 1);
  col = mixColor(col, [0x1f, 0x6f, 0xd2], glow * 0.55);
  const glow2 = clamp(1 - Math.hypot(nx - 0.92, ny - 0.92) / 0.9, 0, 1);
  col = mixColor(col, [0x3c, 0x1c, 0x7a], glow2 * 0.38);
  return col;
}

function colorAt(nx, ny, maskable) {
  let [r, g, b] = bgColor(nx, ny);

  let cx = nx;
  let cy = ny;
  if (maskable) {
    cx = 0.5 + (nx - 0.5) / 0.78;
    cy = 0.5 + (ny - 0.5) / 0.78;
  }

  const earL = inTriangle(cx, cy, [0.29, 0.46], [0.235, 0.12], [0.47, 0.31]);
  const earR = inTriangle(cx, cy, [0.71, 0.46], [0.765, 0.12], [0.53, 0.31]);
  if (earL || earR) {
    const col = mixColor([0x9f, 0xe6, 0xff], [0x2f, 0x7b, 0xff], clamp((cy - 0.12) / 0.34, 0, 1));
    [r, g, b] = col;
  }

  const hx = (cx - 0.5) / 0.25;
  const hy = (cy - 0.565) / 0.225;
  if (hx * hx + hy * hy <= 1) {
    let col = mixColor([0x7f, 0xe9, 0xff], [0x2f, 0x73, 0xff], clamp((cy - 0.34) / 0.45, 0, 1));
    const hl = clamp(1 - Math.hypot(cx - 0.41, cy - 0.47) / 0.3, 0, 1);
    col = mixColor(col, [0xbd, 0xf3, 0xff], hl * 0.35);
    [r, g, b] = col;
  }

  const mxw = (cx - 0.5) / 0.11;
  const myw = (cy - 0.66) / 0.085;
  if (mxw * mxw + myw * myw <= 1) {
    r = 234;
    g = 249;
    b = 255;
  }

  for (const ex of [0.415, 0.585]) {
    const dx = (cx - ex) / 0.032;
    const dy = (cy - 0.548) / 0.042;
    if (dx * dx + dy * dy <= 1) {
      r = 6;
      g = 18;
      b = 38;
    }
  }

  if (Math.hypot(cx - 0.5, cy - 0.632) <= 0.028) {
    r = 13;
    g = 28;
    b = 51;
  }

  if (inDiamond(cx, cy, 0.8, 0.22, 0.075, 0.02) || inDiamond(cx, cy, 0.8, 0.22, 0.02, 0.075)) {
    r = 0xff;
    g = 0xe4;
    b = 0x6b;
  }

  return [r, g, b];
}

function drawIcon(size, maskable) {
  const ss = size <= 256 ? 4 : 3;
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let ar = 0;
      let ag = 0;
      let ab = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const nx = (x + (sx + 0.5) / ss) / size;
          const ny = (y + (sy + 0.5) / ss) / size;
          const c = colorAt(nx, ny, maskable);
          ar += c[0];
          ag += c[1];
          ab += c[2];
        }
      }
      const n = ss * ss;
      const i = (y * size + x) * 4;
      out[i] = Math.round(ar / n);
      out[i + 1] = Math.round(ag / n);
      out[i + 2] = Math.round(ab / n);
      out[i + 3] = 255;
    }
  }
  return out;
}

function save(name, size, maskable) {
  const rgba = drawIcon(size, maskable);
  writeFileSync(`${outDir}/${name}`, encodePNG(size, size, rgba));
  console.log(`created ${name} (${size}x${size})`);
}

mkdirSync(outDir, { recursive: true });
save("icon-192.png", 192, false);
save("icon-512.png", 512, false);
save("maskable-192.png", 192, true);
save("maskable-512.png", 512, true);
save("apple-touch-icon-180.png", 180, false);
save("favicon-32.png", 32, false);
