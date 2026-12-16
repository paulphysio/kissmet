// Draws Kissmet's floral inlay and blurs it into a soft, glowing PNG: an
// original medallion of petals, vines and leaves in antique gold. No image
// libraries: strokes are rasterised by distance, blurred with a separable
// Gaussian, and written as a PNG with Node's zlib.
//   node scripts/make-inlay.mjs   →   apps/mobile/assets/images/inlay-floral.png
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const N = 640;           // image size in pixels; it's blurred, so this is plenty
const CX = N / 2, CY = N / 2;
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../apps/mobile/assets/images");
mkdirSync(OUT, { recursive: true });

const ink = new Float32Array(N * N); // 0..1 coverage

// ---- drawing primitives ------------------------------------------------------

/** Anti-aliased line segment, max-blended into the buffer. */
function seg(x0, y0, x1, y1, w, a = 1) {
  const r = w / 2 + 1;
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - r)), maxX = Math.min(N - 1, Math.ceil(Math.max(x0, x1) + r));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - r)), maxY = Math.min(N - 1, Math.ceil(Math.max(y0, y1) + r));
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9;
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L2));
    const d = Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
    const c = Math.max(0, Math.min(1, w / 2 - d + 0.5)) * a;
    const i = y * N + x;
    if (c > ink[i]) ink[i] = c;
  }
}

function polyline(pts, w, a = 1, closed = false) {
  for (let i = 0; i < pts.length - 1; i++) seg(...pts[i], ...pts[i + 1], w, a);
  if (closed) seg(...pts[pts.length - 1], ...pts[0], w, a);
}

/** Filled polygon (even-odd), blended softly under the strokes. */
function fill(pts, a) {
  let minY = N, maxY = 0;
  for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(N - 1, Math.ceil(maxY)); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(N - 1, Math.floor(xs[k + 1])); x++) {
        const i = y * N + x;
        ink[i] = Math.max(ink[i], a);
      }
    }
  }
}

/** Cubic Bézier sampled into points. */
function bez(p0, p1, p2, p3, n = 40) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

/** Polar point: angle in degrees (0 = up), radius from the centre. */
const P = (deg, r) => { const a = ((deg - 90) * Math.PI) / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };

function circle(r, w, a = 1) {
  const pts = Array.from({ length: Math.ceil(r * 1.2) }, (_, i) => P((360 * i) / Math.ceil(r * 1.2), r));
  polyline(pts, w, a, true);
}

/** A petal from r0 to r1 around angle `deg`, `spread` degrees wide at its belly. */
function petal(deg, r0, r1, spread, w, fillA) {
  const mid = r0 + (r1 - r0) * 0.55;
  // Narrow at the base, full and rounded at the tip, like a real petal.
  const left = bez(P(deg, r0), P(deg - spread * 0.7, mid - (r1 - r0) * 0.2), P(deg - spread * 1.05, r1 + (r1 - r0) * 0.05), P(deg, r1));
  const right = bez(P(deg, r1), P(deg + spread * 1.05, r1 + (r1 - r0) * 0.05), P(deg + spread * 0.7, mid - (r1 - r0) * 0.2), P(deg, r0));
  const outline = [...left, ...right.slice(1)];
  if (fillA) fill(outline, fillA);
  polyline(outline, w);
  // centre vein
  polyline(bez(P(deg, r0 + 6), P(deg, mid), P(deg, mid), P(deg, r1 - 10), 16), w * 0.6, 0.7);
}

/** A curling vine with a leaf, between two angles. */
function vine(deg, dir) {
  const stem = bez(P(deg, 132), P(deg + dir * 10, 150), P(deg + dir * 18, 128), P(deg + dir * 12, 116));
  polyline(stem, 2.2);
  // curl
  const curl = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30, r = 9 * (1 - t * 0.75), a = dir * t * 300;
    const [cx, cy] = P(deg + dir * 12, 116);
    const rad = ((a + 90) * Math.PI) / 180;
    curl.push([cx + r * Math.cos(rad) - r, cy + r * Math.sin(rad)]);
  }
  polyline(curl, 1.8, 0.9);
  petal(deg + dir * 5, 140, 168, 6, 1.6, 0.12);
}

