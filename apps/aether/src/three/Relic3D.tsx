// Phones (native): the website's generated 3D relic (Relic3D.web.tsx) in a web view.
import type { Rarity } from "@/lib/gacha";
import { Embed } from "./Embed";

export function Relic3D({ seed, rarity, height }: { seed: string; rarity: Rarity; height: number }) {
  return <Embed scene="relic" query={{ seed, rarity }} height={height} />;
}
