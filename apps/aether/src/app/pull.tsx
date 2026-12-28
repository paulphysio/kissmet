// One pull, start to finish: pay on devnet (or practice, or open a gift),
// wait for confirmation, rip the pack, reveal the stocks.
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Linking, Platform, Share, StyleSheet, TextInput, View, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "@/components/text";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { SIGNS, type Sign } from "@kissmet/engine";
import { Corners, Em, FadeIn, H1, Page, SOFT, useLoop, useReducedMotion, useWide, u } from "@/components/ui";
import { CountUp, Cta, Envelope, Ghost, MONO, p, RarityTag } from "@/components/packs";
import { cashOutValue, drawExact, drawPull, RARITY_COLOR, seedFrom, TIERS, type Pull, type Tier } from "@/lib/gacha";
import { addPull, findPull, setPayout, setStatus, usePulls, type PullMode, type SavedPull } from "@/lib/pulls";
import { claimTokens, payoutOn, tokenAmount } from "@/lib/payout";
import { sha256, utf8 } from "@/lib/sha256";
import { b58decode, checkPayment, confirm, explorerTx, isAddress, LAMPORTS_PER_USD, pay, short } from "@/lib/solana";
import { account, refreshBalance, useWallet } from "@/lib/wallet";
import { A, C, F, H, RADIUS, tint } from "@/lib/theme";
import { Pack3D } from "@/three/Pack3D";
import { Relic3D } from "@/three/Relic3D";

type Phase = "pay" | "confirm" | "check" | "rip" | "reveal" | "error";

const HINT: Record<Pull["rarity"], string> = {
  Common: "A soft glow…",
  Rare: "A cool steel light.",
  Epic: "Violet. This one’s big.",
  Legend: "Something golden…",
};