// ---- the medallion -----------------------------------------------------------

circle(302, 2.4);
for (let i = 0; i < 96; i++) { const [x, y] = P((360 * i) / 96, 290); seg(x, y, x + 0.01, y, 4.2, 0.9); }
circle(278, 1.4, 0.8);

for (let i = 0; i < 12; i++) petal(i * 30, 160, 268, 12, 2.6, 0.12);           // great petals
for (let i = 0; i < 12; i++) petal(i * 30 + 15, 182, 242, 6, 1.8, 0.08);      // between them
for (let i = 0; i < 12; i++) { vine(i * 30 + 15, 1); vine(i * 30 + 15, -1); } // scrolls

circle(124, 2.2);
circle(116, 1.2, 0.7);
for (let i = 0; i < 8; i++) petal(i * 45, 52, 110, 18, 2.4, 0.12);           // leaves
for (let i = 0; i < 8; i++) petal(i * 45 + 22.5, 60, 96, 8, 1.6, 0.08);
circle(50, 2);
for (let i = 0; i < 10; i++) petal(i * 36, 12, 46, 20, 1.8, 0.2);            // inner flower
circle(9, 3);

// ---- blur ------------------------------------------------------------------

function blur(src, sigma) {
  const r = Math.ceil(sigma * 3);
  const k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b, 0);
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(N * N), out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (let j = -r; j <= r; j++) { const xx = x + j; if (xx >= 0 && xx < N) v += src[y * N + xx] * k[j + r]; }
    tmp[y * N + x] = v;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (let j = -r; j <= r; j++) { const yy = y + j; if (yy >= 0 && yy < N) v += tmp[yy * N + x] * k[j + r]; }
    out[y * N + x] = v;
  }
  return out;
}

const soft = blur(ink, 4.2);   // the pattern, softened but readable
const glow = blur(ink, 17);    // the halo around it

// ---- colour + PNG ----------------------------------------------------------

const GOLD = [212, 175, 98], LIGHT = [240, 213, 149];
const raw = Buffer.alloc(N * (N * 4 + 1));
for (let y = 0; y < N; y++) {
  raw[y * (N * 4 + 1)] = 0; // filter: none
  for (let x = 0; x < N; x++) {
    const i = y * N + x;
    // Fade towards the edge so the square never shows.
    const d = Math.hypot(x - CX, y - CY) / (N / 2);
    const edge = Math.max(0, Math.min(1, (1 - d) / 0.06));
    const s = soft[i] * 0.95, g = Math.min(1, glow[i] * 1.9) * 0.55;
    const a = Math.min(1, s + g) * edge;
    const wS = s / (s + g + 1e-6);
    const o = y * (N * 4 + 1) + 1 + x * 4;
    for (let c = 0; c < 3; c++) raw[o + c] = Math.round(GOLD[c] * wS + LIGHT[c] * (1 - wS));
    raw[o + 3] = Math.round(a * 255);
  }
}

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, sum]);
}
function encode(rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(rgba, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const png = encode(raw);
writeFileSync(join(OUT, "inlay-floral.png"), png);
console.log(`inlay-floral.png  ${(png.length / 1024).toFixed(0)} KB`);

// Optional: the same image on the app background, at the opacity the app uses,
// for checking by eye.   PREVIEW=path/to/preview.png node scripts/make-inlay.mjs
if (process.env.PREVIEW) {
  const BG = [11, 10, 15], op = Number(process.env.OPACITY ?? 1);
  const prev = Buffer.from(raw);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * (N * 4 + 1) + 1 + x * 4, a = (raw[o + 3] / 255) * op;
    for (let c = 0; c < 3; c++) prev[o + c] = Math.round(raw[o + c] * a + BG[c] * (1 - a));
    prev[o + 3] = 255;
  }
  writeFileSync(process.env.PREVIEW, encode(prev));
}
