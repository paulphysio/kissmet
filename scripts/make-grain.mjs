// Draws Kissmet's film grain: a small tileable PNG of fine light and dark
// specks over a soft mottle, laid over every screen at low strength so the
// flat colours read as printed paper rather than glass. Seeded, so it
// rebuilds identically. No image libraries: written with Node's zlib.
//   node scripts/make-grain.mjs   →   apps/mobile/assets/images/grain.png
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const N = 256;            // tile size; the noise is random, so seams don't show
const FINE = 0.75;        // strength of the per-pixel specks
const MOTTLE = 0.45;      // strength of the soft blotches
const MAX_ALPHA = 0.2;    // the strongest any pixel gets, before the app's opacity
const LIGHT = [238, 226, 198]; // warm ivory specks
const DARK = [0, 0, 0];

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../apps/mobile/assets/images");
mkdirSync(OUT, { recursive: true });

// Small seeded generator (mulberry32).
let seed = 20261217;
const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Tileable value noise: a wrap-around grid of random values, smoothly blended. */
function valueNoise(cells) {
  const g = Array.from({ length: cells * cells }, () => rand() * 2 - 1);
  const at = (x, y) => g[((y + cells) % cells) * cells + ((x + cells) % cells)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (px, py) => {
    const fx = (px / N) * cells, fy = (py / N) * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = smooth(fx - x0), ty = smooth(fy - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
    return a + (b - a) * ty;
  };
}
const coarse = valueNoise(4), medium = valueNoise(9);

const raw = Buffer.alloc(N * (N * 4 + 1));
for (let y = 0; y < N; y++) {
  raw[y * (N * 4 + 1)] = 0; // PNG filter: none
  for (let x = 0; x < N; x++) {
    // Roughly Gaussian speck, plus blotches that lean dark.
    const speck = (rand() + rand() + rand() - 1.5) / 1.5;
    const blot = coarse(x, y) * 0.6 + medium(x, y) * 0.4 - 0.15;
    const v = speck * FINE + blot * MOTTLE;
    const col = v > 0 ? LIGHT : DARK;
    const o = y * (N * 4 + 1) + 1 + x * 4;
    for (let c = 0; c < 3; c++) raw[o + c] = col[c];
    raw[o + 3] = Math.round(Math.min(1, Math.abs(v)) * MAX_ALPHA * 255);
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
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync(join(OUT, "grain.png"), png);
console.log(`grain.png  ${(png.length / 1024).toFixed(0)} KB`);