const web = Platform.OS === "web";
const blur = (px: number) => (web ? ({ filter: `blur(${px}px)` } as ViewStyle) : null);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const randomHex = () => Array.from({ length: 16 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");

export default function PullScreen() {
  const q = useLocalSearchParams();
  const mode = (one(q.mode) || "practice") as PullMode;
  const sign = (SIGNS as readonly string[]).includes(one(q.sign)) ? (one(q.sign) as Sign) : "Leo";
  const tier = (TIERS as readonly number[]).includes(Number(one(q.tier))) ? (Number(one(q.tier)) as Tier) : 10;
  const gift = { sig: one(q.sig), kind: one(q.k) === "exact" ? "exact" : "sealed", nonce: one(q.n), from: one(q.from), note: one(q.note) };

  const wal = useWallet();
  const wide = useWide();
  usePulls();
  const [phase, setPhase] = useState<Phase>(mode === "paid" ? "pay" : mode === "gift" && gift.sig ? "check" : "rip");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<SavedPull | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let alive = true;
    const finish = (sp: SavedPull) => {
      const existing = findPull(sp.id);
      if (!existing) addPull(sp);
      if (!alive) return;
      setSaved(existing ?? sp);
      setPhase(existing ? "reveal" : "rip");
    };
    const fail = (e: unknown) => { if (!alive) return; setErr(e instanceof Error ? e.message : "Something went wrong."); setPhase("error"); };

    (async () => {
      if (mode === "practice") {
        const seed = sha256(utf8(`practice:${randomHex()}:${Date.now()}`));
        const pull = drawPull(seed, sign, tier);
        finish({ id: `practice-${pull.seed.slice(0, 16)}`, at: Date.now(), sign, tier, mode, pull, status: "kept" });
        return;
      }
      if (mode === "paid") {
        const acc = account();
        if (!wal.wallet || !acc) throw new Error("Connect a wallet first.");
        const memo = `aether:pack:${sign}:${tier}:${randomHex().slice(0, 12)}`;
        const sig = await pay(wal.wallet, acc, tier * LAMPORTS_PER_USD, memo);
        if (alive) setPhase("confirm");
        await confirm(sig);
        refreshBalance();
        const pull = drawPull(seedFrom(b58decode(sig), sign, tier), sign, tier);
        finish({ id: sig, at: Date.now(), sign, tier, mode, sig, memo, pull, status: "kept" });
        return;
      }
      // A gift: check the payment on devnet, then draw from its signature.
      if (gift.sig) {
        const memo = `aether:gift:${sign}:${tier}:${gift.kind}:${gift.nonce}`;
        const chk = await checkPayment(gift.sig, memo, tier * LAMPORTS_PER_USD);
        if (!chk.ok) throw new Error(`This gift link didn’t check out: ${chk.reason}`);
        const seed = seedFrom(b58decode(gift.sig), sign, tier);
        const pull = gift.kind === "exact" ? drawExact(seed, sign, tier) : drawPull(seed, sign, tier);
        finish({ id: gift.sig, at: Date.now(), sign, tier, mode, sig: gift.sig, memo, kind: gift.kind as "sealed" | "exact", pull, status: "kept", from: gift.from || chk.from, note: gift.note });
      } else {
        const seed = sha256(utf8(`practice-gift:${gift.nonce}:${sign}:${tier}`));
        const pull = gift.kind === "exact" ? drawExact(seed, sign, tier) : drawPull(seed, sign, tier);
        finish({ id: `pgift-${gift.nonce}`, at: Date.now(), sign, tier, mode, kind: gift.kind as "sealed" | "exact", pull, status: "kept", from: gift.from, note: gift.note });
      }
    })().catch(fail);
    return () => { alive = false; };
  // The flow runs once, with the params it opened with.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const again = () => router.replace({ pathname: "/pull", params: { mode: mode === "paid" ? "paid" : "practice", sign, tier: String(tier) } });

  return (
    <Page title={mode === "gift" ? "Lì xì" : `${sign} pack · $${tier}`} wide={wide && phase === "reveal"} resetKey={phase}>
      {phase === "pay" ? <Waiting title="Approve in your wallet" text={`Pay ${(tier * LAMPORTS_PER_USD / 1e9).toFixed(2)} devnet SOL for a $${tier} ${sign} pack.`} sign={sign} /> : null}
      {phase === "confirm" ? <Waiting title="Confirming on devnet" text="Usually a few seconds." sign={sign} /> : null}
      {phase === "check" ? <Waiting title="Checking the gift" text="Making sure it was really paid for, on devnet." sign={sign} /> : null}
      {phase === "error" ? (
        <FadeIn style={{ gap: 14, paddingTop: 20 }}>
          <Text style={s.errTitle}>That didn’t go through</Text>
          <Text style={u.body}>{err}</Text>
          <Ghost onPress={() => router.back()}>Back</Ghost>
        </FadeIn>
      ) : null}
      {phase === "rip" && saved ? <Rip saved={saved} onOpen={() => setPhase("reveal")} /> : null}
      {phase === "reveal" && saved ? <Reveal saved={saved} wide={wide} onAgain={mode === "gift" ? undefined : again} /> : null}
    </Page>
  );
}

/** A thin bar with light running along it, for waiting. */
function Progress() {
  const v = useLoop(900);
  return (
    <View style={s.progress}>
      <Animated.View style={[s.progressRun, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-60, 200] }) }] }]} />
    </View>
  );
}

function Waiting({ title, text, sign }: { title: string; text: string; sign: Sign }) {
  return (
    <FadeIn style={s.center}>
      <View style={s.stage}><View pointerEvents="none" style={[s.halo, { backgroundColor: A.gold, opacity: 0.1 }, blur(50)]} /><Envelope sign={sign} w={170} label="LÌ XÌ · MMXXVII" shake /></View>
      <Text style={s.bigText}>{title}</Text>
      <Progress />
      <Text style={[u.small, { textAlign: "center" }]}>{text}</Text>
    </FadeIn>
  );
}

