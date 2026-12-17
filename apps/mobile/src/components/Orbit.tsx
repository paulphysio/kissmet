// Two bodies circling a shared centre, with a faint orbit ring.
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useReducedMotion } from "@/components/motion";
import { C, tint } from "@/lib/theme";

export function Orbit({ size = 180, speed = 6000 }: { size?: number; speed?: number }) {
  const [spin] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: speed, easing: Easing.linear, useNativeDriver: true }));
    const b = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    a.start(); b.start();
    return () => { a.stop(); b.stop(); };
  }, [spin, pulse, speed, reduced]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const glow = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] });
  const r = size / 2;
  const body = size * 0.2;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.ring, { width: size * 0.78, height: size * 0.78, borderRadius: size }]} />
      <Animated.View style={[s.core, { transform: [{ scale: glow }] }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <View style={[s.body, { width: body, height: body, borderRadius: body, left: r - body / 2 - size * 0.39, top: r - body / 2, backgroundColor: C.rose, shadowColor: C.rose }]} />
        <View style={[s.body, { width: body * 0.8, height: body * 0.8, borderRadius: body, left: r - body * 0.4 + size * 0.39, top: r - body * 0.4, backgroundColor: C.garnet, shadowColor: C.garnet }]} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  ring: { position: "absolute", borderWidth: 1, borderColor: tint(C.rose, 0.4), borderStyle: "dashed" },
  core: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.gold },
  body: { position: "absolute", shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
});
