// Phones: the preview is drawn with views and sharing sends the caption text
// through the system share sheet. (The web version, cardImage.web.tsx, makes a
// PNG; an image capture on phones would need react-native-view-shot.)
import type { ReactNode } from "react";
import { Share, StyleSheet, View } from "react-native";
import { Text } from "@/components/text";
import { C, label } from "./theme";
import { caption, SITE, YEAR, type YearCardData } from "./card2027";

export type ShareResult = "shared" | "saved" | "cancelled" | "unavailable" | "failed";
export const VIEW_W = 320;
export const VIEW_H = 400;

function Preview({ d }: { d: YearCardData }) {
  return (
    <View style={s.card}>
      <Text style={s.brand}>A E T H E R</Text>
      <Text style={s.year}>{YEAR}</Text>
      <Text style={s.who}>{(d.name ? `${d.name} · ${d.sign}` : d.sign).toUpperCase()}</Text>
      <Text style={s.title}>{d.title}</Text>
      <Text style={s.line} numberOfLines={3}>{d.line}</Text>
      <View style={s.band}>
        <Text style={s.bandLabel}>PULL BASKET · {d.basket.toUpperCase()}</Text>
        <Text style={s.tickers}>{d.tickers.join("  ·  ")}</Text>
      </View>
      <Text style={s.foot}>{d.number !== undefined ? `Personal year ${d.number} · ` : ""}{SITE}</Text>
    </View>
  );
}

export function useCardImage(d: YearCardData | null): {
  preview: ReactNode; ready: boolean; action: string; share: () => Promise<ShareResult>;
} {
  const share = async (): Promise<ShareResult> => {
    if (!d) return "failed";
    try {
      const r = await Share.share({ message: caption(d) });
      return r.action === Share.dismissedAction ? "cancelled" : "shared";
    } catch {
      return "failed";
    }
  };
  return { preview: d ? <Preview d={d} /> : null, ready: Boolean(d), action: "Share card", share };
}

const s = StyleSheet.create({
  card: { width: VIEW_W, height: VIEW_H, backgroundColor: C.bg, borderColor: C.edge, borderWidth: 1, alignItems: "center", paddingTop: 26 },
  brand: { ...label, color: C.mute },
  year: { color: C.ink, fontSize: 52, fontWeight: "600", marginTop: 34 },
  who: { ...label, color: C.mute, marginTop: 6 },
  title: { color: C.ink, fontSize: 26, fontWeight: "600", marginTop: 40 },
  line: { color: "#d6d6d2", fontSize: 13, lineHeight: 18, textAlign: "center", width: 260, marginTop: 8 },
  band: { position: "absolute", top: 298, left: 36, right: 36, backgroundColor: C.ink, paddingVertical: 8, alignItems: "center", gap: 3 },
  bandLabel: { ...label, fontSize: 8, color: C.onInk },
  tickers: { color: C.onInk, fontSize: 16, fontWeight: "600" },
  foot: { position: "absolute", bottom: 18, color: C.mute, fontSize: 9 },
});
