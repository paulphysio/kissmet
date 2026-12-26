// Web: draw the 2027 card on a canvas as soon as the page opens, so the share
// sheet can open straight from the tap (Safari only allows that right after a
// tap). Shares the PNG where the browser can share files, otherwise downloads it.
import { useEffect, useState, type ReactNode } from "react";
import { Image, View } from "react-native";
import { C } from "./theme";
import { CARD_H, CARD_W, caption, fileName, SITE, wrap, YEAR, type YearCardData } from "./card2027";

export type ShareResult = "shared" | "saved" | "cancelled" | "unavailable" | "failed";
export const VIEW_W = 320;
export const VIEW_H = 400;

const SANS = `-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
const f = (px: number, weight = 400) => `${weight} ${px}px ${SANS}`;

/** Letter-spaced text, centred on x (canvas letterSpacing isn't in every Safari). */
function spaced(g: CanvasRenderingContext2D, s: string, x: number, y: number, gap: number) {
  const widths = [...s].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (s.length - 1);
  let cx = x - total / 2;
  const align = g.textAlign;
  g.textAlign = "left";
  [...s].forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + gap; });
  g.textAlign = align;
}

export async function drawCard(d: YearCardData): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");

  g.fillStyle = C.bg;
  g.fillRect(0, 0, CARD_W, CARD_H);

  // The orb: a soft white glow behind the year.
  const glow = g.createRadialGradient(540, 360, 0, 540, 360, 330);
  glow.addColorStop(0, "rgba(244,244,242,0.34)");
  glow.addColorStop(0.55, "rgba(244,244,242,0.08)");
  glow.addColorStop(1, "rgba(244,244,242,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, CARD_W, CARD_H);
  g.strokeStyle = "rgba(244,244,242,0.45)";
  g.lineWidth = 2;
  g.beginPath(); g.arc(540, 360, 200, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(244,244,242,0.18)";
  g.beginPath(); g.arc(540, 360, 262, 0, Math.PI * 2); g.stroke();

  // Frame.
  g.strokeStyle = C.edge;
  g.lineWidth = 3;
  g.strokeRect(42, 42, CARD_W - 84, CARD_H - 84);

  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillStyle = C.mute;
  g.font = f(30, 700);
  spaced(g, "AETHER", 540, 62, 14);

  g.textBaseline = "middle";
  g.fillStyle = C.ink;
  g.font = f(170, 800);
  g.fillText(String(YEAR), 540, 350);
  g.fillStyle = C.mute;
  g.font = f(30, 700);
  spaced(g, d.name ? `${d.name.toUpperCase()} · ${d.sign.toUpperCase()}` : d.sign.toUpperCase(), 540, 470, 6);

  // Title and line.
  g.textBaseline = "top";
  g.fillStyle = C.ink;
  g.font = f(84, 800);
  g.fillText(d.title, 540, 700);
  g.fillStyle = "#d6d6d2";
  g.font = f(42);
  wrap(d.line, 860, (t) => g.measureText(t).width, 3).forEach((l, i) => g.fillText(l, 540, 812 + i * 56));

  // Pull basket: a white band.
  g.fillStyle = C.ink;
  g.fillRect(120, 1010, 840, 150);
  g.fillStyle = C.onInk;
  g.font = f(24, 800);
  spaced(g, `PULL BASKET · ${d.basket.toUpperCase()}`, 540, 1036, 4);
  g.font = f(52, 800);
  g.fillText(d.tickers.join("   ·   "), 540, 1080);

  g.fillStyle = C.mute;
  g.font = f(28);
  const num = d.number !== undefined ? `Personal year ${d.number}${d.numberName ? `, ${d.numberName.toLowerCase()}` : ""}  ·  ` : "";
  g.fillText(`${num}Get yours at ${SITE}`, 540, 1196);
  g.fillStyle = C.faint;
  g.font = f(22);
  g.fillText("For fun. Not financial advice.", 540, 1244);

  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("no image"))), "image/png"));
}

export function useCardImage(d: YearCardData | null): {
  preview: ReactNode; ready: boolean; action: string; share: () => Promise<ShareResult>;
} {
  const [png, setPng] = useState<{ blob: Blob; url: string; for: YearCardData } | null>(null);
  const [failed, setFailed] = useState<YearCardData | null>(null);

  useEffect(() => {
    if (!d) return;
    let alive = true;
    let url: string | undefined;
    drawCard(d)
      .then((blob) => { if (!alive) return; url = URL.createObjectURL(blob); setPng({ blob, url, for: d }); })
      .catch(() => { if (alive) setFailed(d); });
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [d]);

  const cur = png && png.for === d ? png : null;
  const file = cur && d ? new File([cur.blob], fileName(d), { type: "image/png" }) : null;
  const canShareFile = Boolean(file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }));

  const share = async (): Promise<ShareResult> => {
    if (!cur || !d || !file) return "failed";
    if (canShareFile) {
      try {
        await navigator.share({ files: [file], text: caption(d) });
        return "shared";
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return "cancelled";
      }
    }
    const a = document.createElement("a");
    a.href = cur.url;
    a.download = fileName(d);
    document.body.appendChild(a);
    a.click();
    a.remove();
    return "saved";
  };

  const box = { width: VIEW_W, height: VIEW_H };
  const preview = cur
    ? <Image source={{ uri: cur.url }} style={box} accessibilityLabel={d ? caption(d) : undefined} />
    : <View style={[box, { backgroundColor: failed === d ? C.card : C.bg }]} />;
  return { preview, ready: Boolean(cur), action: canShareFile ? "Share card" : "Save image", share };
}
