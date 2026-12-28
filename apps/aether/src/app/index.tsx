// Home: the live orrery, who you are in one line, and the readings as a
// numbered index, like the contents page of an almanac.
import { useMemo, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/text";
import { Button, Corners, Em, FadeIn, H1, Page, Ruler, SOFT, Tag, tick, u, useWide } from "@/components/ui";
import { Orrery } from "@/three/Orrery";
import { higherSelf } from "@/lib/higher";
import { chartOf, useStore } from "@/lib/store";
import { A, C, F, H, label } from "@/lib/theme";

function Entry({ n, tag, title, text, onPress, delay, feature }: { n: string; tag: string; title: string; text: string; onPress: () => void; delay: number; feature?: boolean }) {
  const wide = useWide();
  const [hover] = useState(() => new Animated.Value(0));
  const to = (v: number) => Animated.timing(hover, { toValue: v, duration: 450, easing: SOFT, useNativeDriver: true }).start();
  return (
    <FadeIn delay={delay}>
      <Pressable onPress={() => { tick(); onPress(); }} onHoverIn={() => to(1)} onHoverOut={() => to(0)} onPressIn={() => to(1)} onPressOut={() => to(0)}
        accessibilityRole="link" accessibilityLabel={title} style={[s.entry, wide && s.entryWide]}>
        <Text style={[s.num, feature && { color: A.gold }]}>{n}</Text>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[s.entryTag, feature && { color: A.gold }]}>{tag}</Text>
          <Animated.Text style={[s.entryTitle, wide && { fontSize: feature ? 44 : 34, lineHeight: feature ? 46 : 37 }, { transform: [{ translateX: hover.interpolate({ inputRange: [0, 1], outputRange: [0, 8] }) }] }]}>{title}</Animated.Text>
          <Text style={[u.small, { maxWidth: 520 }]}>{text}</Text>
        </View>
        <Animated.Text style={[s.arrow, { opacity: hover.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }), transform: [{ translateX: hover.interpolate({ inputRange: [0, 1], outputRange: [0, 6] }) }] }]}>→</Animated.Text>
        <Animated.View pointerEvents="none" style={[s.rule, { transform: [{ scaleX: hover }] }]} />
      </Pressable>
    </FadeIn>
  );
}

export default function Home() {
  const { ready, me } = useStore();
  const wide = useWide();
  const hs = useMemo(() => { const c = me && chartOf(me); return c ? higherSelf(c, me!.fullName) : null; }, [me]);

  const hero = (
    <View style={[s.hero, wide && s.heroWide]}>
      <FadeIn delay={80}><Tag>Observatory · Tết MMXXVII</Tag></FadeIn>
      <FadeIn delay={140}>
        <H1 style={wide ? { fontSize: 78, lineHeight: 76, letterSpacing: -1.6 } : { fontSize: 52, lineHeight: 52 }}>Chart your{"\n"}<Em>higher self.</Em></H1>
      </FadeIn>
      <FadeIn delay={200}>
        <Text style={[u.body, { color: C.mute, maxWidth: 420 }]}>
          Astrology and numerology for your soul’s direction, the luckiest days to launch and invest, and the whole course of your life.
        </Text>
      </FadeIn>
      {ready && !me ? (
        <FadeIn delay={260} style={{ alignSelf: "stretch", maxWidth: wide ? 340 : undefined }}><Button onPress={() => router.push("/me")}>Start with your birth details</Button></FadeIn>
      ) : null}
      {hs && me ? (
        <FadeIn delay={260} style={{ alignSelf: "stretch" }}>
          <View style={s.you}>
            <Corners color={A.gold} />
            <Text style={s.youLabel}>{me.name}</Text>
            <Text style={s.youLine}>{hs.headline}</Text>
          </View>
        </FadeIn>
      ) : null}
    </View>
  );

  const sky = <FadeIn delay={300} style={{ flex: 1 }}><Orrery height={wide ? 470 : 330} /></FadeIn>;

  return (
    <Page back={false} title="Aether — cosmic pull" wide={wide}>
      {wide ? <View style={s.cols}><View style={{ flex: 5 }}>{hero}</View><View style={{ flex: 6 }}>{sky}</View></View> : <>{sky}{hero}</>}
      <View style={{ marginTop: wide ? 28 : 18 }}>
        <View style={s.indexHead}>
          <Text style={s.indexLabel}>Index</Text>
          <Text style={s.indexLabel}>05 readings</Text>
        </View>
        <Ruler />
        <Entry feature n="00" delay={340} tag="New · Devnet demo" title="Lì xì stock packs" text="Tear open a 3D lì xì for a surprise stock from your sign’s pool, or send one for Tết. Free practice pulls, no wallet needed." onPress={() => router.push("/packs")} />
        <Entry n="01" delay={380} tag="Free" title="Your 2027 card" text="A line for your year and your sign’s stock basket, on a card to share." onPress={() => router.push("/card")} />
        <Entry n="02" delay={420} tag="Higher self" title="Your soul’s direction" text="North Node, Sun, Moon, Saturn and Jupiter, with your life path and name numbers." onPress={() => router.push(me ? "/higher" : "/me")} />
        <Entry n="03" delay={460} tag="Lucky days" title="When to launch & invest" text="The best and worst days ahead, for your chart and your project’s." onPress={() => router.push(me ? "/lucky" : "/me")} />
        <Entry n="04" delay={500} tag="Life course" title="Childhood to old age" text="Money, love, family, luck, milestones, health, loss and business, stage by stage." onPress={() => router.push(me ? "/life" : "/me")} />
      </View>
      <View style={s.footRow}>
        {me ? <Text style={s.foot} onPress={() => router.push("/me")} accessibilityRole="link">Edit your details</Text> : null}
        <Text style={s.foot} onPress={() => router.push("/about")} accessibilityRole="link">About, privacy and how this works</Text>
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: "row", gap: 40, alignItems: "center", paddingTop: 8 },
  hero: { gap: 18, paddingVertical: 8 },
  heroWide: { gap: 24 },
  you: { borderColor: "rgba(229,83,61,0.35)", borderWidth: 1, borderRadius: 3, padding: 18, gap: 6, backgroundColor: "rgba(12,12,15,0.62)" },
  youLabel: { ...label, color: A.gold },
  youLine: { color: C.ink, fontSize: 17, fontWeight: "500", lineHeight: 25 },
  indexHead: { flexDirection: "row", justifyContent: "space-between", paddingBottom: 8 },
  indexLabel: { ...label, color: C.faint },
  entry: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 20, borderBottomColor: H.line, borderBottomWidth: 1 },
  entryWide: { gap: 36, paddingVertical: 26 },
  num: { color: C.faint, fontFamily: F.mono, fontSize: 12, width: 26, alignSelf: "flex-start", paddingTop: 4 },
  entryTag: { ...label, fontSize: 9.5, color: C.mute },
  entryTitle: { color: C.ink, fontFamily: F.serif, fontSize: 29, lineHeight: 32, letterSpacing: -0.4 },
  arrow: { color: C.ink, fontSize: 22, paddingHorizontal: 4 },
  footRow: { flexDirection: "row", justifyContent: "center", gap: 24, flexWrap: "wrap", paddingTop: 22 },
  foot: { color: C.mute, fontSize: 13, paddingVertical: 6 },
  rule: { position: "absolute", left: 0, right: 0, bottom: -1, height: 1, backgroundColor: A.gold, transformOrigin: "left" } as object,
});
