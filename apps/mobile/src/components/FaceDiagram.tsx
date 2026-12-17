// A simple line-drawn face. The outline follows the chosen face shape, and the
// feature being asked about traces itself in gold.
import Svg, { G, Path } from "react-native-svg";
import { TracedPath } from "@/components/PalmDiagram";
import type { FaceFeatureKey } from "@/lib/face";
import { C, tint } from "@/lib/theme";

export const OUTLINES: Record<string, string> = {
  oval: "M100 25 C150 25 170 75 170 120 C170 175 140 215 100 215 C60 215 30 175 30 120 C30 75 50 25 100 25 Z",
  long: "M100 16 C138 16 155 50 155 110 C155 170 140 224 100 224 C60 224 45 170 45 110 C45 50 62 16 100 16 Z",
  heart: "M100 30 C150 20 176 58 170 104 C164 150 130 200 100 222 C70 200 36 150 30 104 C24 58 50 20 100 30 Z",
  square: "M100 28 C152 28 168 44 168 100 C168 162 160 204 100 210 C40 204 32 162 32 100 C32 44 48 28 100 28 Z",
  round: "M100 30 C156 30 176 76 176 124 C176 180 146 212 100 212 C54 212 24 180 24 124 C24 76 44 30 100 30 Z",
};

const PARTS: Record<Exclude<FaceFeatureKey, "shape">, string[]> = {
  brows: ["M58 92 Q75 81 91 89", "M109 89 Q125 81 142 92"],
  eyes: ["M60 110 Q75 99 90 110 Q75 119 60 110 Z", "M110 110 Q125 99 140 110 Q125 119 110 110 Z"],
  nose: ["M100 112 L95 147 Q100 154 107 149"],
  lips: ["M80 172 Q90 166 100 170 Q110 166 120 172 Q100 188 80 172 Z"],
};
const ORDER = ["brows", "eyes", "nose", "lips"] as const;

export function FaceDiagram({ highlight = "all", shape = "oval", size = 160 }: {
  highlight?: FaceFeatureKey | "all" | null; shape?: string; size?: number;
}) {
  const outline = OUTLINES[shape] ?? OUTLINES.oval;
  const all = highlight === "all";
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 200 240" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={outline} fill={tint(C.emerald, 0.5)} stroke={C.rose} strokeWidth={1.4} />
      <G opacity={0.3}>
        {ORDER.flatMap((k) => PARTS[k].map((d) => <Path key={d} d={d} stroke={C.ink} strokeWidth={1.6} strokeLinecap="round" fill="none" />))}
      </G>
      {(all || highlight === "shape") && <TracedPath key={`o-${shape}-${highlight}`} d={outline} delay={100} len={700} width={2.4} />}
      {ORDER.map((k, i) => (all || highlight === k)
        ? PARTS[k].map((d, j) => <TracedPath key={`${d}-${highlight}`} d={d} delay={(all ? 500 + i * 350 : 150) + j * 120} len={120} width={2.6} />)
        : null)}
    </Svg>
  );
}