function Rip({ saved, onOpen }: { saved: SavedPull; onOpen: () => void }) {
  const color = RARITY_COLOR[saved.pull.rarity];
  const reduced = useReducedMotion();
  const pulse = useLoop(1500);
  const [tearing, setTearing] = useState(false);
  const [t] = useState(() => new Animated.Value(0));
  const W0 = 210;
  const H0 = Math.round(W0 * 1.42);

  const open = () => {
    const big = saved.pull.rarity === "Epic" || saved.pull.rarity === "Legend";
    Haptics.notificationAsync(big ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (reduced) { onOpen(); return; }
    setTearing(true);
    if (web) return; // the 3D pack runs its own tear and calls onOpen
    Animated.timing(t, { toValue: 1, duration: 1100, easing: Easing.bezier(0.6, 0, 0.2, 1), useNativeDriver: true }).start(() => onOpen());
  };

  const seam = t.interpolate({ inputRange: [0, 0.3, 0.5], outputRange: [0, 1, 1], extrapolate: "clamp" });
  const seamFade = t.interpolate({ inputRange: [0.45, 0.7], outputRange: [1, 0], extrapolate: "clamp" });
  const apart = t.interpolate({ inputRange: [0.35, 1], outputRange: [0, 1], extrapolate: "clamp" });
  const halfFade = t.interpolate({ inputRange: [0.55, 1], outputRange: [1, 0], extrapolate: "clamp" });
  const flash = t.interpolate({ inputRange: [0.4, 0.62, 1], outputRange: [0, 0.55, 0], extrapolate: "clamp" });
  const flashScale = t.interpolate({ inputRange: [0.4, 1], outputRange: [0.3, 1.7], extrapolate: "clamp" });
  const halo = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.26] });
  const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] });

  return (
    <FadeIn style={[s.center, { gap: 22 }]}>
      <View style={s.status}>
        <View style={[s.statusDot, { backgroundColor: saved.sig ? A.up : C.faint }]} />
        <Text style={[s.statusText, MONO]}>{saved.sig ? `Confirmed · ${short(saved.sig)}` : "Practice pull · no payment"}</Text>
      </View>
      <View style={[s.stage, { height: H0 + 90 }]}>
        {web ? null : <Animated.View pointerEvents="none" style={[s.halo, { backgroundColor: color, opacity: reduced ? 0.18 : halo, transform: [{ scale: haloScale }] }, blur(60)]} />}
        {web ? (
          <Pack3D sign={saved.sign} height={H0 + 90} glow={color} shake tearing={tearing} onTorn={onOpen} fallbackW={W0} />
        ) : tearing ? (
          <View style={{ width: W0, height: H0 }}>
            {/* The pack splits along a seam of light. */}
            <Animated.View style={{ position: "absolute", top: 0, width: W0, height: H0 / 2, overflow: "hidden", opacity: halfFade, transform: [{ translateY: apart.interpolate({ inputRange: [0, 1], outputRange: [0, -H0 * 0.16] }) }, { rotate: apart.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-5deg"] }) }] }}>
              <Envelope sign={saved.sign} w={W0} label="LÌ XÌ · MMXXVII" glow={color} still />
            </Animated.View>
            <Animated.View style={{ position: "absolute", top: H0 / 2, width: W0, height: H0 / 2, overflow: "hidden", opacity: halfFade, transform: [{ translateY: apart.interpolate({ inputRange: [0, 1], outputRange: [0, H0 * 0.14] }) }, { rotate: apart.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "3deg"] }) }] }}>
              <View style={{ marginTop: -H0 / 2 }}><Envelope sign={saved.sign} w={W0} label="LÌ XÌ · MMXXVII" glow={color} still /></View>
            </Animated.View>
            <Animated.View style={{ position: "absolute", top: H0 / 2 - 1, left: -20, right: -20, height: 2, opacity: seamFade, transform: [{ scaleX: seam }] }}>
              <LinearGradient colors={[tint(color, 0), "#FFFFFF", tint(color, 0)]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[StyleSheet.absoluteFill, { boxShadow: `0 0 18px ${color}` } as ViewStyle]} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={{ position: "absolute", top: H0 / 2 - 60, left: W0 / 2 - 60, width: 120, height: 120, borderRadius: 60, backgroundColor: "#F3EEFF", opacity: flash, transform: [{ scale: flashScale }], boxShadow: `0 0 60px 20px ${tint(color, 0.5)}`, ...(blur(18) ?? {}) } as ViewStyle} />
          </View>
        ) : (
          <Envelope sign={saved.sign} w={W0} label="LÌ XÌ · MMXXVII" glow={color} shake />
        )}
      </View>
      <View style={{ alignItems: "center", gap: 8 }}>
        <Text style={[s.hint, { color }]}>{HINT[saved.pull.rarity]}</Text>
        <Text style={[u.small, { textAlign: "center", maxWidth: 320 }]}>The light shows the tier before the stock: silver, steel, violet, gold.</Text>
      </View>
      <View style={{ width: "100%", gap: 10, opacity: tearing ? 0.3 : 1 }}>
        <Cta onPress={open} disabled={tearing} color={C.ink}>Tear it open</Cta>
        <Ghost onPress={onOpen} disabled={tearing}>Skip</Ghost>
      </View>
    </FadeIn>
  );
}

