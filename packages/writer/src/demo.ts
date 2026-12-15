// npm run demo            → engine scores, best dates and today's facts (no API key needed)
// npm run demo -- --write → also writes the report and a notification with Claude Haiku 5.5
import { bestDates, compatibility, dailyFacts, digest, type Person } from "@kissmet/engine";
import { writeNotification, writeReport } from "./index.js";

const ember: Person = { name: "Ember", birth: { date: "1999-03-21", time: "07:45", tz: "Africa/Lagos", lat: 6.5244, lon: 3.3792 }, bloodGroup: "O" };
const tide: Person = { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.9716, lon: 77.5946 }, bloodGroup: "A" };

const c = compatibility(ember, tide);
const d = digest(c);
const now = new Date();
const today = new Intl.DateTimeFormat("en-CA", { timeZone: ember.birth.tz }).format(now);
const [ty, tm] = today.split("-").map(Number);

console.log(`\n${c.A.name} + ${c.B.name}: ${c.overall}/100`);
console.table(c.readings);
console.log("Systems:", d.systemScores);
console.log("Big three:", d.bigThree);
console.log("Vedic:", d.vedic.moons, d.vedic.kootas.join(", "), d.vedic.doshas);
console.log("BaZi:", d.bazi);
console.log("Top aspects:\n  " + d.topAspects.slice(0, 6).join("\n  "));
const facts = dailyFacts(c.B.chart, today, ember.birth.tz);
console.log(`\nToday (${today}) for ${c.B.name}:`, facts.mood, "·", facts.talkWindow.label);
console.log("Best dates this month:", bestDates(c.A.chart, c.B.chart, ty, tm, ember.birth.tz, 3, today));
if (c.caveats.length) console.log("Caveats:", c.caveats);

if (process.argv.includes("--write")) {
  console.log(`\nWriting with Claude Haiku 5.5…`);
  const report = await writeReport(d);
  console.log(JSON.stringify(report, null, 2));
  console.log("\nNotification:", await writeNotification(d, facts));
}
