// Phones (native): the flat pack. The 3D one is web-only (Pack3D.web.tsx).
import { useEffect, useRef } from "react";
import { View } from "react-native";
import type { Sign } from "@kissmet/engine";
import { Envelope } from "@/components/packs";

export interface Pack3DProps {
  sign: Sign;
  height: number;
  glow?: string;
  shake?: boolean;
  tearing?: boolean;
  onTorn?: () => void;
  fallbackW?: number;
}

export function Pack3D({ sign, height, glow, shake, tearing, onTorn, fallbackW = 180 }: Pack3DProps) {
  const cb = useRef(onTorn);
  useEffect(() => { cb.current = onTorn; });
  useEffect(() => {
    if (!tearing) return;
    const id = setTimeout(() => cb.current?.(), 350);
    return () => clearTimeout(id);
  }, [tearing]);
  return <View style={{ height, alignItems: "center", justifyContent: "center" }}><Envelope sign={sign} w={fallbackW} glow={glow} shake={shake} label="LÌ XÌ · MMXXVII" /></View>;
}
