// One pull, start to finish: pay on devnet (or practice, or open a gift),
// wait for confirmation, rip the envelope, reveal the stocks.
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Linking, Platform, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { SIGNS, type Sign } from "@kissmet/engine";
import { FadeIn, Page, useReducedMotion, u } from "@/components/ui";
import { Cta, Envelope, Ghost, MONO, p, RarityTag } from "@/components/packs";
import { cashOutValue, drawExact, drawPull, RARITY_COLOR, seedFrom, TIERS, type Pull, type Tier } from "@/lib/gacha";
import { addPull, findPull, setPayout, setStatus, usePulls, type PullMode, type SavedPull } from "@/lib/pulls";
import { claimTokens, payoutOn, tokenAmount } from "@/lib/payout";
import { sha256, utf8 } from "@/lib/sha256";
import { b58decode, checkPayment, confirm, explorerTx, isAddress, LAMPORTS_PER_USD, pay, short } from "@/lib/solana";
import { account, refreshBalance, useWallet } from "@/lib/wallet";
import { C, W } from "@/lib/theme";

type Phase = "pay" | "confirm" | "check" | "rip" | "reveal" | "error";

const HINT: Record<Pull["rarity"], string> = {
  Common: "A soft glow…",
  Rare: "Blue light. Something good.",
  Epic: "Violet! This one’s big.",
  Legend: "Something golden…",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const randomHex = () => Array.from({ length: 16 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");

export default function PullScreen() {
  const q = useLocalSearchParams();
  const mode = (one(q.mode) || "practice") as PullMode;
  const sign = (SIGNS as readonly string[]).includes(one(q.sign)) ? (one(q.sign) as Sign) : "Leo";
  const tier = (TIERS as readonly number[]).includes(Number(one(q.tier))) ? (Number(one(q.tier)) as Tier) : 10;
  const gift = { sig: one(q.sig), kind: one(q.k) === "exact" ? "exact" : "sealed", nonce: one(q.n), from: one(q.from), note: one(q.note) };

  const wal = useWallet();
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
    <Page title={mode === "gift" ? "Lì xì" : `${sign} pack · $${tier}`}>
      {phase === "pay" ? <Waiting title="Approve in your wallet" text={`Pay ${(tier * LAMPORTS_PER_USD / 1e9).toFixed(2)} devnet SOL for a $${tier} ${sign} pack.`} sign={sign} /> : null}
      {phase === "confirm" ? <Waiting title="Confirming on devnet…" text="Usually a few seconds." sign={sign} /> : null}
      {phase === "check" ? <Waiting title="Checking the gift on devnet…" text="Making sure it was really paid for." sign={sign} /> : null}
      {phase === "error" ? (
        <FadeIn style={{ gap: 12 }}>
          <Text style={s.errTitle}>That didn’t go through</Text>
          <Text style={u.body}>{err}</Text>
          <Ghost onPress={() => router.back()}>Back</Ghost>
        </FadeIn>
      ) : null}
      {phase === "rip" && saved ? <Rip saved={saved} onOpen={() => setPhase("reveal")} /> : null}
      {phase === "reveal" && saved ? <Reveal saved={saved} onAgain={mode === "gift" ? undefined : again} /> : null}
    </Page>
  );
}

function Waiting({ title, text, sign }: { title: string; text: string; sign: Sign }) {
  return (
    <FadeIn style={s.center}>
      <Envelope sign={sign} w={150} label="LÌ XÌ · 2027" shake />
      <Text style={s.bigText}>{title}</Text>
      <Text style={[u.small, { textAlign: "center" }]}>{text}</Text>
    </FadeIn>
  );
}

function Rip({ saved, onOpen }: { saved: SavedPull; onOpen: () => void }) {
  const color = RARITY_COLOR[saved.pull.rarity];
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] });
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.5] });
  const open = () => {
    const big = saved.pull.rarity === "Epic" || saved.pull.rarity === "Legend";
    Haptics.notificationAsync(big ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    onOpen();
  };
  return (
    <FadeIn style={[s.center, { gap: 18 }]}>
      {saved.sig ? (
        <View style={s.chip}><View style={[s.dot, { backgroundColor: W.green }]} /><Text style={[s.chipText, MONO]}>Confirmed · {short(saved.sig)}</Text></View>
      ) : (
        <View style={s.chip}><Text style={[s.chipText, MONO]}>Practice pull · no payment</Text></View>
      )}
      <View style={s.stage}>
        <Animated.View style={[s.glow, { backgroundColor: color, opacity: reduced ? 0.35 : opacity, transform: [{ scale }] }]} />
        <Envelope sign={saved.sign} w={170} label="LÌ XÌ · 2027" glow={color} shake />
      </View>
      <Text style={[s.bigText, { color }]}>{HINT[saved.pull.rarity]}</Text>
      <Text style={[u.small, { textAlign: "center", maxWidth: 300 }]}>The glow tells the tier before the stock: grey, blue, violet, gold.</Text>
      <View style={{ width: "100%", gap: 10 }}>
        <Cta onPress={open} color={color === RARITY_COLOR.Common ? C.ink : color}>Tear it open</Cta>
        <Ghost onPress={onOpen}>Skip</Ghost>
      </View>
    </FadeIn>
  );
}

