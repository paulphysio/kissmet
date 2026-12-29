// Gift a lì xì: pay for a pack on devnet and get a link your friend opens.
// The link carries the payment signature; their app checks it on chain
// before they can rip it.
import { useState } from "react";
import { Platform, Pressable, Share, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/components/text";
import type { Sign } from "@kissmet/engine";
import { Em, FadeIn, H1, Page, tick, u, useWide } from "@/components/ui";
import { Cta, Ghost, MONO, p, SignPicker, TierPicker } from "@/components/packs";
import type { Tier } from "@/lib/gacha";
import { confirm, LAMPORTS_PER_USD, pay, TREASURY } from "@/lib/solana";
import { account, refreshBalance, useWallet } from "@/lib/wallet";
import { A, C, F, H } from "@/lib/theme";
import { Pack3D } from "@/three/Pack3D";
import { giftMemo } from "@/lib/memo";
import { useToday } from "@/lib/trending";

const SITE = "https://physionerdy-aether.expo.app";
const nonce = () => Array.from({ length: 6 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");

export default function Gift() {
  const wal = useWallet();
  const wide = useWide();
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
  // The gift carries today's basket for the chosen sign, with your lucky number.
  const { pick } = useToday(sign);

  const make = async (paid: boolean) => {
    setErr(""); setCopied(false);
    const n = nonce();
    const params: Record<string, string> = { s: sign, t: String(tier), k: kind, n, l: String(pick.lucky), b: pick.basket.join(",") };
    if (to.trim()) params.to = to.trim().slice(0, 40);
    if (note.trim()) params.note = note.trim().slice(0, 140);
    try {
      if (paid) {
        const acc = account();
        if (!wal.wallet || !acc) throw new Error("Connect a wallet first.");
        setBusy("Approve in your wallet…");
        const sig = await pay(wal.wallet, acc, tier * LAMPORTS_PER_USD, giftMemo(sign, tier, kind, n, pick));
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

  const preview = (
    <View style={s.preview}>
      <View pointerEvents="none" style={[s.halo, Platform.OS === "web" ? ({ filter: "blur(60px)" } as object) : null]} />
      <Pack3D sign={sign} height={wide ? 380 : 280} fallbackW={wide ? 220 : 150} />
      {note.trim() ? <Text style={s.notePreview} numberOfLines={3}>“{note.trim()}”</Text> : <Text style={[p.small, { textAlign: "center" }]}>Your note appears here.</Text>}
      {to.trim() ? <Text style={[p.tag, { color: A.gold }]}>For {to.trim()}</Text> : null}
    </View>
  );

  if (link) {
    return (
      <Page title="Gift a lì xì">
        <FadeIn style={{ alignItems: "center", gap: 16 }}>
          {preview}
          <H1 style={{ textAlign: "center" }}>Your lì xì <Em>is ready.</Em></H1>
          <Text style={[u.small, { textAlign: "center" }]}>
            {link.includes("sig=") ? "Paid on devnet. Whoever opens the link first rips it." : "Practice gift: no payment, so anyone can open it."}
          </Text>
        </FadeIn>
        <FadeIn delay={120} style={{ gap: 10 }}>
          <Text selectable style={[s.link, MONO]} numberOfLines={3}>{link}</Text>
          <Cta onPress={send}>{Platform.OS === "web" && !(typeof navigator !== "undefined" && "share" in navigator) ? "Copy link" : "Send link"}</Cta>
          {copied ? <Text style={[u.small, { textAlign: "center", color: A.up }]}>Link copied.</Text> : null}
          <Ghost onPress={() => { setLink(""); setNote(""); setTo(""); }}>Make another</Ghost>
        </FadeIn>
      </Page>
    );
  }

  const form = (
    <View style={{ gap: 20 }}>
      <FadeIn style={{ gap: 10 }}>
        <H1 style={wide ? { fontSize: 54, lineHeight: 56 } : null}>Send a pack{"\n"}<Em>they rip open.</Em></H1>
        <Text style={[u.body, { color: C.mute }]}>Their sign picks the pool. They keep the stocks, or cash out.</Text>
      </FadeIn>
      {!wide ? <FadeIn delay={40}>{preview}</FadeIn> : null}
      <FadeIn delay={60} style={{ gap: 8 }}>
        <Text style={p.tag}>To</Text>
        <TextInput value={to} onChangeText={setTo} placeholder="@minh.skr" placeholderTextColor={C.faint} style={s.input} autoCapitalize="none" accessibilityLabel="Who it’s for" maxLength={40} />
      </FadeIn>
      <FadeIn delay={100} style={{ gap: 8 }}>
        <Text style={p.tag}>Their sign</Text>
        <SignPicker value={sign} onChange={setSign} wrap={wide} />
      </FadeIn>
      <FadeIn delay={140} style={{ gap: 8 }}>
        <Text style={p.tag}>Your note</Text>
        <TextInput value={note} onChangeText={setNote} placeholder="Mercury’s retrograde. Stop buying memecoins." placeholderTextColor={C.faint} style={s.input} accessibilityLabel="Your note" maxLength={140} />
      </FadeIn>
      <FadeIn delay={180} style={{ gap: 10 }}>
        <Text style={p.tag}>Pack</Text>
        <TierPicker value={tier} onChange={setTier} />
        <View style={p.seg} accessibilityRole="radiogroup" accessibilityLabel="Gift type">
          {(["sealed", "exact"] as const).map((k) => (
            <Pressable key={k} onPress={() => { tick(); setKind(k); }} accessibilityRole="radio" accessibilityState={{ checked: k === kind }} style={[p.segBtn, { height: 46 }, k === kind && p.segOn]}>
              <Text style={[s.kind, k === kind && { color: C.onInk }]}>{k === "sealed" ? "Sealed pack" : `Exact $${tier} in stock`}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={u.small}>{kind === "sealed" ? "A real pull: could be less or more than the price, up to the top prize." : "No luck involved: they get the full amount, only which stocks is the surprise."}</Text>
      </FadeIn>
      <FadeIn delay={220} style={{ gap: 10 }}>
        {busy ? <Text style={[u.body, { textAlign: "center" }]}>{busy}</Text> : null}
        {err ? <Text style={{ color: A.down, fontSize: 13 }}>{err}</Text> : null}
        {canPay ? <Cta onPress={() => make(true)} disabled={Boolean(busy)}>{`Pay $${tier} and make the link`}</Cta> : null}
        <Ghost onPress={() => make(false)} disabled={Boolean(busy)}>{canPay ? "Practice gift (no payment)" : "Make a practice gift link"}</Ghost>
        {!canPay ? <Text style={[p.faint, { textAlign: "center" }]}>Connect a devnet wallet on the packs screen to send a paid gift.</Text> : null}
      </FadeIn>
    </View>
  );

  return (
    <Page title="Gift a lì xì" wide={wide}>
      {wide ? (
        <View style={s.cols}>
          <View style={{ flex: 1 }}>{form}</View>
          <View style={{ flex: 1 }}><FadeIn delay={120}>{preview}</FadeIn></View>
        </View>
      ) : form}
    </Page>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: "row", gap: 48, alignItems: "flex-start", paddingTop: 12 },
  preview: { alignItems: "center", gap: 18, paddingVertical: 32, paddingHorizontal: 20, borderRadius: 3, borderColor: H.line, borderWidth: 1, backgroundColor: "rgba(255,255,255,0.015)", overflow: "hidden", width: "100%" },
  halo: { position: "absolute", top: "10%", width: 320, height: 320, borderRadius: 160, backgroundColor: A.gold, opacity: 0.07 },
  notePreview: { color: C.ink, fontSize: 21, fontFamily: F.serif, fontStyle: "italic", textAlign: "center", lineHeight: 27, maxWidth: 380 },
  input: { borderColor: H.line, borderWidth: 1, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.35)", color: C.ink, fontSize: 15, paddingHorizontal: 14, paddingVertical: 14 },
  kind: { color: C.ink, fontSize: 13, fontWeight: "500" },
  link: { color: C.mute, fontSize: 12, borderColor: H.line, borderWidth: 1, borderRadius: 3, padding: 14, backgroundColor: "rgba(0,0,0,0.35)" },
});
