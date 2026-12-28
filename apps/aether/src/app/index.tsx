// Home: the orb, who you are in one line, and the readings. On wide screens the
// hero sits on the left and the tiles in a grid on the right.
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/text";
import { Button, Em, FadeIn, H1, Orb, Page, Tag, Tile, u, useWide } from "@/components/ui";
import { higherSelf } from "@/lib/higher";
import { chartOf, useStore } from "@/lib/store";
import { A, C, H, label } from "@/lib/theme";

export default function Home() {
  const { ready, me } = useStore();
  const wide = useWide();
  const hs = useMemo(() => { const c = me && chartOf(me); return c ? higherSelf(c, me!.fullName) : null; }, [me]);

  const hero = (
    <View style={[s.hero, wide && s.heroWide]}>
      <FadeIn><Orb size={wide ? 170 : 150} /></FadeIn>
      <FadeIn delay={80}><Tag>Spiritual tech</Tag></FadeIn>
      <FadeIn delay={140}>
        <H1 style={[{ textAlign: wide ? "left" : "center" }, wide && { fontSize: 60, lineHeight: 62 }]}>Chart your{"\n"}<Em>higher self.</Em></H1>
      </FadeIn>
      <FadeIn delay={200}>
        <Text style={[u.body, { textAlign: wide ? "left" : "center", color: C.mute, maxWidth: 440 }]}>
          Astrology and numerology for your soul’s direction, the luckiest days to launch and invest, and the whole course of your life.
        </Text>
      </FadeIn>
      {ready && !me ? (
        <FadeIn delay={260} style={{ alignSelf: "stretch", maxWidth: wide ? 360 : undefined }}><Button onPress={() => router.push("/me")}>Start with your birth details</Button></FadeIn>
      ) : null}
      {hs && me ? (
        <FadeIn delay={260} style={{ alignSelf: "stretch" }}>
          <View style={s.you}>
            <Text style={s.youLabel}>{me.name}</Text>
            <Text style={s.youLine}>{hs.headline}</Text>
          </View>
        </FadeIn>
      ) : null}
    </View>
  );

  const tiles = (
    <View style={[s.tiles, wide && s.tilesWide]}>
      <View style={wide ? s.full : null}>
        <Tile accent delay={280} tag="New · Devnet demo" title="Lì xì stock packs" text="Pull a surprise stock from your sign’s pack, or gift one for Tết. Free practice pulls, no wallet needed." onPress={() => router.push("/packs")} />
      </View>
      <View style={wide ? s.half : null}><Tile delay={320} tag="New · Free" title="Your 2027 card" text="A line for your year and your sign’s stock basket, on a card to share." onPress={() => router.push("/card")} /></View>
      <View style={wide ? s.half : null}><Tile delay={360} tag="01 · Higher self" title="Your soul’s direction" text="North Node, Sun, Moon, Saturn and Jupiter, with your life path and name numbers." onPress={() => router.push(me ? "/higher" : "/me")} /></View>
      <View style={wide ? s.half : null}><Tile delay={400} tag="02 · Lucky days" title="When to launch & invest" text="The best and worst days ahead, for your chart and your project’s." onPress={() => router.push(me ? "/lucky" : "/me")} /></View>
      <View style={wide ? s.half : null}><Tile delay={440} tag="03 · Life course" title="Childhood to old age" text="Money, love, family, luck, milestones, health, loss and business, stage by stage." onPress={() => router.push(me ? "/life" : "/me")} /></View>
    </View>
  );

  return (
    <Page back={false} title="Aether" wide={wide}>
      {wide ? <View style={s.cols}><View style={{ flex: 5 }}>{hero}</View><View style={{ flex: 7 }}>{tiles}</View></View> : <>{hero}{tiles}</>}
      <View style={s.footRow}>
        {me ? <Text style={s.foot} onPress={() => router.push("/me")} accessibilityRole="link">Edit your details</Text> : null}
        <Text style={s.foot} onPress={() => router.push("/about")} accessibilityRole="link">About, privacy and how this works</Text>
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: "row", gap: 56, alignItems: "flex-start", paddingTop: 24 },
  hero: { alignItems: "center", gap: 18, paddingVertical: 12 },
  heroWide: { alignItems: "flex-start", gap: 22, paddingTop: 8 },
  tiles: { gap: 12 },
  tilesWide: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  full: { width: "100%" },
  half: { width: "48.7%" },
  you: { borderColor: "rgba(212,180,122,0.3)", borderWidth: 1, borderRadius: 18, padding: 18, gap: 6, backgroundColor: "rgba(212,180,122,0.04)" },
  youLabel: { ...label, color: A.gold },
  youLine: { color: C.ink, fontSize: 17, fontWeight: "500", lineHeight: 25 },
  footRow: { flexDirection: "row", justifyContent: "center", gap: 24, flexWrap: "wrap", paddingTop: 18, borderTopColor: H.line, borderTopWidth: 1, marginTop: 10 },
  foot: { color: C.mute, fontSize: 13, paddingVertical: 6 },
});