function Reveal({ saved, onAgain }: { saved: SavedPull; onAgain?: () => void }) {
  const { list } = usePulls();
  const cur = list.find((x) => x.id === saved.id) ?? saved;
  const { pull } = cur;
  const color = RARITY_COLOR[pull.rarity];
  const gain = Math.round((pull.total / cur.tier - 1) * 100);
  const cashed = cur.status === "cashed";
  // Paid pulls become real devnet test tokens, so there is nothing to "cash out" in the app.
  const tokenized = payoutOn && Boolean(cur.sig);
  const share = async () => {
    const msg = `I pulled ${pull.items.map((i) => i.ticker).join(" + ")} ($${pull.total.toFixed(2)}, ${pull.rarity}) from a ${cur.sign} lì xì pack on Aether. physionerdy-aether.expo.app`;
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) { try { await navigator.share({ text: msg }); } catch { /* cancelled */ } return; }
    if (Platform.OS === "web") { Linking.openURL(`https://x.com/intent/post?text=${encodeURIComponent(msg)}`); return; }
    Share.share({ message: msg }).catch(() => {});
  };
  return (
    <View style={{ gap: 14 }}>
      {cur.from || cur.note ? (
        <FadeIn style={[p.glassCard, { gap: 4, borderColor: W.red }]}>
          <Text style={[p.tag, { color: "#FFD9DE" }]}>FROM {cur.from ? (cur.from.startsWith("@") ? cur.from : short(cur.from)) : "A FRIEND"}</Text>
          {cur.note ? <Text style={u.body}>“{cur.note}”</Text> : null}
        </FadeIn>
      ) : null}
      <FadeIn>
        <View style={[s.frame, { borderColor: color, shadowColor: color }]}>
          <View style={s.cardHead}>
            <RarityTag rarity={pull.rarity} />
            <Text style={[p.faint, MONO]}>{cur.sign} · ${cur.tier}</Text>
          </View>
          {pull.items.map((it, i) => (
            <View key={it.ticker} style={[s.item, i > 0 && { borderTopWidth: 1, borderTopColor: C.edge }]}>
              <Text style={[s.ticker, i > 0 && { fontSize: 22 }]}>{it.ticker}</Text>
              <Text style={[s.usd, MONO]}>${it.usd.toFixed(2)}</Text>
            </View>
          ))}
          <View style={s.stats}>
            <View style={{ flex: 1 }}><Text style={p.small}>Total</Text><Text style={[s.stat, MONO]}>${pull.total.toFixed(2)}</Text></View>
            <View style={{ flex: 1 }}><Text style={p.small}>vs pack</Text><Text style={[s.stat, MONO, { color: gain >= 0 ? W.green : W.down }]}>{gain >= 0 ? "+" : ""}{gain}%</Text></View>
          </View>
          <View style={s.badge}>
            <View style={[s.tarot, { borderColor: W.gold }]}><Text style={{ color: W.gold, fontSize: 14 }}>✦</Text></View>
            <View><Text style={s.badgeTitle}>+ {pull.badge}</Text><Text style={p.small}>Soulbound tarot badge</Text></View>
          </View>
        </View>
      </FadeIn>

      <FadeIn delay={200} style={{ gap: 10 }}>
        {tokenized ? (
          <>
            <Tokens cur={cur} />
            <Ghost style={{ borderColor: W.red, backgroundColor: "#2A0D14" }} textStyle={{ color: "#FFD9DE" }} onPress={() => router.push("/gift")}>Gift a lì xì</Ghost>
          </>
        ) : cashed ? (
          <Text style={[u.body, { textAlign: "center", color: W.green }]}>Cashed out ${cashOutValue(pull.total).toFixed(2)} in test USDC.</Text>
        ) : (
          <>
            <Cta onPress={() => {}} color={C.ink} label={cur.sig ? "Kept" : "Kept, practice"}>{cur.sig ? "Kept ✓" : "Kept ✓ (practice)"}</Cta>
            <View style={s.two}>
              <Ghost style={{ flex: 1 }} onPress={() => setStatus(cur.id, "cashed")}>{`Cash out · $${cashOutValue(pull.total).toFixed(2)}`}</Ghost>
              <Ghost style={{ flex: 1, borderColor: W.red, backgroundColor: "#2A0D14" }} textStyle={{ color: "#FFD9DE" }} onPress={() => router.push("/gift")}>Gift a lì xì</Ghost>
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
    </View>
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
      <View style={[p.glassCard, s.tokens]} accessibilityLiveRegion="polite">
        <Text style={[p.tag, { color: W.green }]}>IN YOUR WALLET ✓</Text>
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
        <Text style={[p.tag, { color: W.gold }]}>SENDING…</Text>
        <Text style={u.body}>Sending your test stocks to {cur.payout?.to ? short(cur.payout.to) : gift ? short(to) : "your wallet"}. Usually under 20 seconds.</Text>
      </View>
    );
  }
  return (
    <View style={[p.glassCard, s.tokens]}>
      {gift && !cur.payout ? (
        <>
          <Text style={[p.tag, { color: W.green }]}>CLAIM YOUR STOCKS</Text>
          <Text style={u.body}>Get these as test tokens in a Solana wallet (devnet). Whoever claims first gets them.</Text>
          <TextInput value={addr} onChangeText={setAddr} placeholder={wal.address ?? "Your Solana wallet address"} placeholderTextColor={C.faint} style={s.input} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Wallet address to receive the gift" maxLength={50} />
          <Cta onPress={() => run(to)} disabled={!isAddress(to)} color={W.green}>{wal.address && !addr.trim() ? "Send to my connected wallet" : "Send to this wallet"}</Cta>
        </>
      ) : null}
      {err ? (
        <>
          <Text style={[u.body, { color: W.down }]} accessibilityLiveRegion="polite">{err}</Text>
          {!gift || cur.payout ? <Ghost onPress={() => run(cur.payout?.to)}>Try again</Ghost> : null}
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: "center", gap: 14, paddingTop: 20 },
  bigText: { color: C.ink, fontSize: 24, fontWeight: "800", textAlign: "center" },
  errTitle: { color: W.down, fontSize: 22, fontWeight: "800" },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, borderColor: "#1E4D38", borderWidth: 1, backgroundColor: "#0E1A14", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { color: C.ink, fontSize: 11 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stage: { width: 320, height: 330, alignItems: "center", justifyContent: "center" },
  glow: { position: "absolute", width: 300, height: 300, borderRadius: 150 },
  frame: { borderWidth: 2, borderRadius: 22, backgroundColor: W.glass, padding: 18, gap: 12, shadowOpacity: 0.6, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  item: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingTop: 8 },
  ticker: { color: C.ink, fontSize: 34, fontWeight: "800", letterSpacing: -1 },
  usd: { color: C.ink, fontSize: 18 },
  stats: { flexDirection: "row", gap: 10, borderTopColor: C.edge, borderTopWidth: 1, paddingTop: 12 },
  stat: { color: C.ink, fontSize: 22, fontWeight: "800" },
  badge: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#0A0910", borderRadius: 12, padding: 10 },
  tarot: { width: 30, height: 40, borderRadius: 5, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  badgeTitle: { color: C.ink, fontSize: 13, fontWeight: "800" },
  two: { flexDirection: "row", gap: 10 },
  links: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  link: { color: W.green, fontSize: 13, textDecorationLine: "underline" },
  tokens: { gap: 8 },
  tokRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  tokSym: { color: C.ink, fontSize: 16, fontWeight: "800" },
  tokAmt: { color: C.ink, fontSize: 15 },
  input: { borderColor: C.edge, borderWidth: 1, borderRadius: 12, backgroundColor: "#0A0910", color: C.ink, fontSize: 14, paddingHorizontal: 12, paddingVertical: 12 },
});
