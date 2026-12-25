// Draws Aether's icons (a glowing orb with two thin rings on black) as PNGs.
//   node scripts/make-aether-icons.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../apps/aether");
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const r = size / 2;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; // 0 centre, 1 edge
      let v = 10 + 245 * Math.max(0, 1 - d / 0.62) ** 1.6; // glow
      for (const [rr, w, a] of [[0.42, 0.012, 0.55], [0.62, 0.008, 0.3]]) v += 255 * a * Math.max(0, 1 - Math.abs(d - rr) / w);
      v = Math.min(255, Math.round(v));
      const i = y * (size * 3 + 1) + 1 + x * 3;
      raw[i] = v; raw[i + 1] = v; raw[i + 2] = Math.min(255, Math.round(v * 0.98));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
writeFileSync(join(root, "assets/icon.png"), png(1024));
writeFileSync(join(root, "assets/favicon.png"), png(48));
for (const s of [180, 192, 512]) writeFileSync(join(root, `public/icon-${s}.png`), png(s));
console.log("icons written");
