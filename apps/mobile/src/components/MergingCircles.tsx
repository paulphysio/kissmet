// The PRD's "merging circles": two people drift together; the closer the
// match, the more the circles overlap. The score counts up where they meet.
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { Burst, CountUp, useReducedMotion } from "@/components/motion";
import { sfx } from "@/lib/sound";
import { C, F, tint } from "@/lib/theme";

const R = 78;

export function MergingCircles({ a, b, score }: { a: string; b: string; score: number }) {
  const [t] = useState(() => new Animated.Value(0));
  const [breathe] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: reduced ? 1 : 1300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const id = setTimeout(() => loop.start(), 1300);
    // A heartbeat as the circles meet, then sparks when the score lands.
    const beat = setTimeout(() => sfx("heart"), 900);
    const land = setTimeout(() => { setBurst((b) => b + 1); if (score >= 60) sfx("sparkle"); }, 1900);
    return () => { clearTimeout(id); clearTimeout(beat); clearTimeout(land); loop.stop(); };
  }, [t, breathe, score, reduced]);

  // Overlap grows with the score: 10% of a diameter at 0, 70% at 100.
  const overlap = (0.1 + 0.6 * (score / 100)) * R * 2;
  const rest = R - overlap / 2;
  const left = t.interpolate({ inputRange: [0, 1], outputRange: [-(R + 60), -rest] });
  const right = t.interpolate({ inputRange: [0, 1], outputRange: [R + 60, rest] });
  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  const fade = t.interpolate({ inputRange: [0.55, 1], outputRange: [0, 1], extrapolate: "clamp" });
  const pop = t.interpolate({ inputRange: [0.55, 0.85, 1], outputRange: [0.6, 1.12, 1], extrapolate: "clamp" });

  return (
    <View style={s.stage} accessible accessibilityLabel={`${a} and ${b}: ${score} out of 100`}>
      <Animated.View style={[s.circle, s.a, { transform: [{ translateX: left }, { scale }] }]}>
        <Text style={[s.name, { marginRight: overlap / 2 }]} numberOfLines={1}>{a}</Text>
      </Animated.View>
      <Animated.View style={[s.circle, s.b, { transform: [{ translateX: right }, { scale }] }]}>
        <Text style={[s.name, { marginLeft: overlap / 2 }]} numberOfLines={1}>{b}</Text>
      </Animated.View>
      <Burst play={burst} />
      <Animated.View style={[s.score, { opacity: fade, transform: [{ scale: pop }] }]} pointerEvents="none">
        <CountUp to={score} delay={700} duration={1200} style={s.num} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  stage: { height: R * 2 + 24, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  circle: { position: "absolute", width: R * 2, height: R * 2, borderRadius: R, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  a: { backgroundColor: tint(C.rose, 0.42) },
  b: { backgroundColor: tint(C.garnet, 0.55) },
  name: { color: C.ink, fontSize: 15, fontFamily: F.display, maxWidth: R },
  score: { position: "absolute", backgroundColor: C.bg, borderRadius: 32, width: 64, height: 64, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: C.gold },
  num: { color: C.gold, fontSize: 24, fontFamily: F.displayBold },
});
