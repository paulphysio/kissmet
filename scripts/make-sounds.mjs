// Synthesises Kissmet's sounds as WAV files: soft bells and a card swish.
// Original audio, no samples, so no licensing questions. (The background
// drone was removed: testers found it gave them a headache.)
//   node scripts/make-sounds.mjs   →   apps/mobile/assets/sounds/*.wav
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SR = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../apps/mobile/assets/sounds");
mkdirSync(OUT, { recursive: true });

function wav(name, samples) {
  const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-9);
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((x, i) => buf.writeInt16LE(Math.round((x / peak) * 0.89 * 32767), 44 + i * 2));
  writeFileSync(join(OUT, `${name}.wav`), buf);
  console.log(`${name}.wav  ${(buf.length / 1024).toFixed(0)} KB`);
}

const len = (sec) => new Float64Array(Math.round(sec * SR));
const TAU = Math.PI * 2;

/** A bell: inharmonic partials, each with its own decay, soft attack. */
function bell(out, start, f, amp, decay = 1.2) {
  const partials = [[1, 1, 1], [2.0, 0.45, 0.6], [2.76, 0.25, 0.45], [5.4, 0.08, 0.25]];
  const s0 = Math.round(start * SR);
  for (let i = s0; i < out.length; i++) {
    const t = (i - s0) / SR;
    const attack = Math.min(1, t / 0.006);
    let v = 0;
    for (const [m, a, d] of partials) v += a * Math.sin(TAU * f * m * t) * Math.exp(-t / (decay * d));
    out[i] += amp * attack * v;
  }
}

/** Light room: a few feedback combs, mixed in gently. */
function room(x, mix = 0.25) {
  const y = Float64Array.from(x);
  for (const [ms, g] of [[29.7, 0.6], [37.1, 0.55], [41.1, 0.5], [43.7, 0.45]]) {
    const d = Math.round((ms / 1000) * SR), c = new Float64Array(x.length);
    for (let i = 0; i < x.length; i++) c[i] = x[i] + (i >= d ? g * c[i - d] : 0);
    for (let i = 0; i < x.length; i++) y[i] += (mix / 4) * c[i];
  }
  return y;
}

const fadeOut = (x, sec) => { const n = Math.round(sec * SR); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };

// tap: a tiny glass tick, barely there.
{
  const x = len(0.09);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    x[i] = (Math.sin(TAU * 2400 * t) * 0.6 + Math.sin(TAU * 3700 * t) * 0.3) * Math.exp(-t / 0.012) * Math.min(1, t / 0.001);
  }
  wav("tap", fadeOut(x, 0.02));
}

// select: one soft bell (A5).
{
  const x = len(0.9);
  bell(x, 0, 880, 1, 0.5);
  wav("select", fadeOut(room(x, 0.2), 0.15));
}

// chime: a rising pentatonic arpeggio for reveals (A4 C#5 E5 A5 C#6).
{
  const x = len(2.8);
  [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => bell(x, i * 0.11, f, 0.8 - i * 0.08, 1.1));
  wav("chime", fadeOut(room(x, 0.35), 0.6));
}

// flip: a card turning, a soft filtered swish.
{
  const x = len(0.32);
  let lp = 0, seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
  for (let i = 0; i < x.length; i++) {
    const t = i / x.length;
    const env = Math.sin(Math.PI * Math.min(1, t * 1.4)) ** 2;
    const a = 0.08 + 0.25 * t; // filter opens as the card turns
    lp += a * (rnd() - lp);
    x[i] = lp * env;
  }
  wav("flip", fadeOut(x, 0.05));
}

const noise = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };

// whoosh: moving between pages, a soft airy swell, darker than the card swish.
{
  const x = len(0.42);
  const rnd = noise(11);
  let lp = 0, lp2 = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / x.length;
    const env = Math.sin(Math.PI * t) ** 3;
    const a = 0.03 + 0.12 * Math.sin(Math.PI * t);
    lp += a * (rnd() - lp); lp2 += a * (lp - lp2);
    x[i] = lp2 * env;
  }
  wav("whoosh", fadeOut(x, 0.06));
}

// crack: a fortune cookie snapping, a few dry crisp clicks, then a little bell.
{
  const x = len(1.1);
  const rnd = noise(23);
  [0, 0.018, 0.041, 0.07].forEach((at, k) => {
    const s0 = Math.round(at * SR);
    let hp = 0, prev = 0;
    for (let i = s0; i < Math.min(x.length, s0 + Math.round(0.03 * SR)); i++) {
      const t = (i - s0) / SR;
      const n = rnd();
      hp = 0.7 * (hp + n - prev); prev = n; // brighten: crumbs, not thunder
      x[i] += hp * Math.exp(-t / (0.004 + k * 0.001)) * (1 - k * 0.18);
    }
  });
  bell(x, 0.12, 1318.5, 0.18, 0.6);
  wav("crack", fadeOut(room(x, 0.15), 0.2));
}

// sparkle: a quick glittery run of tiny high bells for reveals.
{
  const x = len(1.4);
  const notes = [1760, 2217.46, 2637.02, 3520, 2959.96, 4186.01];
  notes.forEach((f, i) => bell(x, i * 0.055 + (i % 2) * 0.012, f, 0.35 - i * 0.03, 0.35));
  wav("sparkle", fadeOut(room(x, 0.4), 0.4));
}

// pop: picking an answer or a chip, a soft round bubble that bends upwards.
{
  const x = len(0.12);
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    ph += TAU * (420 + 900 * Math.min(1, t / 0.05)) / SR;
    x[i] = Math.sin(ph) * Math.exp(-t / 0.03) * Math.min(1, t / 0.002);
  }
  wav("pop", fadeOut(x, 0.02));
}

// heart: the match score landing, two warm low beats like a heartbeat.
{
  const x = len(0.9);
  for (const [at, amp] of [[0, 1], [0.2, 0.7]]) {
    const s0 = Math.round(at * SR);
    for (let i = s0; i < x.length; i++) {
      const t = (i - s0) / SR;
      const f = 62 + 40 * Math.exp(-t / 0.03);
      x[i] += amp * Math.sin(TAU * f * t) * Math.exp(-t / 0.09) * Math.min(1, t / 0.004)
        + amp * 0.25 * Math.sin(TAU * f * 2 * t) * Math.exp(-t / 0.05);
    }
  }
  bell(x, 0.05, 659.25, 0.12, 0.8); // a faint shimmer on top so phones can hear it
  wav("heart", fadeOut(x, 0.2));
}

// message: a new chat message, two gentle bells going up a fourth.
{
  const x = len(0.8);
  bell(x, 0, 987.77, 0.6, 0.35);
  bell(x, 0.09, 1318.51, 0.5, 0.45);
  wav("message", fadeOut(room(x, 0.2), 0.2));
}

// oops: something went wrong, two soft notes going down. Never harsh.
{
  const x = len(0.8);
  bell(x, 0, 523.25, 0.6, 0.4);
  bell(x, 0.13, 392, 0.55, 0.5);
  wav("oops", fadeOut(room(x, 0.15), 0.2));
}