/** The revealed pull: a card lit in its rarity tone, the value counting up. */
function Reveal({ saved, onAgain, wide }: { saved: SavedPull; onAgain?: () => void; wide: boolean }) {
  const { list } = usePulls();
  const cur = list.find((x) => x.id === saved.id) ?? saved;
  const { pull } = cur;
  const color = RARITY_COLOR[pull.rarity];
  const gain = Math.round((pull.total / cur.tier - 1) * 100);
  const cashed = cur.status === "cashed";
  // Paid pulls become real devnet test tokens, so there is nothing to "cash out" in the app.
  const tokenized = payoutOn && Boolean(cur.sig);
  const reduced = useReducedMotion();
  const [inV] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [sweepV] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    Animated.sequence([
      Animated.timing(inV, { toValue: 1, duration: 900, easing: SOFT, useNativeDriver: true }),
      Animated.timing(sweepV, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [inV, sweepV, reduced]);

  const share = async () => {
    const msg = `I pulled ${pull.items.map((i) => i.ticker).join(" + ")} ($${pull.total.toFixed(2)}, ${pull.rarity}) from a ${cur.sign} lì xì pack on Aether. physionerdy-aether.expo.app`;
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) { try { await navigator.share({ text: msg }); } catch { /* cancelled */ } return; }
    if (Platform.OS === "web") { Linking.openURL(`https://x.com/intent/post?text=${encodeURIComponent(msg)}`); return; }
    Share.share({ message: msg }).catch(() => {});
  };

  const card = (
    <Animated.View style={{ opacity: inV, transform: [{ scale: inV.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }, { translateY: inV.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
      <View pointerEvents="none" style={[s.revealHalo, { backgroundColor: color }, blur(70)]} />
      <LinearGradient colors={[tint(color, 0.85), tint(color, 0.12), tint(color, 0.5)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.frameEdge, { boxShadow: `0 30px 80px -30px ${tint(color, 0.6)}` } as ViewStyle]}>
        <View style={s.frame}>
          <LinearGradient colors={["#141417", "#0A0A0C"]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={s.cardHead}>
            <RarityTag rarity={pull.rarity} />
            <Text style={[p.small, MONO]}>{cur.sign} · ${cur.tier}</Text>
          </View>
          {pull.items.map((it, i) => (
            <View key={it.ticker} style={[s.item, i > 0 && s.itemRule]}>
              <Text style={[s.ticker, i > 0 && { fontSize: 26 }]}>{it.ticker}</Text>
              <Text style={[s.usd, MONO]}>${it.usd.toFixed(2)}</Text>
            </View>
          ))}
          <View style={s.stats}>
            <View style={{ flex: 1, gap: 4 }}><Text style={p.tag}>Total</Text><CountUp value={pull.total} delay={500} style={[s.stat, MONO]} /></View>
            <View style={{ flex: 1, gap: 4 }}><Text style={p.tag}>vs pack</Text><Text style={[s.stat, MONO, { color: gain >= 0 ? A.up : A.down }]}>{gain >= 0 ? "+" : ""}{gain}%</Text></View>
          </View>
          <View style={s.badge}>
            <View style={s.tarot}><Text style={{ color: A.goldHi, fontSize: 13 }}>✦</Text></View>
            <View style={{ gap: 2 }}><Text style={s.badgeTitle}>{pull.badge}</Text><Text style={p.small}>Soulbound tarot badge</Text></View>
          </View>
          <Animated.View pointerEvents="none" style={{ position: "absolute", top: -100, bottom: -100, width: 120, transform: [{ translateX: sweepV.interpolate({ inputRange: [0, 1], outputRange: [-200, 700] }) }, { rotate: "16deg" }] }}>
            <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.08)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </View>
      </LinearGradient>
    </Animated.View>
  );

  const actions = (
    <FadeIn delay={reduced ? 0 : 700} style={{ gap: 12 }}>
      {cur.from || cur.note ? (
        <View style={[p.glassCard, { gap: 6, borderColor: tint(A.gold, 0.3) }]}>
          <Text style={[p.tag, { color: A.gold }]}>From {cur.from ? (cur.from.startsWith("@") ? cur.from : short(cur.from)) : "a friend"}</Text>
          {cur.note ? <Text style={s.note}>“{cur.note}”</Text> : null}
        </View>
      ) : null}
      {tokenized ? (
        <>
          <Tokens cur={cur} />
          <Cta onPress={() => router.push("/gift")}>Gift a lì xì</Cta>
        </>
      ) : cashed ? (
        <Text style={[u.body, { textAlign: "center", color: A.up }]}>Cashed out ${cashOutValue(pull.total).toFixed(2)} in test USDC.</Text>
      ) : (
        <>
          <View style={[p.glassCard, s.keptRow]}>
            <Text style={u.body}>{cur.sig ? "Kept" : "Kept · practice"}</Text>
            <Text style={{ color: A.up, fontSize: 15 }}>✓</Text>
          </View>
          <View style={s.two}>
            <Ghost style={{ flex: 1 }} onPress={() => setStatus(cur.id, "cashed")}>{`Cash out · $${cashOutValue(pull.total).toFixed(2)}`}</Ghost>
            <Ghost style={{ flex: 1, borderColor: tint(A.gold, 0.35) }} textStyle={{ color: A.goldHi }} onPress={() => router.push("/gift")}>Gift a lì xì</Ghost>
          </View>
        </>
      )}
      <View style={s.two}>
        {onAgain ? <Ghost style={{ flex: 1 }} onPress={onAgain}>{`Rip again · $${cur.tier}`}</Ghost> : <Ghost style={{ flex: 1 }} onPress={() => router.replace("/packs")}>Get your own pack</Ghost>}
        <Ghost style={{ flex: 1 }} onPress={share}>Share pull</Ghost>
      </View>
      <View style={s.links}>
        <Text style={s.link} onPress={() => router.push({ pathname: "/verify", params: { id: cur.id } })} accessibilityRole="link">Verify this pull</Text>
        {cur.sig ? <Text style={s.link} onPress={() => Linking.openURL(explorerTx(cur.sig!))} accessibilityRole="link">See it on Explorer ↗</Text> : null}
      </View>
      <Text style={[p.faint, { textAlign: "center" }]}>{tokenized ? "Devnet demo: these are free test tokens with no value, not real shares." : "Devnet demo: stocks are test balances in this app. Cash out has a 1% fee; keeping is free."}</Text>
    </FadeIn>
  );

  const tickers = pull.items.map((i) => i.ticker).join(" + ");
  return wide ? (
    <View style={s.cols}>
      {/* On desktop the card sits on its own lit stage, like a piece in a vitrine. */}
      <View style={s.vitrine}>
        <LinearGradient colors={[tint(color, 0.1), "rgba(255,255,255,0.012)", "rgba(0,0,0,0)"]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
        <Corners />
        <Relic3D seed={pull.seed} rarity={pull.rarity} height={330} />
        <Text style={[p.tag, { color: C.faint, marginBottom: 18 }]}>Relic · generated from seed {pull.seed.slice(0, 10)}…</Text>
        <View style={{ width: "100%", maxWidth: 420 }}>{card}</View>
      </View>
      <View style={{ flex: 1, gap: 22, paddingTop: 28 }}>
        <FadeIn delay={reduced ? 0 : 400} style={{ gap: 12 }}>
          <Text style={[p.tag, { color }]}>{pull.rarity} pull · {cur.sign}</Text>
          <H1>You pulled{"\n"}<Em>{tickers}.</Em></H1>
        </FadeIn>
        {actions}
      </View>
    </View>
  ) : (
    <View style={{ gap: 18 }}>{web ? <Relic3D seed={pull.seed} rarity={pull.rarity} height={260} /> : null}{card}{actions}</View>
  );
}

/** The pull's test tokens: sent to the payer's wallet automatically, or claimed to any wallet for a gift. */
function Tokens({ cur }: { cur: SavedPull }) {
  const wal = useWallet();
  const gift = cur.mode === "gift";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [addr, setAddr] = useState("");
  const tried = useRef(false);
  const done = cur.payout?.state === "done";
  const run = useCallback(async (to?: string) => {
    tried.current = true;
    setBusy(true);
    setErr("");
    try {
      const r = await claimTokens(cur.sig!, to, (x) => setPayout(cur.id, { state: "sending", to: x.to, sig: x.payoutSig, tokens: x.tokens }));
      setPayout(cur.id, { state: "done", to: r.to, sig: r.payoutSig, tokens: r.tokens });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn’t send the tokens.");
    } finally {
      setBusy(false);
    }
  }, [cur.id, cur.sig]);
  useEffect(() => {
    if (tried.current || done) return;
    // A pack goes to whoever paid; a gift that was already on its way picks up where it left off.
    if (!gift || cur.payout) {
      tried.current = true;
      const again = cur.payout?.to;
      Promise.resolve().then(() => run(again));
    }
  }, [gift, done, cur.payout, run]);

  const to = addr.trim() || wal.address || "";
  if (done) {
    return (
      <View style={[p.glassCard, s.tokens, { borderColor: tint(A.up, 0.3) }]} accessibilityLiveRegion="polite">
        <View style={s.tokHead}><View style={[s.statusDot, { backgroundColor: A.up }]} /><Text style={[p.tag, { color: A.up }]}>In your wallet ✓</Text></View>
        {cur.payout!.tokens.map((t) => (
          <View key={t.mint} style={s.tokRow}>
            <Text style={s.tokSym}>{t.decimals === 0 ? `✦ ${t.symbol}` : t.symbol}</Text>
            <Text style={[s.tokAmt, MONO]}>{t.decimals === 0 ? "badge" : tokenAmount(t)}</Text>
          </View>
        ))}
        <Text style={p.small}>Devnet test tokens sent to {short(cur.payout!.to)}. Open your wallet on devnet to see them.</Text>
        <Text style={s.link} onPress={() => Linking.openURL(explorerTx(cur.payout!.sig))} accessibilityRole="link">See the payout on Explorer ↗</Text>
      </View>
    );
  }
  if (busy) {
    return (
      <View style={[p.glassCard, s.tokens]} accessibilityLiveRegion="polite">
        <Text style={[p.tag, { color: A.gold }]}>Sending…</Text>
        <Text style={u.body}>Sending your test stocks to {cur.payout?.to ? short(cur.payout.to) : gift ? short(to) : "your wallet"}. Usually under 20 seconds.</Text>
        <Progress />
      </View>
    );
  }
  return (
    <View style={[p.glassCard, s.tokens]}>
      {gift && !cur.payout ? (
        <>
          <Text style={[p.tag, { color: A.gold }]}>Claim your stocks</Text>
          <Text style={u.body}>Get these as test tokens in a Solana wallet (devnet). Whoever claims first gets them.</Text>
          <TextInput value={addr} onChangeText={setAddr} placeholder={wal.address ?? "Your Solana wallet address"} placeholderTextColor={C.faint} style={s.input} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Wallet address to receive the gift" maxLength={50} />
          <Cta onPress={() => run(to)} disabled={!isAddress(to)}>{wal.address && !addr.trim() ? "Send to my connected wallet" : "Send to this wallet"}</Cta>
        </>
      ) : null}
      {err ? (
        <>
          <Text style={[u.body, { color: A.down }]} accessibilityLiveRegion="polite">{err}</Text>
          {!gift || cur.payout ? <Ghost onPress={() => run(cur.payout?.to)}>Try again</Ghost> : null}
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: "row", gap: 56, alignItems: "flex-start", paddingTop: 12 },
  vitrine: { flex: 1.15, minHeight: 600, borderRadius: RADIUS, borderWidth: 1, borderColor: H.line, backgroundColor: "rgba(12,12,15,0.4)", alignItems: "center", justifyContent: "center", padding: 32 },
  vitrineHalo: { position: "absolute", width: 420, height: 420, borderRadius: 210, opacity: 0.14 },
  floor: { position: "absolute", bottom: 70, width: "60%", height: 22, borderRadius: 3, opacity: 0.5 },
  center: { alignItems: "center", gap: 16, paddingTop: 12 },
  stage: { width: "100%", height: 340, alignItems: "center", justifyContent: "center" },
  halo: { position: "absolute", width: 320, height: 320, borderRadius: 160 },
  bigText: { color: C.ink, fontSize: 30, fontFamily: F.serif, textAlign: "center" },
  hint: { fontSize: 30, fontFamily: F.serif, fontStyle: "italic", textAlign: "center" },
  errTitle: { color: A.down, fontSize: 32, fontFamily: F.serif },
  progress: { width: 160, height: 2, borderRadius: 1, backgroundColor: H.line, overflow: "hidden" },
  progressRun: { width: 60, height: 2, backgroundColor: A.gold },
  status: { flexDirection: "row", alignItems: "center", gap: 9, borderColor: H.line, borderWidth: 1, backgroundColor: H.glass, borderRadius: 3, paddingHorizontal: 14, paddingVertical: 8 },
  statusText: { color: C.body, fontSize: 11 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  revealHalo: { position: "absolute", top: "15%", left: "15%", width: "70%", height: "70%", borderRadius: 400, opacity: 0.16 },
  frameEdge: { borderRadius: 3, padding: 1 },
  frame: { borderRadius: 3, padding: 22, gap: 14, overflow: "hidden" },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  item: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingTop: 10 },
  itemRule: { borderTopWidth: 1, borderTopColor: H.line },
  ticker: { color: C.ink, fontSize: 44, fontWeight: "600", letterSpacing: -1.8 },
  usd: { color: C.ink, fontSize: 17 },
  stats: { flexDirection: "row", gap: 12, borderTopColor: H.line, borderTopWidth: 1, paddingTop: 14 },
  stat: { color: C.ink, fontSize: 24, fontWeight: "500" },
  badge: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(255,255,255,0.03)", borderColor: H.line, borderWidth: 1, borderRadius: 3, padding: 12 },
  tarot: { width: 30, height: 42, borderRadius: 5, borderWidth: 1, borderColor: tint(A.gold, 0.6), alignItems: "center", justifyContent: "center", backgroundColor: "#0A0820" },
  badgeTitle: { color: C.ink, fontSize: 15, fontFamily: F.serif },
  note: { color: C.ink, fontSize: 20, fontFamily: F.serif, fontStyle: "italic", lineHeight: 26 },
  keptRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 14 },
  two: { flexDirection: "row", gap: 10 },
  links: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  link: { color: A.gold, fontSize: 13 },
  tokens: { gap: 10 },
  tokHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  tokRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingVertical: 2 },
  tokSym: { color: C.ink, fontSize: 16, fontWeight: "600" },
  tokAmt: { color: C.ink, fontSize: 14 },
  input: { borderColor: H.line, borderWidth: 1, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.35)", color: C.ink, fontSize: 14, paddingHorizontal: 14, paddingVertical: 13, fontFamily: F.mono },
});
