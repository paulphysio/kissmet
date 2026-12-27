// Pick a pack: your sign's Tết pack, odds, tier, then pull (paid on devnet,
// or a free practice pull that needs no wallet).
import { useMemo, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SIGNS, signOf, type Sign } from "@kissmet/engine";
import { Chip, FadeIn, H1, Page, tick, u } from "@/components/ui";
import { Cta, DevnetBadge, Envelope, Ghost, MONO, OddsPanel, p, WalletPill } from "@/components/packs";
import { poolFor, TIERS, type Tier } from "@/lib/gacha";
import { LAMPORTS_PER_SOL, LAMPORTS_PER_USD, TREASURY } from "@/lib/solana";
import { chartOf, useStore } from "@/lib/store";
import { usePulls } from "@/lib/pulls";
import { connect, disconnect, refreshBalance, useWallet } from "@/lib/wallet";
import { C, W } from "@/lib/theme";

const FAUCET = "https://faucet.solana.com";

export default function Packs() {
  const { me } = useStore();
  const mine = useMemo<Sign | null>(() => { const c = me && chartOf(me); return c?.lon.Sun !== undefined ? signOf(c.lon.Sun) : null; }, [me]);
  const [picked, setPicked] = useState<Sign | null>(null);
  const sign = picked ?? mine ?? "Leo";
  const [tier, setTier] = useState<Tier>(10);
  const [picking, setPicking] = useState(false);
  const [err, setErr] = useState("");
  const wal = useWallet();
  const { list } = usePulls();

  const price = tier * LAMPORTS_PER_USD;
  const canPay = Boolean(wal.address && TREASURY);
  const short = wal.lamports !== null && wal.lamports < price + 10_000;
  const pull = (mode: "paid" | "practice") => router.push({ pathname: "/pull", params: { mode, sign, tier: String(tier) } });

  const onWallet = () => {
    setErr("");
    if (wal.address) { refreshBalance(); setPicking((x) => !x); return; }
    setPicking((x) => !x);
  };

  return (
    <Page title="Stock packs">
      <View style={s.top}>
        <DevnetBadge />
        <WalletPill address={wal.address} lamports={wal.lamports} onPress={onWallet} />
      </View>

      {picking ? (
        <FadeIn style={[p.glassCard, { gap: 10 }]}>
          {wal.address ? (
            <>
              <Text style={u.small}>Connected with {wal.wallet?.name}. Balance refreshes when you tap the pill.</Text>
              <Ghost onPress={() => { disconnect(); setPicking(false); }}>Disconnect</Ghost>
            </>
          ) : wal.list.length ? (
            <>
              <Text style={u.small}>Choose a wallet. Switch it to Devnet first (in Phantom: Settings › Developer settings › Testnet mode).</Text>
              {wal.list.map((w) => (
                <Ghost key={w.name} onPress={() => { connect(w).then(() => setPicking(false)).catch((e) => setErr(e?.message ?? "Couldn’t connect.")); }}>{w.name}</Ghost>
              ))}
            </>
          ) : (
            <Text style={u.small}>
              {Platform.OS === "web"
                ? "No wallet found. On a phone, open this page inside the Phantom or Solflare app’s browser. On a computer, install Phantom or Solflare. Or try a free practice pull below."
                : "Wallets connect on the web version for now. Try a free practice pull below."}
            </Text>
          )}
          {err ? <Text style={s.err}>{err}</Text> : null}
        </FadeIn>
      ) : null}

      <FadeIn delay={40}>
        <Text style={[s.kicker, MONO]}>TẾT 2027 · YEAR OF THE GOAT</Text>
        <H1>Lì xì packs.{"\n"}A surprise stock inside.</H1>
      </FadeIn>

      <FadeIn delay={100}>
        <View style={s.chips}>
          {SIGNS.map((x) => <Chip key={x} on={x === sign} onPress={() => setPicked(x)}>{x === mine ? `${x} ★` : x}</Chip>)}
        </View>
      </FadeIn>

      <FadeIn delay={160}>
        <View style={[p.glassCard, s.pack]}>
          <View style={s.halo} />
          <Envelope sign={sign} w={104} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[s.gold, MONO]}>TẾT EDITION</Text>
            <Text style={s.packTitle}>{sign} Cosmic Pack</Text>
            <Text style={u.small}>1–3 test xStocks plus a tarot badge, from {sign}’s pool: {poolFor(sign).slice(0, 4).join(", ")}…</Text>
            <Text style={[s.price, MONO]}>${tier} <Text style={s.priceSub}>· {(price / LAMPORTS_PER_SOL).toFixed(2)} devnet SOL</Text></Text>
          </View>
        </View>
      </FadeIn>

      <FadeIn delay={220}><OddsPanel tier={tier} onVerify={() => router.push("/verify")} /></FadeIn>

      <FadeIn delay={280} style={{ gap: 10 }}>
        <View style={s.buyRow}>
          <View style={s.tiers} accessibilityRole="radiogroup" accessibilityLabel="Pack size">
            {TIERS.map((t) => (
              <Pressable key={t} onPress={() => { tick(); setTier(t); }} accessibilityRole="radio" accessibilityState={{ checked: t === tier }} style={[s.tier, t === tier && s.tierOn]}>
                <Text style={[s.tierText, MONO, t === tier && { color: "#07060B" }]}>${t}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            {canPay ? (
              <Cta onPress={() => pull("paid")} disabled={short}>{`Pull · $${tier}`}</Cta>
            ) : (
              <Cta onPress={onWallet}>{TREASURY ? "Connect to pull" : "Paid pulls not set up"}</Cta>
            )}
          </View>
        </View>
        {canPay && short ? (
          <Text style={u.small}>
            Not enough devnet SOL. Get free test SOL at{" "}
            <Text style={s.link} onPress={() => Linking.openURL(FAUCET)} accessibilityRole="link">faucet.solana.com</Text>, then tap your wallet to refresh.
          </Text>
        ) : null}
        <Ghost onPress={() => pull("practice")}>Practice pull (free, no wallet)</Ghost>
        <View style={s.links}>
          <Text style={s.link} onPress={() => router.push("/collection")} accessibilityRole="link">My pulls ({list.length})</Text>
          <Text style={s.link} onPress={() => router.push("/gift")} accessibilityRole="link">Gift a lì xì</Text>
        </View>
        <Text style={[p.faint, { textAlign: "center" }]}>Devnet demo with test tokens. Odds are fixed and public. Not financial advice.</Text>
      </FadeIn>
    </Page>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  kicker: { color: W.gold, fontSize: 11, letterSpacing: 2, marginBottom: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pack: { flexDirection: "row", gap: 14, alignItems: "center" },
  halo: { position: "absolute", right: -60, top: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: W.violet, opacity: 0.18 },
  gold: { color: W.gold, fontSize: 10, letterSpacing: 1.5 },
  packTitle: { color: C.ink, fontSize: 20, fontWeight: "800" },
  price: { color: C.ink, fontSize: 22, fontWeight: "800", marginTop: 2 },
  priceSub: { color: C.mute, fontSize: 11, fontWeight: "400" },
  buyRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  tiers: { flexDirection: "row", borderColor: C.edge, borderWidth: 1, borderRadius: 14, overflow: "hidden" },
  tier: { width: 50, height: 54, alignItems: "center", justifyContent: "center" },
  tierOn: { backgroundColor: C.ink },
  tierText: { color: C.ink, fontSize: 14, fontWeight: "800" },
  links: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  link: { color: W.green, fontSize: 13, textDecorationLine: "underline" },
  err: { color: W.down, fontSize: 13 },
});
