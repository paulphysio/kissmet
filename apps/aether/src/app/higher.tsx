// Higher self: soul direction from the nodes and planets, then the numbers.
import { useMemo } from "react";
import { View } from "react-native";
import { Text } from "@/components/text";
import { Redirect } from "expo-router";
import { Card, FadeIn, H1, Orb, Page, Rows, Tag, u } from "@/components/ui";
import { higherSelf } from "@/lib/higher";
import { chartOf, useStore } from "@/lib/store";
import { C } from "@/lib/theme";

export default function Higher() {
  const { ready, me } = useStore();
  const hs = useMemo(() => { const c = me && chartOf(me); return c ? higherSelf(c, me!.fullName) : null; }, [me]);
  if (ready && !me) return <Redirect href="/me" />;
  if (!hs) return <Page title="Higher self"><Text style={u.small}>Reading your chart…</Text></Page>;

  return (
    <Page title="Higher self">
      <View style={{ alignItems: "center", gap: 12 }}>
        <FadeIn><Orb size={110} /></FadeIn>
        <FadeIn delay={60}><Tag>{`Higher self · ${hs.number}`}</Tag></FadeIn>
      </View>
      <FadeIn delay={120}><H1>{hs.numberName}</H1></FadeIn>
      <FadeIn delay={170}><Text style={[u.body, { fontSize: 17, color: C.ink }]}>{hs.headline}</Text></FadeIn>

      <Card title="Your soul's map" delay={230}><Rows rows={hs.soul} /></Card>
      <Card title="Your numbers" delay={300}><Rows rows={hs.numbers} /></Card>
      {hs.notes.length ? (
        <Card delay={360}>
          {hs.notes.map((n) => <Text key={n} style={u.small}>{n}</Text>)}
        </Card>
      ) : null}
      <FadeIn delay={400}>
        <Text style={u.small}>The North Node is the point where the Moon’s path crosses the Sun’s. Astrologers read it as the direction your soul is growing in this life. Use this for reflection, not as fact.</Text>
      </FadeIn>
    </Page>
  );
}
