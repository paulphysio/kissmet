// The free 2027 New Year card. Pick a sign (or we use yours), see the card,
// share it, and (once Supabase is set up) join the waitlist for stock pulls.
import { useMemo, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/components/text";
import { SIGNS, signOf, type Sign } from "@kissmet/engine";
import { Button, Chip, FadeIn, H1, Page, Tag, u } from "@/components/ui";
import { yearCard, YEAR } from "@/lib/card2027";
import { useCardImage, type ShareResult } from "@/lib/cardImage";
import { chartOf, useStore } from "@/lib/store";
import { joinWaitlist, waitlistOn, type JoinResult } from "@/lib/waitlist";
import { C } from "@/lib/theme";

const NOTE: Record<ShareResult, string> = {
  shared: "Shared. Happy new year.",
  saved: "Saved to your downloads. Post it anywhere.",
  cancelled: "",
  unavailable: "Sharing isn't available on this device.",
  failed: "Couldn't make the image. Try again in a moment.",
};

export default function Card() {
  const { me } = useStore();
  const mine = useMemo<Sign | null>(() => {
    const c = me && chartOf(me);
    return c?.lon.Sun !== undefined ? signOf(c.lon.Sun) : null;
  }, [me]);
  const [picked, setPicked] = useState<Sign | null>(null);
  const sign = picked ?? mine ?? "Aries";
  const usesMe = Boolean(me && sign === mine);
  const d = useMemo(() => yearCard(sign, usesMe ? me!.name : "", usesMe ? me!.date : undefined), [sign, usesMe, me]);
  const card = useCardImage(d);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const go = async () => {
    if (busy || !card.ready) return;
    setBusy(true);
    const r = await card.share();
    setBusy(false);
    setNote(NOTE[r]);
  };

  return (
    <Page title={`${YEAR} card`}>
      <FadeIn><Tag>New year</Tag></FadeIn>
      <FadeIn delay={60}><H1>Your {YEAR},{"\n"}on one card.</H1></FadeIn>
      <FadeIn delay={120}>
        <Text style={[u.body, { color: C.mute }]}>
          A line for your year and the stock basket your sign pulls from. Free to make and share.
        </Text>
      </FadeIn>

      <FadeIn delay={180}>
        <View style={s.chips}>
          {SIGNS.map((x) => (
            <Chip key={x} on={x === sign} onPress={() => { setPicked(x); setNote(""); }}>{x === mine ? `${x} ★` : x}</Chip>
          ))}
        </View>
      </FadeIn>

      <FadeIn delay={240}><View style={s.preview}>{card.preview}</View></FadeIn>

      <FadeIn delay={300} style={{ gap: 12 }}>
        <Button onPress={go} disabled={!card.ready || busy}>{!card.ready ? "Making your card…" : busy ? "One moment…" : card.action}</Button>
        {note ? <Text style={s.note}>{note}</Text> : null}
        <Text style={[u.small, { textAlign: "center" }]}>
          {usesMe ? "Only your first name and sign go on the card, never your birth date or place. " : ""}
          The basket is flavour for the coming stock pulls, not a tip. Not financial advice.
        </Text>
      </FadeIn>

      {waitlistOn ? <Waitlist sign={sign} /> : null}
    </Page>
  );
}

const JOIN: Record<JoinResult, string> = {
  joined: "You’re on the list. We’ll email you once, when pulls open.",
  already: "You’re already on the list.",
  invalid: "That email doesn’t look right.",
  failed: "Couldn’t add you just now. Try again in a moment.",
};

/** Email sign-up for the stock pulls. Only the email and sign are stored. */
function Waitlist({ sign }: { sign: Sign }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<JoinResult | null>(null);
  const done = res === "joined" || res === "already";
  const join = async () => {
    if (busy) return;
    setBusy(true);
    setRes(await joinWaitlist(email, sign));
    setBusy(false);
  };
  return (
    <FadeIn delay={360}>
      <View style={[u.card, { gap: 10 }]}>
        <Text style={u.cardTitle}>Stock pulls are coming</Text>
        <Text style={u.small}>Red-envelope packs with a surprise stock inside, picked from your sign’s basket. Join the waitlist to hear first.</Text>
        {done ? null : (
          <TextInput
            value={email} onChangeText={(t) => { setEmail(t); setRes(null); }} onSubmitEditing={join}
            placeholder="you@email.com" placeholderTextColor={C.faint} style={s.input}
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" inputMode="email"
            accessibilityLabel="Your email"
          />
        )}
        {done ? null : <Button onPress={join} disabled={busy || !email.trim()}>{busy ? "Adding you…" : "Join the waitlist"}</Button>}
        {res ? <Text style={s.note}>{JOIN[res]}</Text> : null}
        <Text style={[u.small, { fontSize: 12 }]}>We keep only your email and sign, use it only to tell you about launch, and never share it.</Text>
      </View>
    </FadeIn>
  );
}

const s = StyleSheet.create({
  input: { borderColor: C.edge, borderWidth: 1, color: C.ink, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  preview: { alignSelf: "center" },
  note: { color: C.ink, fontSize: 14, textAlign: "center" },
});
