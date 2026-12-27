// Home: the orb, who you are in one line, and the three readings.
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Button, FadeIn, H1, Orb, Page, Tag, Tile, u } from "@/components/ui";
import { higherSelf } from "@/lib/higher";
import { chartOf, useStore } from "@/lib/store";
import { C, label } from "@/lib/theme";

export default function Home() {
  const { ready, me } = useStore();
  const hs = useMemo(() => { const c = me && chartOf(me); return c ? higherSelf(c, me!.fullName) : null; }, [me]);

  return (
    <Page back={false} title="Aether">
      <View style={s.hero}>
        <FadeIn><Orb size={150} /></FadeIn>
        <FadeIn delay={80}><Tag>Spiritual tech</Tag></FadeIn>
        <FadeIn delay={140}><H1 style={{ textAlign: "center" }}>Chart your{"\n"}higher self.</H1></FadeIn>
        <FadeIn delay={200}>
          <Text style={[u.body, { textAlign: "center", color: C.mute }]}>
            Astrology and numerology for your soul’s direction, the luckiest days to launch and invest, and the whole course of your life.
          </Text>
        </FadeIn>
      </View>

      {ready && !me ? (
        <FadeIn delay={260}><Button onPress={() => router.push("/me")}>Start with your birth details</Button></FadeIn>
      ) : null}

      {hs && me ? (
        <FadeIn delay={260}>
          <View style={s.you}>
            <Text style={s.youLabel}>{me.name}</Text>
            <Text style={s.youLine}>{hs.headline}</Text>
          </View>
        </FadeIn>
      ) : null}

      <Tile delay={280} tag="New · Devnet demo" title="Lì xì stock packs" text="Pull a surprise stock from your sign’s pack, or gift one for Tết. Free practice pulls, no wallet needed." onPress={() => router.push("/packs")} />
      <Tile delay={300} tag="New · Free" title="Your 2027 card" text="A line for your year and your sign's stock basket, on a card to share." onPress={() => router.push("/card")} />
      <Tile delay={320} tag="01 · Higher self" title="Your soul's direction" text="North Node, Sun, Moon, Saturn and Jupiter, with your life path and name numbers." onPress={() => router.push(me ? "/higher" : "/me")} />
      <Tile delay={380} tag="02 · Lucky days" title="When to launch & invest" text="For founders, projects and investors: the best and worst days ahead, for your chart and your project's." onPress={() => router.push(me ? "/lucky" : "/me")} />
      <Tile delay={440} tag="03 · Life course" title="Childhood to old age" text="Money, love, family, luck, milestones, health, loss and business, stage by stage." onPress={() => router.push(me ? "/life" : "/me")} />

      {me ? <FadeIn delay={500}><Button ghost onPress={() => router.push("/me")}>Edit your details</Button></FadeIn> : null}
      <FadeIn delay={540}>
        <Text style={s.foot} onPress={() => router.push("/about")} accessibilityRole="link">About, privacy and how this works</Text>
      </FadeIn>
    </Page>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: "center", gap: 14, paddingVertical: 10 },
  you: { borderColor: C.ink, borderWidth: 1, padding: 16, gap: 6 },
  youLabel: { ...label, color: C.mute },
  youLine: { color: C.ink, fontSize: 18, fontWeight: "700", lineHeight: 24 },
  foot: { color: C.mute, fontSize: 13, textAlign: "center", textDecorationLine: "underline", paddingVertical: 8 },
});
