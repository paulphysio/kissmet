// One 3D scene on a see-through page, for the Android/iOS app to show inside a
// web view (see three/Embed.tsx). The app loads /embed?scene=pack&sign=Leo,
// sends prop changes with window.__aether({...}), and hears back "ready" and
// "torn" through window.ReactNativeWebView. On phones' native builds this route
// is never visited.
import { useEffect, useState } from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SIGNS, type Sign } from "@kissmet/engine";
import type { Rarity } from "@/lib/gacha";
import { Orrery } from "@/three/Orrery";
import { Pack3D } from "@/three/Pack3D";
import { Relic3D } from "@/three/Relic3D";
import { Sky } from "@/three/Sky";

type Live = { glow?: string; shake?: boolean; tearing?: boolean };
const RARITIES: Rarity[] = ["Common", "Rare", "Epic", "Legend"];

const tell = (msg: object) => {
  const rn = (globalThis as { ReactNativeWebView?: { postMessage(s: string): void } }).ReactNativeWebView;
  rn?.postMessage(JSON.stringify(msg));
};

export default function Embed() {
  const q = useLocalSearchParams<{ scene?: string; sign?: string; seed?: string; rarity?: string; glow?: string; shake?: string }>();
  const { height } = useWindowDimensions();
  const [live, setLive] = useState<Live>({ glow: q.glow, shake: q.shake === "1" });

  useEffect(() => {
    if (Platform.OS !== "web") return;
    for (const el of [document.documentElement, document.body, document.getElementById("root")]) if (el) el.style.background = "transparent";
    const w = window as unknown as { __aether?: (p: Live) => void };
    w.__aether = (p) => setLive((x) => ({ ...x, ...p }));
    tell({ type: "ready" });
    return () => { delete w.__aether; };
  }, []);

  const sign = (SIGNS as readonly string[]).includes(q.sign ?? "") ? (q.sign as Sign) : "Aries";
  const rarity = RARITIES.includes(q.rarity as Rarity) ? (q.rarity as Rarity) : "Common";
  let scene: React.ReactNode = null;
  if (q.scene === "pack") scene = <Pack3D sign={sign} height={height} glow={live.glow} shake={live.shake} tearing={live.tearing} onTorn={() => tell({ type: "torn" })} />;
  else if (q.scene === "relic") scene = <Relic3D seed={q.seed ?? "0"} rarity={rarity} height={height} />;
  else if (q.scene === "orrery") scene = <Orrery height={height} />;
  else if (q.scene === "sky") scene = <Sky />;
  return <View style={{ flex: 1, backgroundColor: "transparent", justifyContent: "center" }}>{scene}</View>;
}
