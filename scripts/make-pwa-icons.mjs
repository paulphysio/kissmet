// Makes the home-screen icons for the web app from assets/icon.png (1024px).
// Box-filter downscale with pngjs; run: node scripts/make-pwa-icons.mjs
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { PNG } = require("pngjs");
const root = new URL("../apps/mobile/", import.meta.url);
const src = PNG.sync.read(fs.readFileSync(new URL("assets/icon.png", root)));
for (const size of [180, 192, 512]) {
  const out = new PNG({ width: size, height: size });
  const k = src.width / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const acc = [0, 0, 0, 0]; let n = 0;
    for (let yy = Math.floor(y * k); yy < Math.floor((y + 1) * k); yy++) for (let xx = Math.floor(x * k); xx < Math.floor((x + 1) * k); xx++) {
      const i = (yy * src.width + xx) * 4; for (let c = 0; c < 4; c++) acc[c] += src.data[i + c]; n++;
    }
    const o = (y * size + x) * 4; for (let c = 0; c < 4; c++) out.data[o + c] = Math.round(acc[c] / n);
  }
  fs.writeFileSync(new URL(`public/icon-${size}.png`, root), PNG.sync.write(out));
  console.log("icon", size);
}
