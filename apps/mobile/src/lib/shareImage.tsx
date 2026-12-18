// Phones: the preview is the card itself; sharing captures it at 1080×1350 and
// opens the system share sheet. The web version is shareImage.web.tsx.
import { useRef, type ReactNode } from "react";
import { PixelRatio } from "react-native";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { ShareCard, type CardRef } from "@/components/ShareCard";
import { CARD_H, CARD_W, type CardData } from "./shareCard";

export type ShareResult = "shared" | "saved" | "cancelled" | "unavailable" | "failed";

export function useShareCard(d: CardData | null): {
  preview: ReactNode; ready: boolean; action: string; share: () => Promise<ShareResult>;
} {
  const ref = useRef<CardRef>(null);
  const share = async (): Promise<ShareResult> => {
    if (!d || !ref.current) return "failed";
    try {
      if (!(await Sharing.isAvailableAsync())) return "unavailable";
      const uri = await captureRef(ref, {
        format: "png", result: "tmpfile",
        // captureRef sizes are in points; divide to get exact pixels.
        width: CARD_W / PixelRatio.get(), height: CARD_H / PixelRatio.get(),
      });
      await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Share your match card" });
      return "shared";
    } catch {
      return "failed";
    }
  };
  return { preview: d ? <ShareCard d={d} ref={ref} /> : null, ready: Boolean(d), action: "Share card", share };
}
