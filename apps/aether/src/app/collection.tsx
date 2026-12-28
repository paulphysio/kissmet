// Every pull on this device: what you kept, what you cashed out, and a
// link to verify each one. A grid on wide screens.
import { useState } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { Text } from "@/components/text";
import { router } from "expo-router";
import { Em, FadeIn, H1, Page, tick, u, useWide } from "@/components/ui";
import { Cta, GLYPH, MONO, p, RarityTag } from "@/components/packs";
import { cashOutValue, RARITY_COLOR } from "@/lib/gacha";
import { clearPulls, usePulls } from "@/lib/pulls";
import { A, C, F, H, tint } from "@/lib/theme";

const MODE = { paid: "Paid", practice: "Practice", gift: "Gift" } as const;

export default function Collection() {
  const { ready, list } = usePulls();
  const wide = useWide();
  const [sure, setSure] = useState(false);
  const kept = list.filter((x) => x.status === "kept");
  const keptUsd = kept.reduce((s, x) => s + x.pull.total, 0);
  const cashUsd = list.filter((x) => x.status === "cashed").reduce((s, x) => s + cashOutValue(x.pull.total), 0);
  const spent = list.filter((x) => x.mode === "paid").reduce((s, x) => s + x.tier, 0);

  return (
    <Page title="My pulls" wide={wide}>
      <FadeIn><H1>My <Em>pulls.</Em></H1></FadeIn>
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

      <View style={[s.grid, wide && { flexDirection: "row", flexWrap: "wrap" }]}>
        {list.map((x, i) => {
          const c = RARITY_COLOR[x.pull.rarity];
          return (
            <FadeIn key={x.id} delay={Math.min(120 + i * 40, 500)} style={wide ? { width: "32.2%" } : null}>
              <Pressable onPress={() => { tick(); router.push({ pathname: "/verify", params: { id: x.id } }); }} accessibilityRole="button"
                accessibilityLabel={`${x.pull.rarity} pull, ${x.pull.items.map((it) => it.ticker).join(" and ")}, $${x.pull.total.toFixed(2)}`}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [s.row, { borderColor: tint(c, 0.22) }, (hovered || pressed) && { borderColor: tint(c, 0.5), backgroundColor: H.glassHi }]}>
                <View style={[s.glow, { backgroundColor: c }]} />
                <View style={s.head}>
                  <RarityTag rarity={x.pull.rarity} />
                  <Text style={[p.faint, MONO]}>{MODE[x.mode]} · ${x.tier}</Text>
                </View>
                <Text style={s.tickers} numberOfLines={1}>{x.pull.items.map((it) => it.ticker).join(" + ")}</Text>
                <View style={s.foot}>
                  <Text style={p.small} numberOfLines={1}>{GLYPH[x.sign]} {x.sign} · ✦ {x.pull.badge}</Text>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={[s.usd, MONO]}>${x.pull.total.toFixed(2)}</Text>
                    <Text style={[p.small, { color: x.payout?.state === "done" ? A.up : x.status === "cashed" ? A.gold : C.mute }]}>{x.payout?.state === "done" ? "In wallet" : x.status === "cashed" ? "Cashed out" : "Kept"}</Text>
                  </View>
                </View>
              </Pressable>
            </FadeIn>
          );
        })}
      </View>

      {list.length ? (
        <Text style={[s.clear, sure && { color: A.down }]} onPress={() => { if (sure) { clearPulls(); setSure(false); } else setSure(true); }} accessibilityRole="button">
          {sure ? "Tap again to delete every pull on this device" : "Clear my pulls from this device"}
        </Text>
      ) : null}
      <Text style={[p.faint, { textAlign: "center" }]}>Devnet demo: these are test balances and test tokens.</Text>
    </Page>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.stat}>
      <Text style={p.tag}>{label}</Text>
      <Text style={[s.statNum, MONO]}>{value}</Text>
    </View>
  );
}

const lift = { boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)" } as ViewStyle;

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, borderColor: H.line, borderWidth: 1, borderRadius: 18, backgroundColor: H.glass, padding: 16, gap: 8, ...lift },
  statNum: { color: C.ink, fontSize: 20, fontWeight: "500" },
  grid: { gap: 12 },
  row: { borderWidth: 1, borderRadius: 20, backgroundColor: H.glass, padding: 18, gap: 12, overflow: "hidden", ...lift },
  glow: { position: "absolute", top: -60, right: -60, width: 140, height: 140, borderRadius: 70, opacity: 0.08 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  tickers: { color: C.ink, fontSize: 26, fontFamily: F.serif },
  foot: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 10 },
  usd: { color: C.ink, fontSize: 16, fontWeight: "500" },
  clear: { color: C.mute, fontSize: 13, textAlign: "center", paddingVertical: 8 },
});
