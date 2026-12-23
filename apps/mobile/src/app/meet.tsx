// Meet new people, ranked by compatibility. Opt-in and adults only.
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, PressableScale, Shine, SkeletonCard, SoundToggle, Starfield, oops, success, thud } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { confirmDelete } from "@/lib/confirm";
import {
  accept, block, browse, decline, GENDERS, inbox, joinMeet, leaveMeet, meetMe, MeetError, report, sayHi, useMeet,
  type Gender, type MeetCard, type MeetMe, type ReportReason,
} from "@/lib/meet";
import { useProfiles } from "@/lib/profiles";
import { isAdult, ROOMS_ON } from "@/lib/rooms";
import { C, F, tint } from "@/lib/theme";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "fake", label: "Fake profile" }, { value: "rude", label: "Rude or harassing" },
  { value: "underage", label: "Under 18" }, { value: "spam", label: "Spam or scam" }, { value: "other", label: "Something else" },
];
const errText = (e: unknown) => (e instanceof MeetError ? e.message : "Something went wrong.");

export default function Meet() {
  const insets = useSafeAreaInsets();
  const { ready: profilesReady, profiles } = useProfiles();
  const { ready, joined } = useMeet();
  const me = profiles.find((p) => p.isMe);
  const [editing, setEditing] = useState(false);

  let body: React.ReactNode;
  if (!ROOMS_ON) body = <Note text="Meet switches on once the Kissmet server is set up. Check back soon." />;
  else if (!ready || !profilesReady) body = <SkeletonCard lines={3} />;
  else if (!me) body = <Note text="Add your own details first: your codename, birth date and place." action={["Add yourself", () => router.push("/me")]} />;
  else if (!isAdult(me.draft.date)) body = <Note text="Meet is only for people 18 or over." />;
  else if (!joined || editing) body = <JoinForm onDone={() => setEditing(false)} editing={editing} />;
  else body = <Browse onEdit={() => setEditing(true)} myName={me.draft.name} myDate={me.draft.date} />;

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={24} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Meet</Text>
          <SoundToggle style={s.back} />
        </View>
        {body}
      </ScrollView>
    </View>
  );
}

function Note({ text, action }: { text: string; action?: [string, () => void] }) {
  return (
    <View style={s.card}>
      <Text style={s.body}>{text}</Text>
      {action ? (
        <PressableScale onPress={action[1]} style={s.cta} accessibilityLabel={action[0]}><Shine /><Text style={s.ctaText}>{action[0]}</Text></PressableScale>
      ) : null}
    </View>
  );
}

