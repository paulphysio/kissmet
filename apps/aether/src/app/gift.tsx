// Gift a lì xì: pay for a pack on devnet and get a link your friend opens.
// The link carries the payment signature; their app checks it on chain
// before they can rip it.
import { useState } from "react";
import { Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SIGNS, type Sign } from "@kissmet/engine";
import { Chip, FadeIn, H1, Page, tick, u } from "@/components/ui";
import { Cta, Envelope, Ghost, MONO, p } from "@/components/packs";
import { TIERS, type Tier } from "@/lib/gacha";
import { confirm, LAMPORTS_PER_USD, pay, TREASURY } from "@/lib/solana";
import { account, refreshBalance, useWallet } from "@/lib/wallet";
import { C, W } from "@/lib/theme";

const SITE = "https://physionerdy-aether.expo.app";
const nonce = () => Array.from({ length: 6 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");

export default function Gift() {
  const wal = useWallet();
  const [to, setTo] = useState("");
  const [sign, setSign] = useState<Sign>("Aries");
  const [note, setNote] = useState("");
  const [tier, setTier] = useState<Tier>(10);
  const [kind, setKind] = useState<"sealed" | "exact">("sealed");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const canPay = Boolean(wal.address && wal.wallet && TREASURY);

  const make = async (paid: boolean) => {
    setErr(""); setCopied(false);
    const n = nonce();
    const params: Record<string, string> = { s: sign, t: String(tier), k: kind, n };
    if (to.trim()) params.to = to.trim().slice(0, 40);
    if (note.trim()) params.note = note.trim().slice(0, 140);
    try {
      if (paid) {
        const acc = account();
        if (!wal.wallet || !acc) throw new Error("Connect a wallet first.");
        setBusy("Approve in your wallet…");
        const sig = await pay(wal.wallet, acc, tier * LAMPORTS_PER_USD, `aether:gift:${sign}:${tier}:${kind}:${n}`);
        setBusy("Confirming on devnet…");
        await confirm(sig);
        refreshBalance();
        params.sig = sig;
        params.from = acc.address;
      }
      const origin = Platform.OS === "web" && typeof window !== "undefined" ? window.location.origin : SITE;
      setLink(`${origin}/open?${new URLSearchParams(params).toString()}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn’t make the gift.");
    } finally {
      setBusy("");
    }
  };

  const send = async () => {
    const msg = `${to.trim() || "Hey"}, I sent you a lì xì: a surprise stock pack on Aether. Open it here: ${link}`;
    if (Platform.OS === "web") {
      if (typeof navigator !== "undefined" && navigator.share) { try { await navigator.share({ text: msg }); return; } catch { return; } }
      try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
      return;
    }
    Share.share({ message: msg }).catch(() => {});
  };

  if (link) {
    return (
      <Page title="Gift a lì xì">
        <FadeIn style={{ alignItems: "center", gap: 14 }}>
          <Envelope sign={sign} w={150} label={`$${tier} · LÌ XÌ`} />
          <H1 style={{ textAlign: "center" }}>Your lì xì is ready</H1>
          <Text style={[u.small, { textAlign: "center" }]}>
            {link.includes("sig=") ? "Paid on devnet. Whoever opens the link first on their phone rips it." : "Practice gift: no payment, so anyone can open it."}
          </Text>
        </FadeIn>
        <FadeIn delay={120} style={{ gap: 10 }}>
          <Text selectable style={[s.link, MONO]} numberOfLines={3}>{link}</Text>
          <Cta onPress={send} color={W.gold}>{Platform.OS === "web" && !(typeof navigator !== "undefined" && "share" in navigator) ? "Copy link" : "Send link"}</Cta>
          {copied ? <Text style={[u.small, { textAlign: "center", color: W.green }]}>Link copied.</Text> : null}
          <Ghost onPress={() => { setLink(""); setNote(""); setTo(""); }}>Make another</Ghost>
        </FadeIn>
      </Page>
    );
  }

  return (
    <Page title="Gift a lì xì">
      <FadeIn style={s.hero}>
        <Envelope sign={sign} w={110} label={`$${tier}`} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={s.title}>Send a pack they rip open</Text>
          <Text style={u.small}>Their sign picks the pool. They keep the stocks or cash out.</Text>
        </View>
      </FadeIn>

      <FadeIn delay={60} style={{ gap: 6 }}>
        <Text style={s.lbl}>To (.skr handle, name or wallet)</Text>
        <TextInput value={to} onChangeText={setTo} placeholder="@minh.skr" placeholderTextColor={C.faint} style={s.input} autoCapitalize="none" accessibilityLabel="Who it’s for" maxLength={40} />
      </FadeIn>

      <FadeIn delay={100} style={{ gap: 6 }}>
        <Text style={s.lbl}>Their sign</Text>
        <View style={s.chips}>{SIGNS.map((x) => <Chip key={x} on={x === sign} onPress={() => setSign(x)}>{x}</Chip>)}</View>
      </FadeIn>

      <FadeIn delay={140} style={{ gap: 6 }}>
        <Text style={s.lbl}>Your note</Text>
        <TextInput value={note} onChangeText={setNote} placeholder="Mercury’s retrograde. Stop buying memecoins." placeholderTextColor={C.faint} style={s.input} accessibilityLabel="Your note" maxLength={140} />
      </FadeIn>

      <FadeIn delay={180} style={{ gap: 10 }}>
        <View style={s.seg} accessibilityRole="radiogroup" accessibilityLabel="Pack size">
          {TIERS.map((t) => (
            <Pressable key={t} onPress={() => { tick(); setTier(t); }} accessibilityRole="radio" accessibilityState={{ checked: t === tier }} style={[s.segBtn, t === tier && s.segOn]}>
              <Text style={[s.segText, MONO, t === tier && { color: "#07060B" }]}>${t}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.seg} accessibilityRole="radiogroup" accessibilityLabel="Gift type">
          {(["sealed", "exact"] as const).map((k) => (
            <Pressable key={k} onPress={() => { tick(); setKind(k); }} accessibilityRole="radio" accessibilityState={{ checked: k === kind }} style={[s.segBtn, k === kind && { backgroundColor: "#2A0D14" }]}>
              <Text style={[s.segText, { fontSize: 13 }, k === kind && { color: "#FFD9DE" }]}>{k === "sealed" ? "Sealed pack" : `Exact $${tier} in stock`}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={u.small}>{kind === "sealed" ? "A real pull: could be less or more than the price, up to the jackpot." : "No luck involved: they get the full amount, only which stocks is the surprise."}</Text>
      </FadeIn>

      <FadeIn delay={220} style={{ gap: 10 }}>
        {busy ? <Text style={[u.body, { textAlign: "center" }]}>{busy}</Text> : null}
        {err ? <Text style={{ color: W.down, fontSize: 13 }}>{err}</Text> : null}
        {canPay ? <Cta onPress={() => make(true)} disabled={Boolean(busy)} color={W.gold}>{`Pay $${tier} and make the link`}</Cta> : null}
        <Ghost onPress={() => make(false)} disabled={Boolean(busy)}>{canPay ? "Practice gift (no payment)" : "Make a practice gift link"}</Ghost>
        {!canPay ? <Text style={[p.faint, { textAlign: "center" }]}>Connect a devnet wallet on the packs screen to send a paid gift.</Text> : null}
      </FadeIn>
    </Page>
  );
}

const s = StyleSheet.create({
  hero: { flexDirection: "row", gap: 14, alignItems: "center" },
  title: { color: C.ink, fontSize: 20, fontWeight: "800" },
  lbl: { color: C.mute, fontSize: 12 },
  input: { borderColor: C.edge, borderWidth: 1, borderRadius: 12, backgroundColor: W.glass, color: C.ink, fontSize: 15, paddingHorizontal: 12, paddingVertical: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  seg: { flexDirection: "row", borderColor: C.edge, borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  segBtn: { flex: 1, height: 46, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: C.ink },
  segText: { color: C.ink, fontSize: 14, fontWeight: "800" },
  link: { color: C.mute, fontSize: 12, borderColor: C.edge, borderWidth: 1, borderRadius: 12, padding: 12 },
});
