// Phones (native): the website's 3D pack (Pack3D.web.tsx) inside a web view.
// The flat envelope shows until the scene is ready, and stays if it can't load.
import { useEffect, useRef, useState } from "react";
import type { Sign } from "@kissmet/engine";
import { Envelope } from "@/components/packs";
import { Embed } from "./Embed";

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
  const [ready, setReady] = useState(false);
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; cb.current?.(); };

  // The 3D tear takes about 1.3s and reports back; without the scene, open
  // right away. Either way, never leave the tear hanging.
  useEffect(() => {
    if (!tearing) { done.current = false; return; }
    const id = setTimeout(finish, ready ? 3000 : 350);
    return () => clearTimeout(id);
  }, [tearing, ready]);

  return (
    <Embed
      scene="pack"
      query={{ sign }}
      live={{ glow, shake: Boolean(shake), tearing: Boolean(tearing) }}
      height={height}
      onReady={setReady}
      onMessage={(m) => { if (m.type === "torn") finish(); }}
      fallback={<Envelope sign={sign} w={fallbackW} glow={glow} shake={shake} label="LÌ XÌ · MMXXVII" />}
    />
  );
}
