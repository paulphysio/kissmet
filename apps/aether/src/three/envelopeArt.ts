// Artwork for the 3D lì xì, drawn in code like banknote printing: a guilloche
// rosette engraved into red lacquer, gold-foil frame and flap, microtext round
// the border. Three canvases with the same drawing: colour, roughness/metalness
// (so foil shines and engraving glints differently) and a bump map for relief.
import type { Sign } from "@kissmet/engine";
import { rng } from "./stage";

export const ART_W = 1024;
export const ART_H = 1454; // 1.42 : 1, the pack's proportions
export const SEAL_Y = 0.36; // seal centre, as a share of the height from the top

type Mode = "color" | "orm" | "bump";

const FOIL = { color: "#DDB972", orm: "rgb(0,70,255)", bump: "rgb(214,214,214)" };
const LINE = { color: "rgba(255,150,135,0.13)", orm: "rgb(0,78,0)", bump: "rgb(104,104,104)" };
const BASE_ORM = "rgb(0,112,0)";

const SERIF = "'Instrument Serif', Georgia, serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

export async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`italic 120px ${SERIF}`),
      document.fonts.load(`20px ${MONO}`),
    ]);
  } catch { /* fall back to system fonts */ }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function microLine(g: CanvasRenderingContext2D, text: string, x0: number, y: number, len: number) {
  g.save();
  g.font = `600 10px ${MONO}`;
  g.textBaseline = "middle";
  let x = x0;
  const step = g.measureText(text).width;
  while (x < x0 + len - step) { g.fillText(text, x, y); x += step; }
  g.restore();
}

