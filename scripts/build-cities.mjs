// Packs GeoNames city data into apps/mobile/src/data/cities.json.
//
//   node scripts/build-cities.mjs <dir with cities5000.txt, admin1CodesASCII.txt, countryInfo.txt>
//
// Source: GeoNames (https://www.geonames.org), CC BY 4.0. Download from
// https://download.geonames.org/export/dump/ and unzip cities5000.zip first.
//
// Output: { tz: string[], countries: string[], codes: string[], admin: string[], data: string }
// `data` is one line per place, sorted by population (largest first):
//   name \t asciiName-or-empty \t countryIdx \t adminIdx-or-empty \t lat \t lon \t tzIdx
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const src = process.argv[2];
if (!src) {
  console.error("usage: node scripts/build-cities.mjs <geonames dir>");
  process.exit(1);
}
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "apps", "mobile", "src", "data", "cities.json");

const lines = (f) => readFileSync(join(src, f), "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
const clean = (s) => s.replace(/[\t\n\r]/g, " ").trim();

const countryName = new Map();
for (const l of lines("countryInfo.txt")) {
  const f = l.split("\t");
  countryName.set(f[0], clean(f[4]));
}
const adminName = new Map();
for (const l of lines("admin1CodesASCII.txt")) {
  const f = l.split("\t");
  adminName.set(f[0], clean(f[1]));
}

const rows = [];
for (const l of lines("cities5000.txt")) {
  const f = l.split("\t");
  const [name, ascii, lat, lon, cc, admin1, pop, tz] = [f[1], f[2], f[4], f[5], f[8], f[10], f[14], f[17]];
  if (!tz || !countryName.has(cc)) continue;
  rows.push({ name: clean(name), ascii: clean(ascii), cc, admin: adminName.get(`${cc}.${admin1}`) ?? "", lat: +lat, lon: +lon, tz, pop: +pop || 0 });
}
rows.sort((a, b) => b.pop - a.pop);

const index = () => { const list = []; const m = new Map(); return { list, at: (v) => { if (!m.has(v)) { m.set(v, list.length); list.push(v); } return m.get(v); } }; };
const tz = index(), country = index(), admin = index();
const codes = [];
const data = rows.map((r) => {
  const ci = country.at(countryName.get(r.cc));
  codes[ci] = r.cc;
  return [
    r.name,
    r.ascii === r.name ? "" : r.ascii,
    ci,
    r.admin ? admin.at(r.admin) : "",
    r.lat.toFixed(3),
    r.lon.toFixed(3),
    tz.at(r.tz),
  ].join("\t");
}).join("\n");

mkdirSync(dirname(out), { recursive: true });
const json = JSON.stringify({
  source: "GeoNames cities5000, CC BY 4.0, https://www.geonames.org",
  tz: tz.list, countries: country.list, codes, admin: admin.list, data,
});
writeFileSync(out, json);
console.log(`${rows.length} places, ${tz.list.length} time zones, ${(json.length / 1024 / 1024).toFixed(2)} MB → ${out}`);