function Chips<T extends string>({ items, on, toggle }: { items: { value: T; label: string }[]; on: T[]; toggle: (v: T) => void }) {
  return (
    <View style={s.chips}>
      {items.map((x) => {
        const sel = on.includes(x.value);
        return (
          <PressableScale key={x.value} onPress={() => toggle(x.value)} selected={sel} style={[s.chip, sel && s.chipOn]} accessibilityLabel={x.label}>
            <Text style={[s.chipText, sel && s.chipTextOn]}>{x.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

function JoinForm({ onDone, editing }: { onDone: () => void; editing: boolean }) {
  const { profiles } = useProfiles();
  const me = profiles.find((p) => p.isMe)!;
  const [gender, setGender] = useState<Gender | null>(null);
  const [seeking, setSeeking] = useState<Gender[]>([]);
  const [bio, setBio] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!editing) return;
    meetMe().then((r) => { setGender(r.me.gender); setSeeking(r.me.seeking); setBio(r.me.bio); setAgree(true); }).catch(() => {});
  }, [editing]);

  const go = async () => {
    if (!gender || !seeking.length || !agree || busy) return;
    setBusy(true); setErr("");
    try { await joinMeet(me.draft, { gender, seeking, bio }); success(); onDone(); }
    catch (e) { oops(); setErr(errText(e)); }
    setBusy(false);
  };

  return (
    <FadeIn style={{ gap: 14 }}>
      {!editing && (
        <View style={s.card}>
          <Text style={s.title}>Meet people who fit your stars</Text>
          <Text style={s.body}>See other Kissmet members ranked by how well your charts match, and say hi to the ones you like. They can only message you if they say hi back.</Text>
        </View>
      )}
      <View style={s.card}>
        <Text style={s.label}>You’ll appear as</Text>
        <Text style={s.body}>{me.draft.name}, {me.draft.city?.name}. No photos, no real names.</Text>
        <Text style={s.label}>I am</Text>
        <Chips items={GENDERS.map((g) => ({ value: g.value, label: g.label }))} on={gender ? [gender] : []} toggle={(v) => setGender(v)} />
        <Text style={s.label}>Show me</Text>
        <Chips items={GENDERS.map((g) => ({ value: g.value, label: g.plural }))} on={seeking}
          toggle={(v) => setSeeking((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]))} />
        <Text style={s.label}>A line about you (optional)</Text>
        <TextInput style={s.input} value={bio} onChangeText={(t) => setBio(t.slice(0, 140))} placeholder="Night owl, tarot nerd, looking for something real…"
          placeholderTextColor={C.mute} multiline accessibilityLabel="About you" />
        <Text style={s.hint}>{bio.length}/140</Text>
      </View>
      <PressableScale onPress={() => setAgree((a) => !a)} selected={agree} style={[s.agree, agree && s.chipOn]} accessibilityLabel="I agree to the Meet rules">
        <Text style={s.small}>
          {agree ? "✓ " : "○ "}I’m 18 or over. I understand my birth details are stored on the Kissmet server only to score matches and are never shown to anyone, and that I can delete my Meet profile at any time. I’ll be respectful.
        </Text>
      </PressableScale>
      <PressableScale onPress={() => router.push("/privacy")} style={{ alignSelf: "center", paddingVertical: 8 }} accessibilityLabel="Privacy and rules"><Text style={{ color: C.mute, fontSize: 13, textDecorationLine: "underline" }}>Read the privacy notes and rules</Text></PressableScale>
      {err ? <Text style={s.err}>{err}</Text> : null}
      <PressableScale onPress={go} disabled={!gender || !seeking.length || !agree || busy} style={[s.cta, (!gender || !seeking.length || !agree) && { opacity: 0.5 }]}
        accessibilityLabel={editing ? "Save" : "Join Meet"}>
        <Shine /><Text style={s.ctaText}>{busy ? "One moment…" : editing ? "Save" : "Join Meet"}</Text>
      </PressableScale>
    </FadeIn>
  );
}

type Loaded = { people: MeetCard[]; hellos: MeetCard[]; me: MeetMe } | { err: string };
async function load(): Promise<Loaded> {
  try {
    const [b, h, m] = await Promise.all([browse(), inbox(), meetMe()]);
    return { people: b.people, hellos: h.hellos, me: m.me };
  } catch (e) { return { err: errText(e) }; }
}

function Browse({ onEdit, myName, myDate }: { onEdit: () => void; myName: string; myDate: string }) {
  const [tab, setTab] = useState<"people" | "hellos">("people");
  const [people, setPeople] = useState<MeetCard[] | null>(null);
  const [hellos, setHellos] = useState<MeetCard[]>([]);
  const [meInfo, setMeInfo] = useState<MeetMe | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const apply = useCallback((r: Loaded) => {
    if ("err" in r) { setErr(r.err); setPeople((p) => p ?? []); return; }
    setPeople(r.people); setHellos(r.hellos); setMeInfo(r.me); setErr("");
  }, []);
  const refresh = useCallback(() => load().then(apply), [apply]);
  useEffect(() => {
    let live = true;
    load().then((r) => { if (live) apply(r); });
    return () => { live = false; };
  }, [apply]);

  const act = async (f: () => Promise<unknown>, after?: () => void) => {
    try { await f(); after?.(); await refresh(); } catch (e) { oops(); setErr(errText(e)); }
  };
  const leave = () => confirmDelete("Leave Meet?", "Your Meet profile and birth details are deleted from the server. Your chats stay until you delete them.", "Leave",
    () => act(async () => { thud(); await leaveMeet(); }));

  const list = tab === "people" ? people : hellos;
  return (
    <View style={{ gap: 12 }}>
      {meInfo?.hidden ? <Text style={s.err}>Your profile is hidden after reports from other members. Contact Kissmet if you think this is a mistake.</Text> : null}
      <View style={s.tabs}>
        {(["people", "hellos"] as const).map((t) => (
          <PressableScale key={t} onPress={() => setTab(t)} selected={tab === t} style={[s.tab, tab === t && s.chipOn]} accessibilityLabel={t === "people" ? "People" : "Hellos"}>
            <Text style={[s.chipText, tab === t && s.chipTextOn]}>{t === "people" ? "People" : `Hellos${hellos.length ? ` (${hellos.length})` : ""}`}</Text>
          </PressableScale>
        ))}
      </View>
      {err ? <Text style={s.err}>{err}</Text> : null}
      {list === null ? <SkeletonCard lines={3} /> : list.length === 0 ? (
        <Text style={s.empty}>{tab === "people" ? "No one new right now. More people join every day; check back soon." : "No hellos yet. Say hi to someone first, or wait for them to find you."}</Text>
      ) : list.map((p, i) => (
        <FadeIn key={p.id} delay={i * 40}>
          <View style={s.card}>
            <View style={s.head}>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{p.name}, {p.age}</Text>
                <Text style={s.small}>{p.sun} · {p.city}</Text>
              </View>
              {p.score !== undefined ? <Text style={s.score}>{p.score}</Text> : null}
            </View>
            {p.bio ? <Text style={s.body}>{p.bio}</Text> : null}
            <View style={s.row}>
              {tab === "people" ? (
                <PressableScale onPress={() => act(() => sayHi(p, myName, myDate))} disabled={p.said} style={[s.hi, p.said && { opacity: 0.5 }]} accessibilityLabel={p.said ? `Hi sent to ${p.name}` : `Say hi to ${p.name}`}>
                  <Text style={s.hiText}>{p.said ? "Hi sent ✓" : "Say hi"}</Text>
                </PressableScale>
              ) : (
                <>
                  <PressableScale onPress={() => act(async () => { const r = await accept(p, myName, myDate); success(); router.push({ pathname: "/chat", params: { room: r.room } }); })}
                    style={s.hi} accessibilityLabel={`Accept ${p.name}`}><Text style={s.hiText}>Say hi back</Text></PressableScale>
                  <PressableScale onPress={() => act(() => decline(p))} style={s.ghost} accessibilityLabel={`Decline ${p.name}`}><Text style={s.ghostText}>Not for me</Text></PressableScale>
                </>
              )}
              <PressableScale onPress={() => setOpen(open === p.id ? null : p.id)} style={s.ghost} accessibilityLabel={`More options for ${p.name}`}><Text style={s.ghostText}>⋯</Text></PressableScale>
            </View>
            {open === p.id ? (
              <View style={s.more}>
                <PressableScale onPress={() => act(() => block(p.id), () => setOpen(null))} style={s.ghost} accessibilityLabel={`Block ${p.name}`}>
                  <Text style={s.warnText}>Block {p.name}</Text>
                </PressableScale>
                <Text style={s.small}>Report and block:</Text>
                <View style={s.chips}>
                  {REASONS.map((r) => (
                    <PressableScale key={r.value} onPress={() => act(() => report(p.id, r.value), () => setOpen(null))} style={s.chip} accessibilityLabel={`Report: ${r.label}`}>
                      <Text style={s.chipText}>{r.label}</Text>
                    </PressableScale>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </FadeIn>
      ))}
      <View style={s.card}>
        <Text style={s.label}>Stay safe</Text>
        <Text style={s.small}>Never send money or share passwords. Meet in public the first time and tell a friend where you’ll be. Block and report anyone who makes you uncomfortable.</Text>
      </View>
      <View style={s.row}>
        <PressableScale onPress={onEdit} style={s.ghost} accessibilityLabel="Edit my Meet profile"><Text style={s.ghostText}>Edit my Meet profile</Text></PressableScale>
        <PressableScale onPress={leave} style={s.ghost} accessibilityLabel="Leave Meet"><Text style={s.warnText}>Leave Meet</Text></PressableScale>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, gap: 14 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  title: { color: C.gold, fontSize: 20, fontFamily: F.displayBold },
  label: { color: C.gold, fontSize: 12, fontFamily: F.display, letterSpacing: 1.5 },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  hint: { color: C.mute, fontSize: 11, alignSelf: "flex-end" },
  err: { color: C.warn, fontSize: 13, textAlign: "center" },
  empty: { color: C.mute, fontSize: 14, textAlign: "center", padding: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { borderColor: C.rose, backgroundColor: tint(C.rose, 0.16) },
  chipText: { color: C.mute, fontSize: 13, fontFamily: F.display },
  chipTextOn: { color: C.gold },
  input: { color: C.ink, backgroundColor: tint(C.bg, 0.6), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15, minHeight: 64 },
  agree: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, padding: 12 },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 16, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold, letterSpacing: 1 },
  tabs: { flexDirection: "row", gap: 8, justifyContent: "center" },
  tab: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 9 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { color: C.ink, fontSize: 18, fontFamily: F.display },
  score: { color: C.gold, fontSize: 30, fontFamily: F.displayBold },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  hi: { backgroundColor: C.rose, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  hiText: { color: C.onAccent, fontSize: 14, fontFamily: F.display },
  ghost: { paddingHorizontal: 10, paddingVertical: 8 },
  ghostText: { color: C.gold, fontSize: 14, fontFamily: F.display },
  warnText: { color: C.warn, fontSize: 14, fontFamily: F.display },
  more: { gap: 8, borderTopColor: C.cardEdge, borderTopWidth: 1, paddingTop: 8 },
});