function draw(g: CanvasRenderingContext2D, mode: Mode, sign: Sign) {
  const W = ART_W, H = ART_H;
  const cx = W / 2, cy = H * SEAL_Y;
  const m = 58;

  // Base.
  if (mode === "color") {
    const grd = g.createLinearGradient(0, 0, W, H);
    grd.addColorStop(0, "#8E1526");
    grd.addColorStop(0.55, "#5A0C18");
    grd.addColorStop(1, "#33060E");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    const hl = g.createRadialGradient(cx, cy, 40, cx, cy, W * 0.9);
    hl.addColorStop(0, "rgba(255,90,80,0.16)");
    hl.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = hl;
    g.fillRect(0, 0, W, H);
    // Fine speckle, like real lacquer.
    const r = rng(7);
    g.fillStyle = "rgba(0,0,0,0.18)";
    for (let i = 0; i < 9000; i++) g.fillRect(r() * W, r() * H, 1, 1);
  } else {
    g.fillStyle = mode === "orm" ? BASE_ORM : "rgb(128,128,128)";
    g.fillRect(0, 0, W, H);
  }

  // Guilloche rosette round the seal, clipped to the inner frame.
  g.save();
  roundRect(g, m + 22, m + 22, W - 2 * (m + 22), H - 2 * (m + 22), 40);
  g.clip();
  g.strokeStyle = LINE[mode];
  g.lineWidth = 1.6;
  for (let k = 0; k < 26; k++) {
    const R = 196 + k * 27;
    const n = 18 + (k % 4) * 6;
    const amp = 7 + (k % 3) * 3;
    g.beginPath();
    for (let i = 0; i <= 720; i++) {
      const t = (i / 720) * Math.PI * 2;
      const rr = R + amp * Math.sin(n * t + k * 0.9) + amp * 0.5 * Math.sin((n / 2) * t - k);
      const x = cx + rr * Math.cos(t), y = cy + rr * Math.sin(t);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // Wave bands along the bottom, like the edge of a note.
  for (let k = 0; k < 9; k++) {
    g.beginPath();
    const y0 = H - m - 70 - k * 9;
    for (let x = m; x <= W - m; x += 4) {
      const y = y0 + 6 * Math.sin(x / 23 + k * 0.8);
      if (x === m) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();

  // Foil: double frame, microtext between, the flap and the seal ring.
  g.strokeStyle = FOIL[mode];
  g.fillStyle = FOIL[mode];
  g.lineWidth = 5;
  roundRect(g, m, m, W - 2 * m, H - 2 * m, 52);
  g.stroke();
  g.lineWidth = 1.6;
  roundRect(g, m + 22, m + 22, W - 2 * (m + 22), H - 2 * (m + 22), 40);
  g.stroke();

  const micro = "AETHER · LÌ XÌ · TẾT MMXXVII · ";
  microLine(g, micro, m + 60, m + 11, W - 2 * m - 120);
  microLine(g, micro, m + 60, H - m - 11, W - 2 * m - 120);
  for (const side of [0, 1]) {
    g.save();
    g.translate(side ? W - m - 11 : m + 11, side ? m + 60 : H - m - 60);
    g.rotate(side ? Math.PI / 2 : -Math.PI / 2);
    microLine(g, micro, 0, 0, H - 2 * m - 120);
    g.restore();
  }

  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(m + 22, m + 60);
  g.quadraticCurveTo(cx, cy * 1.62, W - m - 22, m + 60);
  g.stroke();

  g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, 178, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.2;
  g.beginPath(); g.arc(cx, cy, 192, 0, Math.PI * 2); g.stroke();
  // Degree ticks round the seal, an instrument dial.
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r0 = 196, r1 = i % 6 === 0 ? 214 : 204;
    g.lineWidth = i % 6 === 0 ? 2 : 1;
    g.beginPath();
    g.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
    g.lineTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
    g.stroke();
  }

  // Lettering.
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `italic 128px ${SERIF}`;
  g.fillText("Lì xì", cx, H - 230);
  g.font = `500 22px ${MONO}`;
  (g as unknown as { letterSpacing: string }).letterSpacing = "7px";
  g.fillText(`${sign.toUpperCase()} EDITION · MMXXVII`, cx, H - 178);
  (g as unknown as { letterSpacing: string }).letterSpacing = "0px";
}

export function envelopeCanvases(sign: Sign) {
  const make = (mode: Mode) => {
    const c = document.createElement("canvas");
    c.width = ART_W;
    c.height = ART_H;
    draw(c.getContext("2d")!, mode, sign);
    return c;
  };
  return { color: make("color"), orm: make("orm"), bump: make("bump") };
}

/** The face of the gold seal: the sign's glyph struck into the metal, with a beaded rim. */
export function sealCanvases(glyph: string) {
  const make = (bump: boolean) => {
    const S = 512, c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d")!;
    const base = bump ? "rgb(150,150,150)" : "#D7B26B";
    const low = bump ? "rgb(70,70,70)" : "#9C7A3C";
    const high = bump ? "rgb(230,230,230)" : "#F3DBA4";
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    if (!bump) {
      const grd = g.createRadialGradient(S * 0.35, S * 0.3, 10, S / 2, S / 2, S * 0.6);
      grd.addColorStop(0, "rgba(255,240,200,0.5)");
      grd.addColorStop(1, "rgba(80,50,10,0.25)");
      g.fillStyle = grd;
      g.fillRect(0, 0, S, S);
    }
    // Beaded rim.
    g.fillStyle = high;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      g.beginPath();
      g.arc(S / 2 + 222 * Math.cos(a), S / 2 + 222 * Math.sin(a), 6, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = low;
    g.lineWidth = 4;
    g.beginPath(); g.arc(S / 2, S / 2, 200, 0, Math.PI * 2); g.stroke();
    // Microtext ring.
    g.fillStyle = low;
    g.font = `600 17px ${MONO}`;
    g.textAlign = "center";
    const ring = "· AETHER · COSMIC PULL · VRF SEALED ";
    for (let i = 0; i < ring.length * 2; i++) {
      const ch = ring[i % ring.length];
      const a = (i / (ring.length * 2)) * Math.PI * 2;
      g.save();
      g.translate(S / 2 + 178 * Math.cos(a - Math.PI / 2), S / 2 + 178 * Math.sin(a - Math.PI / 2));
      g.rotate(a);
      g.fillText(ch, 0, 6);
      g.restore();
    }
    // The glyph, struck in.
    g.fillStyle = low;
    g.font = `250px ${SERIF}`;
    g.textBaseline = "middle";
    g.fillText(glyph, S / 2, S / 2 + 12);
    return c;
  };
  return { color: make(false), bump: make(true) };
}
