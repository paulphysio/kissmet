// Phones (native): the website's live 3D orrery (Orrery.web.tsx) in a web view.
// The breathing orb shows until it is ready, and stays if it can't load.
import { Orb } from "@/components/ui";
import { Embed } from "./Embed";

export function Orrery({ height }: { height: number }) {
  return <Embed scene="orrery" height={height} fallback={<Orb size={Math.min(220, height)} />} />;
}
