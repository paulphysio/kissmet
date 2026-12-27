// Every pull on this device: what you kept, what you cashed out, and a
// link to verify each one.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { FadeIn, H1, Page, tick, u } from "@/components/ui";
import { Cta, MONO, p, RarityTag } from "@/components/packs";
import { cashOutValue, RARITY_COLOR } from "@/lib/gacha";
import { clearPulls, usePulls } from "@/lib/pulls";
import { C, W } from "@/lib/theme";

const MODE = { paid: "Paid", practice: "Practice", gift: "Gift" } as const;

export default function Collection() {
  const { ready, list } = usePulls();
  const [sure, setSure] = useState(false);
  const kept = list.filter((x) => x.status === "kept");
  const keptUsd = kept.reduce((s, x) => s + x.pull.total, 0);
  const cashUsd = list.filter((x) => x.status === "cashed").reduce((s, x) => s + cashOutValue(x.pull.total), 0);
  const spent = list.filter((x) => x.mode === "paid").reduce((s, x) => s + x.tier, 0);

  return (
    <Page title="My pulls">
      <FadeIn><H1>My pulls</H1></FadeIn>
      <FadeIn delay={60}>
        <View style={s.stats}>
          <Stat label="Stocks kept" value={`$${keptUsd.toFixed(2)}`} />
          <Stat label="Cashed out" value={`$${cashUsd.toFixed(2)}`} />
          <Stat label="Paid packs" value={`$${spent}`} />
        </View>
      </FadeIn>

      {ready && list.length === 0 ? (
        <FadeIn delay={120} style={{ gap: 12 }}>
          <Text style={u.body}>No pulls yet. Try a free practice pull.</Text>
          <Cta onPress={() => router.replace("/packs")}>See the packs</Cta>
        </FadeIn>
      ) : null}

      {list.map((x, i) => (
        <FadeIn key={x.id} delay={Math.min(120 + i * 40, 500)}>
          <Pressable onPress={() => { tick(); router.push({ pathname: "/verify", params: { id: x.id } }); }} accessibilityRole="button"
            accessibilityLabel={`${x.pull.rarity} pull, ${x.pull.items.map((it) => it.ticker).join(" and ")}, $${x.pull.total.toFixed(2)}`}
            style={({ pressed }) => [s.row, { borderLeftColor: RARITY_COLOR[x.pull.rarity] }, pressed && { opacity: 0.8 }]}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={s.head}>
                <RarityTag rarity={x.pull.rarity} />
                <Text style={[p.faint, MONO]}>{MODE[x.mode]} · {x.sign} · ${x.tier}</Text>
              </View>
              <Text style={s.tickers}>{x.pull.items.map((it) => it.ticker).join(" + ")}</Text>
              <Text style={p.small}>+ {x.pull.badge}{x.from ? ` · from ${x.from.length > 12 ? `${x.from.slice(0, 4)}…` : x.from}` : ""}</Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <Text style={[s.usd, MONO]}>${x.pull.total.toFixed(2)}</Text>
              <Text style={[p.small, { color: x.status === "cashed" ? W.green : C.mute }]}>{x.status === "cashed" ? "Cashed out" : "Kept"}</Text>
            </View>
          </Pressable>
        </FadeIn>
      ))}

      {list.length ? (
        <Text style={[s.clear, sure && { color: W.down }]} onPress={() => { if (sure) { clearPulls(); setSure(false); } else setSure(true); }} accessibilityRole="button">
          {sure ? "Tap again to delete every pull on this device" : "Clear my pulls from this device"}
        </Text>
      ) : null}
      <Text style={[p.faint, { textAlign: "center" }]}>Devnet demo: these are test balances kept on this device.</Text>
    </Page>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statNum, MONO]}>{value}</Text>
      <Text style={p.small}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, borderColor: C.edge, borderWidth: 1, borderRadius: 14, backgroundColor: W.glass, padding: 12, gap: 2 },
  statNum: { color: C.ink, fontSize: 18, fontWeight: "800" },
  row: { flexDirection: "row", gap: 12, borderColor: C.edge, borderWidth: 1, borderLeftWidth: 3, borderRadius: 14, backgroundColor: W.glass, padding: 14 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  tickers: { color: C.ink, fontSize: 18, fontWeight: "800" },
  usd: { color: C.ink, fontSize: 16, fontWeight: "800" },
  clear: { color: C.mute, fontSize: 13, textAlign: "center", textDecorationLine: "underline", paddingVertical: 8 },
});
