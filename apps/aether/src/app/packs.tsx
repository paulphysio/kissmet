// Pick a pack: your sign's Tết pack, its size, then pull (paid on devnet, or a
// free practice pull that needs no wallet). Wide screens show the 3D pack on an
// instrument plate beside the controls.
import { useMemo, useState } from "react";
import { Linking, Platform, StyleSheet, View, type ViewStyle } from "react-native";
import { router } from "expo-router";
import { SIGNS, signOf, type Sign } from "@kissmet/engine";
import { Text } from "@/components/text";
import { Corners, Em, FadeIn, H1, Page, u, useWide } from "@/components/ui";
import { Pack3D } from "@/three/Pack3D";
import { Cta, DevnetBadge, GLYPH, Ghost, MONO, OddsPanel, p, SignPicker, TIER_NAME, TierPicker, WalletPill } from "@/components/packs";
import type { Tier } from "@/lib/gacha";
import { TarotCard, TrendNote } from "@/components/tarot";
import { useToday } from "@/lib/trending";
import { LAMPORTS_PER_SOL, LAMPORTS_PER_USD, TREASURY } from "@/lib/solana";
import { chartOf, useStore } from "@/lib/store";
import { usePulls } from "@/lib/pulls";
import { connect, disconnect, refreshBalance, useWallet } from "@/lib/wallet";
import { A, C, F, H, label, RADIUS, signSky } from "@/lib/theme";

const FAUCET = "https://faucet.solana.com";

