// Phones (native): the breathing orb stands in for the 3D orrery (Orrery.web.tsx).
import { View } from "react-native";
import { Orb } from "@/components/ui";

export function Orrery({ height }: { height: number }) {
  return <View style={{ height, alignItems: "center", justifyContent: "center" }}><Orb size={Math.min(220, height)} /></View>;
}
