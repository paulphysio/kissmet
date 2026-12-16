// A tarot card that turns over in 3D. Controlled: flip it by setting `up`.
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "@/components/motion";
import { Rosette } from "@/components/Ornament";
import { sfx } from "@/lib/sound";
import { C, F } from "@/lib/theme";
import type { Card } from "@/lib/tarot";

export function TarotCard({ card, up, reversed = false, width = 120, onPress, label }: {
  card: Card; up: boolean; reversed?: boolean; width?: number;
  onPress?: () => void; label?: string;
}) {
  const [flip] = useState(() => new Animated.Value(up ? 1 : 0));
  const [press] = useState(() => new Animated.Value(1));
  const reduced = useReducedMotion();

  useEffect(() => {
    Animated.timing(flip, {
      toValue: up ? 1 : 0, duration: reduced ? 1 : 820,
      easing: Easing.out(Easing.back(1.3)), useNativeDriver: true,
    }).start();
  }, [flip, up, reduced]);
  // Sound only when the card turns face up, not when motion settings load.
  useEffect(() => { if (up) sfx("flip"); }, [up]);

  const height = Math.round(width * 1.58);
  const backRot = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["0deg", "90deg", "90deg"] });
  const faceRot = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-90deg", "-90deg", "0deg"] });
  // A little lift as it turns.
  const lift = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.08, 1] });
  const k = width / 120;
  const box = { width, height, borderRadius: 10 * k };
  const pressTo = (v: number) => Animated.spring(press, { toValue: v, speed: 40, bounciness: 8, useNativeDriver: true }).start();

  return (
    <Pressable
      disabled={!onPress || up}
      onPress={onPress}
      onPressIn={() => pressTo(0.95)}
      onPressOut={() => pressTo(1)}
      accessibilityRole={onPress && !up ? "button" : undefined}
      accessibilityLabel={up ? `${card.name}${reversed ? ", reversed" : ""}` : label ?? "Face-down card. Tap to turn it."}
    >
      <Animated.View style={{ width, height, transform: [{ scale: press }, { scale: lift }] }}>
        <Animated.View style={[s.card, s.back, box, { transform: [{ perspective: 800 }, { rotateY: backRot }] }]}>
          <View style={[s.backInner, { borderRadius: 7 * k }]}>
            <Rosette size={width * 0.75} opacity={0.8} />
          </View>
        </Animated.View>
        <Animated.View style={[s.card, box, { transform: [{ perspective: 800 }, { rotateY: faceRot }] }]}>
          <View style={[s.face, { paddingVertical: 12 * k }, reversed && { transform: [{ rotate: "180deg" }] }]}>
            <Text style={[s.n, { fontSize: 12 * k }]}>{card.n}</Text>
            <Text style={[s.glyph, { fontSize: 44 * k }]}>{card.glyph}</Text>
            <Text style={[s.name, { fontSize: 11.5 * k }]} numberOfLines={2}>{card.name}</Text>
          </View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { position: "absolute", top: 0, left: 0, borderWidth: 1.5, borderColor: C.rose, backgroundColor: "#100e15", backfaceVisibility: "hidden", overflow: "hidden" },
  back: { backgroundColor: C.blue, padding: 5 },
  backInner: { flex: 1, borderWidth: 1, borderColor: "rgba(240,213,149,0.35)", alignItems: "center", justifyContent: "center" },
  face: { flex: 1, alignItems: "center", justifyContent: "space-between" },
  n: { color: C.rose, fontFamily: F.display },
  glyph: { color: C.gold },
  name: { color: C.ink, fontFamily: F.display, textAlign: "center", paddingHorizontal: 6 },
});