export default function Packs() {
  const { me } = useStore();
  const wide = useWide();
  const mine = useMemo<Sign | null>(() => { const c = me && chartOf(me); return c?.lon.Sun !== undefined ? signOf(c.lon.Sun) : null; }, [me]);
  const [picked, setPicked] = useState<Sign | null>(null);
  const sign = picked ?? mine ?? "Leo";
  const [tier, setTier] = useState<Tier>(10);
  const [picking, setPicking] = useState(false);
  const [err, setErr] = useState("");
  const wal = useWallet();
  const { list } = usePulls();
  const { basket, lucky, pick } = useToday(sign);

  const price = tier * LAMPORTS_PER_USD;
  const canPay = Boolean(wal.address && TREASURY);
  const short = wal.lamports !== null && wal.lamports < price + 10_000;
  const pull = (mode: "paid" | "practice") => router.push({ pathname: "/pull", params: { mode, sign, tier: String(tier), l: String(pick.lucky), b: pick.basket.join(",") } });
  const onWallet = () => { setErr(""); if (wal.address) refreshBalance(); setPicking((x) => !x); };

  const walletPanel = picking ? (
    <FadeIn y={8} style={[p.glassCard, { gap: 12 }]}>
      <Text style={p.tag}>{wal.address ? "Wallet" : "Connect a wallet"}</Text>
      {wal.address ? (
        <>
          <Text style={u.small}>Connected with {wal.wallet?.name === "Wallet app" ? "your wallet app" : wal.wallet?.name}. Tap the pill to refresh your balance.</Text>
          <Ghost onPress={() => { disconnect(); setPicking(false); }}>Disconnect</Ghost>
        </>
      ) : wal.list.length ? (
        <>
          <Text style={u.small}>Switch your wallet to Devnet first. In Phantom: Settings › Developer settings › Testnet mode.</Text>
          {wal.list.map((w) => (
            <Ghost key={w.name} onPress={() => { connect(w).then(() => setPicking(false)).catch((e) => setErr(e?.message ?? "Couldn’t connect.")); }}>{w.name === "Wallet app" ? "Open my wallet app (Phantom, Solflare…)" : w.name}</Ghost>
          ))}
        </>
      ) : (
        <Text style={u.small}>
          {Platform.OS === "web"
            ? "No wallet found. On a phone, open this page in the Phantom or Solflare app’s browser. On a computer, install Phantom or Solflare. Or try a free practice pull."
            : "On iPhone, wallets connect on the website for now. Try a free practice pull."}
        </Text>
      )}
      {err ? <Text style={s.err}>{err}</Text> : null}
    </FadeIn>
  ) : null;

  const sky = signSky(SIGNS.indexOf(sign));
  const stage = (
    <View style={[s.stage, wide && s.stageWide]}>
      <Corners />
      <View style={s.readout}>
        <Text style={s.read}>{GLYPH[sign]} {sign.toUpperCase()} · LON {sky.band}</Text>
        <Text style={s.read}>RA {sky.ra} · DEC {sky.dec}</Text>
      </View>
      <Pack3D sign={sign} height={wide ? 430 : 320} fallbackW={wide ? 230 : 168} />
      <Text style={[s.read, { color: C.faint }]}>{Platform.OS === "web" ? (wide ? "Move to tilt the pack" : "Tap, then tilt your phone") : "Tilt your phone to turn the pack"}</Text>
      <View style={s.caption}>
        <Text style={s.edition}>Tết edition · {TIER_NAME[tier]}</Text>
        <Text style={s.packTitle}>{sign} · {basket.card.name}</Text>
        <View style={s.pool}>
          {basket.tickers.map((t) => <Text key={t} style={[s.poolChip, MONO]}>{t}</Text>)}
        </View>
      </View>
    </View>
  );

  const controls = (
    <View style={{ gap: 18 }}>
      <FadeIn delay={40} style={{ gap: 12 }}>
        <DevnetBadge />
        <H1 style={wide ? { fontSize: 56, lineHeight: 58 } : null}>Today’s basket,{"\n"}<Em>drawn as a tarot card.</Em></H1>
        <Text style={[u.body, { color: C.mute }]}>The xStocks trending today in your sign’s element, filtered by your lucky number. Each lì xì holds 1 to 3 of them as test tokens, and today’s card as a soulbound badge.</Text>
      </FadeIn>
      <FadeIn delay={70} style={{ gap: 12 }}>
        <TarotCard basket={basket} lucky={lucky} width={wide ? 320 : 290} />
        <TrendNote />
        {lucky.from === "today" ? <Text style={[s.link, { textAlign: "center" }]} onPress={() => router.push("/me")} accessibilityRole="link">Add your birthday for your own lucky number →</Text> : null}
      </FadeIn>
      {walletPanel}
      {!wide ? <FadeIn delay={90}>{stage}</FadeIn> : null}
      <FadeIn delay={140} style={{ gap: 10 }}>
        <Text style={p.tag}>Your sign</Text>
        <SignPicker value={sign} onChange={setPicked} mine={mine} wrap={wide} />
      </FadeIn>
      <FadeIn delay={200} style={{ gap: 10 }}>
        <View style={p.row}>
          <Text style={p.tag}>Pack size</Text>
          <Text style={[p.small, MONO]}>{(price / LAMPORTS_PER_SOL).toFixed(2)} devnet SOL</Text>
        </View>
        <TierPicker value={tier} onChange={setTier} />
      </FadeIn>
      <FadeIn delay={260} style={{ gap: 10 }}>
        {canPay ? (
          <Cta onPress={() => pull("paid")} disabled={short}>{`Pull · $${tier}`}</Cta>
        ) : (
          <Cta onPress={onWallet}>{TREASURY ? "Connect to pull" : "Paid pulls not set up"}</Cta>
        )}
        {canPay && short ? (
          <Text style={u.small}>
            Not enough devnet SOL. Get free test SOL at{" "}
            <Text style={s.link} onPress={() => Linking.openURL(FAUCET)} accessibilityRole="link">faucet.solana.com</Text>, then tap your wallet to refresh.
          </Text>
        ) : null}
        <Ghost onPress={() => pull("practice")}>Practice pull (free, no wallet)</Ghost>
        <View style={s.links}>
          <Text style={s.link} onPress={() => router.push("/collection")} accessibilityRole="link">My pulls · {list.length}</Text>
          <Text style={s.link} onPress={() => router.push("/gift")} accessibilityRole="link">Gift a lì xì →</Text>
        </View>
      </FadeIn>
      {!wide ? <FadeIn delay={320}><OddsPanel tier={tier} onVerify={() => router.push("/verify")} /></FadeIn> : null}
      <Text style={[p.faint, { textAlign: wide ? "left" : "center" }]}>Devnet demo with test tokens. Odds are fixed and public. Not financial advice.</Text>
    </View>
  );

  return (
    <Page title="Stock packs" wide={wide} right={<WalletPill address={wal.address} lamports={wal.lamports} onPress={onWallet} />}>
      {wide ? (
        <View style={s.cols}>
          <View style={{ flex: 1 }}>{controls}</View>
          <View style={{ flex: 1, gap: 16 }}>
            <FadeIn delay={120}>{stage}</FadeIn>
            <FadeIn delay={260}><OddsPanel tier={tier} onVerify={() => router.push("/verify")} /></FadeIn>
          </View>
        </View>
      ) : controls}
    </Page>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: "row", gap: 48, alignItems: "flex-start", paddingTop: 12 },
  stage: { alignItems: "center", gap: 10, paddingTop: 16, paddingBottom: 26, borderRadius: RADIUS, borderColor: H.line, borderWidth: 1, backgroundColor: "rgba(12,12,15,0.4)" } as ViewStyle,
  stageWide: { paddingBottom: 36 },
  readout: { alignSelf: "stretch", flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, flexWrap: "wrap", gap: 6 },
  read: { ...label, fontSize: 9.5, color: C.mute },
  caption: { alignItems: "center", gap: 8, paddingHorizontal: 16 },
  edition: { ...label, fontSize: 9.5, color: A.gold },
  packTitle: { color: C.ink, fontSize: 30, fontFamily: F.serif, letterSpacing: -0.2 },
  pool: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, maxWidth: 420 },
  poolChip: { color: C.body, fontSize: 11, borderColor: H.line, borderWidth: 1, borderRadius: RADIUS, paddingHorizontal: 9, paddingVertical: 3 },
  links: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  link: { color: A.gold, fontSize: 13 },
  err: { color: A.down, fontSize: 13 },
});
