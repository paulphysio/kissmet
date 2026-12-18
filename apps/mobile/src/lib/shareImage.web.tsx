// Web: draws the card on a canvas as soon as the page opens, so the share
// sheet can open straight from the tap (Safari only allows it right after a
// tap). Shares the PNG where the browser can share files, otherwise downloads it.
import { useEffect, useState, type ReactNode } from "react";
import { Image, View } from "react-native";
import { Asset } from "expo-asset";
import { CARD_VIEW_H, CARD_VIEW_W } from "@/components/ShareCard";
import { C, F, tint } from "./theme";
import { CARD_H, CARD_W, caption, fileName, SITE, wrap, type CardData } from "./shareCard";

export type ShareResult = "shared" | "saved" | "cancelled" | "unavailable" | "failed";

const GRAIN = require("../../assets/images/grain.png");
const SANS = `-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
const font = (px: number, family: string) => `${px}px "${family}", Georgia, serif`;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((ok, fail) => {
    const img = new window.Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });
}

async function drawCard(d: CardData): Promise<Blob> {
  // The app's fonts are already registered by expo-font; make sure they're loaded.
  await Promise.all([F.display, F.displayBold, F.serif].map((f) => document.fonts.load(font(40, f)).catch(() => [])));
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");

  // Ground, glows and grain.
  g.fillStyle = C.bg;
  g.fillRect(0, 0, CARD_W, CARD_H);
  const glow = (x: number, y: number, r: number, color: string, a: number) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, tint(color, a));
    grad.addColorStop(1, tint(C.bg, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, CARD_W, CARD_H);
  };
  glow(540, 270, 900, C.emerald, 0.8);
  glow(1080, 1350, 950, C.garnet, 0.35);
  try {
    const grain = await loadImage(Asset.fromModule(GRAIN).uri);
    const pattern = g.createPattern(grain, "repeat");
    if (pattern) { g.globalAlpha = 0.8; g.fillStyle = pattern; g.fillRect(0, 0, CARD_W, CARD_H); g.globalAlpha = 1; }
  } catch { /* the card still works without grain */ }

  // Frame.
  g.strokeStyle = tint(C.rose, 0.5);
  g.lineWidth = 3;
  g.beginPath();
  // roundRect is Safari 16+; older browsers get square corners.
  if (typeof g.roundRect === "function") g.roundRect(39, 39, CARD_W - 78, CARD_H - 78, 42);
  else g.rect(39, 39, CARD_W - 78, CARD_H - 78);
  g.stroke();

  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillStyle = C.gold;
  g.font = font(39, F.displayBold);
  g.fillText("K I S S M E T", 540, 102);

  // Two circles, names and the score.
  const cy = 426;
  g.fillStyle = tint(C.rose, 0.42);
  g.beginPath(); g.arc(402, cy, 231, 0, Math.PI * 2); g.fill();
  g.fillStyle = tint(C.garnet, 0.55);
  g.beginPath(); g.arc(678, cy, 231, 0, Math.PI * 2); g.fill();
  g.textBaseline = "middle";
  g.fillStyle = C.ink;
  g.font = font(42, F.display);
  const fit = (s: string) => wrap(s, 210, (t) => g.measureText(t).width, 1)[0];
  g.fillText(fit(d.A), 300, cy);
  g.fillText(fit(d.B), 780, cy);
  g.fillStyle = C.bg;
  g.beginPath(); g.arc(540, cy, 105, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.gold;
  g.lineWidth = 6;
  g.stroke();
  g.fillStyle = C.gold;
  g.font = font(102, F.displayBold);
  g.fillText(String(d.score), 540, cy + 6);

  // Verdict and the blunt line.
  g.textBaseline = "top";
  g.font = font(72, F.displayBold);
  g.fillText(d.verdict, 540, 717);
  g.fillStyle = C.ink;
  g.font = font(46, F.serif);
  wrap(d.line, 900, (t) => g.measureText(t).width).forEach((l, i) => g.fillText(l, 540, 837 + i * 60));

  // Best three readings.
  d.stats.forEach((x, i) => {
    const cx = 240 + i * 300;
    g.fillStyle = C.gold;
    g.font = font(60, F.displayBold);
    g.fillText(String(x.value), cx, 1050);
    g.fillStyle = C.mute;
    g.font = `30px ${SANS}`;
    g.fillText(x.label, cx, 1124);
  });

  g.fillStyle = C.mute;
  g.font = `33px ${SANS}`;
  g.fillText(`Read yours at ${SITE}`, 540, 1232);

  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("no image"))), "image/png"));
}

export function useShareCard(d: CardData | null): {
  preview: ReactNode; ready: boolean; action: string; share: () => Promise<ShareResult>;
} {
  const [png, setPng] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!d) return;
    let alive = true;
    let url: string | undefined;
    drawCard(d)
      .then((blob) => { if (!alive) return; url = URL.createObjectURL(blob); setPng({ blob, url }); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [d]);

  const file = png && d ? new File([png.blob], fileName(d), { type: "image/png" }) : null;
  const canShareFile = Boolean(file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }));

  const share = async (): Promise<ShareResult> => {
    if (!png || !d || !file) return "failed";
    if (canShareFile) {
      try {
        await navigator.share({ files: [file], text: caption(d) });
        return "shared";
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return "cancelled";
        // Anything else: fall through to saving the image.
      }
    }
    const a = document.createElement("a");
    a.href = png.url;
    a.download = fileName(d);
    document.body.appendChild(a);
    a.click();
    a.remove();
    return "saved";
  };

  const box = { width: CARD_VIEW_W, height: CARD_VIEW_H };
  const preview = png
    ? <Image source={{ uri: png.url }} style={box} accessibilityLabel={d ? caption(d) : undefined} />
    : <View style={[box, { backgroundColor: failed ? C.card : C.bg }]} />;
  return { preview, ready: Boolean(png), action: canShareFile ? "Share card" : "Save image", share };
}
