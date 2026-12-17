// Tarot spreads: pick a spread, hold a question, shuffle, then turn the cards
// one by one. Params: ?spread=yesno|ppf|bond|cross  ?them=Name (bond spread).
// Finished readings save themselves to "Past readings" on this phone.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Animated, Easing, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, PressableScale, Shine, SoundToggle, Starfield, success, thud, useReducedMotion } from "@/components/motion";
import { Divider, Inlay, Rosette } from "@/components/Ornament";
import { TarotCard } from "@/components/TarotCard";
import { sfx } from "@/lib/sound";
import { cardText, decodeReading, draw, SPREADS, spreadById, summary, type Drawn, type Spread } from "@/lib/tarot";
import { clearTarot, deleteTarot, getTarot, saveTarot, useTarotHistory, type SavedTarot } from "@/lib/tarotHistory";
import { C, F } from "@/lib/theme";

type Phase = "pick" | "ready" | "shuffling" | "read" | "history" | "past";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Tarot() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ spread?: string; them?: string }>();
  const them = params.them?.trim() || undefined;
  const [spread, setSpread] = useState<Spread>(() => spreadById(params.spread));
  const [phase, setPhase] = useState<Phase>(params.spread ? "ready" : "pick");
  const [question, setQuestion] = useState("");
  const [cards, setCards] = useState<Drawn[]>([]);
  const [up, setUp] = useState<boolean[]>([]);
  const [round, setRound] = useState(0);
  // What the cards on the table belong to (a live draw, or a past reading).
  const [readSpread, setReadSpread] = useState<Spread>(spread);
  const [readQ, setReadQ] = useState("");
  const [readThem, setReadThem] = useState<string | undefined>(them);
  const [pastId, setPastId] = useState<string | null>(null);
  const [savedRound, setSavedRound] = useState(-1);
  const { items } = useTarotHistory();

  const choose = (sp: Spread) => { setSpread(sp); setPhase("ready"); };
  const shuffle = () => { thud(); setPhase("shuffling"); };
  const deal = useCallback(() => {
    const d = draw(spread.positions.length);
    setCards(d);
    setUp(d.map(() => false));
    setReadSpread(spread);
    setReadQ(question.trim());
    setReadThem(them);
    setPastId(null);
    setRound((r) => r + 1);
    setPhase("read");
  }, [spread, question, them]);
  const turn = (i: number) => setUp((u) => u.map((x, j) => (j === i ? true : x)));
  // Staggered so each card gets its own flip sound; timers die with the screen.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const turnAll = () => {
    up.forEach((x, i) => { if (!x) timers.current.push(setTimeout(() => turn(i), i * 260)); });
  };
  const stopTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const home = () => (params.spread ? "ready" : "pick");
  const back = () => {
    stopTimers();
    if (phase === "pick" || (params.spread && phase === "ready")) router.back();
    else if (phase === "ready") setPhase("pick");
    else if (phase === "history") setPhase(home());
    else if (phase === "past") setPhase("history");
    else setPhase("ready");
  };

  const labelFor = (i: number) => (readSpread.id === "bond" && i === 1 && readThem ? readThem : readSpread.positions[i].label);

  const saveRound = () => {
    saveTarot({ spread: readSpread.id, question: readQ, them: readThem, cards });
    setSavedRound(round);
  };

  const openPast = (item: SavedTarot) => {
    const d = decodeReading(item.spread, item.cards);
    if (!d) return;
    stopTimers();
    setReadSpread(d.spread);
    setCards(d.cards);
    setUp(d.cards.map(() => false));
    setReadQ(item.question);
    setReadThem(item.them);
    setPastId(item.id);
    setRound((r) => r + 1);
    setPhase("past");
    // Turn them over one by one, like the first time.
    d.cards.forEach((_, i) => timers.current.push(setTimeout(() => turn(i), 650 + i * 280)));
  };

  const removePast = () => {
    const id = pastId;
    if (!id) return;
    Alert.alert("Delete this reading?", "It's removed from this phone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { thud(); deleteTarot(id); stopTimers(); setPastId(null); setPhase(items.length > 1 ? "history" : home()); } },
    ]);
  };

  const clearAll = () =>
    Alert.alert("Delete all past readings?", "Every saved reading is removed from this phone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete all", style: "destructive", onPress: () => { thud(); clearTarot(); setPhase(home()); } },
    ]);

  const pastLink = items.length > 0 && (
    <PressableScale onPress={() => setPhase("history")} style={s.pastLink} accessibilityLabel={`Past readings, ${items.length}`}>
      <Text style={s.pastLinkText}>☾  Past readings</Text>
      <Text style={s.rowCount}>{items.length}</Text>
    </PressableScale>
  );

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={40} />
      <ScrollView
        contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.topBar}>
          <PressableScale onPress={back} style={s.icon} accessibilityLabel="Back"><Text style={s.backText}>‹</Text></PressableScale>
          <Text style={s.topTitle}>Tarot</Text>
          <SoundToggle style={s.icon} />
        </View>

        {phase === "pick" && <Pick onChoose={choose} extra={pastLink} />}

        {phase === "ready" && (
          <FadeIn key="ready" style={{ gap: 16 }}>
            <View style={s.center}>
              <Text style={s.spreadGlyph}>{spread.glyph}</Text>
              <Text style={s.h1}>{spread.name}</Text>
              <Text style={s.lede}>{spread.id === "bond" && them ? `Think of you and ${them}.` : spread.ask}</Text>
            </View>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              placeholder={spread.id === "yesno" ? "Will it work out?" : "Your question (optional)"}
              placeholderTextColor={C.mute}
              maxLength={120}
              style={s.input}
              returnKeyType="done"
              accessibilityLabel="Your question"
            />
            <Deck shuffling={false} onDone={() => {}} />
            <PressableScale onPress={shuffle} style={s.cta} accessibilityLabel="Shuffle and draw">
              <Shine /><Text style={s.ctaText}>Shuffle and draw</Text>
            </PressableScale>
            {!params.spread && (
              <PressableScale onPress={() => setPhase("pick")} style={s.ghost} accessibilityLabel="Choose another spread">
                <Text style={s.ghostText}>Another spread</Text>
              </PressableScale>
            )}
            {params.spread ? pastLink : null}
          </FadeIn>
        )}

        {phase === "shuffling" && (
          <View style={[s.center, { paddingTop: 40, gap: 24 }]}>
            <Deck shuffling onDone={deal} />
            <Text style={s.incant}>Shuffling…</Text>
          </View>
        )}

        {phase === "read" && (
          <Reading
            key={round}
            mode="live"
            spread={readSpread}
            cards={cards}
            up={up}
            question={readQ}
            labelFor={labelFor}
            onTurn={turn}
            onTurnAll={turnAll}
            onComplete={saveRound}
            saved={savedRound === round}
            onAgain={() => { setPhase("shuffling"); thud(); }}
            onOther={() => { setQuestion(""); setPhase(home()); }}
          />
        )}

        {phase === "history" && <History items={items} onOpen={openPast} onClear={clearAll} />}

        {phase === "past" && pastId && getTarot(pastId) && (
          <Reading
            key={round}
            mode="past"
            at={getTarot(pastId)!.at}
            spread={readSpread}
            cards={cards}
            up={up}
            question={readQ}
            labelFor={labelFor}
            onTurn={turn}
            onTurnAll={turnAll}
            onAgain={() => { stopTimers(); setPhase("history"); }}
            onOther={removePast}
          />
        )}
      </ScrollView>
    </View>
  );
}

function Pick({ onChoose, extra }: { onChoose: (sp: Spread) => void; extra?: ReactNode }) {
  return (
    <View style={{ gap: 14 }}>
      <FadeIn>
        <View style={s.center}>
          <Rosette size={120} opacity={0.5} />
          <Text style={s.h1}>Choose a spread</Text>
          <Text style={s.lede}>Hold a question in mind. The deck is the 22 Major Arcana.</Text>
        </View>
      </FadeIn>
      {extra ? <FadeIn delay={120}>{extra}</FadeIn> : null}
      {SPREADS.map((sp, i) => (
        <FadeIn key={sp.id} delay={200 + i * 110}>
          <PressableScale onPress={() => onChoose(sp)} style={s.spreadRow} accessibilityLabel={`${sp.name}. ${sp.blurb}`}>
            <Text style={s.rowGlyph}>{sp.glyph}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.rowName}>{sp.name}</Text>
              <Text style={s.small}>{sp.blurb}</Text>
            </View>
            <Text style={s.rowCount}>{sp.positions.length}</Text>
          </PressableScale>
        </FadeIn>
      ))}
    </View>
  );
}

/** A small stack of card backs. When `shuffling`, it riffles and then calls onDone. */
function Deck({ shuffling, onDone }: { shuffling: boolean; onDone: () => void }) {
  const [vals] = useState(() => [0, 1, 2, 3, 4].map(() => new Animated.Value(0)));
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!shuffling) return;
    if (reduced) { const t = setTimeout(onDone, 300); return () => clearTimeout(t); }
    const pass = (dir: number) => Animated.stagger(70, vals.map((v, i) =>
      Animated.sequence([
        Animated.timing(v, { toValue: (i % 2 ? -1 : 1) * dir, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ])));
    const anim = Animated.sequence([pass(1), pass(-1), pass(1)]);
    const ticks = [0, 520, 1040].map((ms) => setTimeout(() => sfx("flip"), ms));
    anim.start(({ finished }) => { if (finished) onDone(); });
    return () => { anim.stop(); ticks.forEach(clearTimeout); };
  }, [shuffling, reduced, vals, onDone]);

  return (
    <View style={s.deck}>
      {vals.map((v, i) => {
        const translateX = v.interpolate({ inputRange: [-1, 1], outputRange: [-58, 58] });
        const rotate = v.interpolate({ inputRange: [-1, 1], outputRange: ["-9deg", "9deg"] });
        return (
          <Animated.View key={i} style={[s.deckCard, { top: -i * 2, left: i * 1.5, transform: [{ translateX }, { rotate }] }]}>
            <View style={s.deckInner}><Rosette size={70} opacity={0.75} /></View>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** A spread on the table. "live": you turn the cards, then it saves itself.
 *  "past": a saved reading; the cards turn over by themselves. */
function Reading({ mode, at, spread, cards, up, question, labelFor, onTurn, onTurnAll, onComplete, saved, onAgain, onOther }: {
  mode: "live" | "past"; at?: string;
  spread: Spread; cards: Drawn[]; up: boolean[]; question: string;
  labelFor: (i: number) => string;
  onTurn: (i: number) => void; onTurnAll: () => void;
  onComplete?: () => void; saved?: boolean;
  onAgain: () => void; onOther: () => void;
}) {
  const live = mode === "live";
  const completed = useRef(false);
  const { width } = useWindowDimensions();
  const n = cards.length;
  const cardW = n === 1 ? 150 : Math.min(108, Math.floor((width - 32 - 24) / 3));
  const allUp = up.length > 0 && up.every(Boolean);
  const sum = allUp ? summary(spread, cards) : null;

  // Save once per draw. Kept apart from the chime below: saving re-renders the
  // parent, which must not cancel the chime.
  useEffect(() => {
    if (!allUp || !live || completed.current) return;
    completed.current = true;
    onComplete?.();
  }, [allUp, live, onComplete]);
  useEffect(() => {
    if (!allUp || !live) return;
    const t = setTimeout(success, 700);
    return () => clearTimeout(t);
  }, [allUp, live]);

  return (
    <View style={{ gap: 16 }}>
      <FadeIn>
        <View style={s.center}>
          <Text style={s.kicker}>{spread.name}</Text>
          {at ? <Text style={s.small}>{when(at)}</Text> : null}
          {question ? <Text style={s.incant}>“{question}”</Text> : null}
        </View>
      </FadeIn>

      <View style={s.table}>
        {cards.map((d, i) => (
          <FadeIn key={d.card.n} delay={150 + i * 200} from={40} style={{ alignItems: "center", gap: 6, width: cardW }}>
            <Text style={s.pos} numberOfLines={1}>{labelFor(i)}</Text>
            <TarotCard card={d.card} reversed={d.reversed} up={up[i]} width={cardW} onPress={live ? () => onTurn(i) : undefined}
              label={`${labelFor(i)}: face-down card. Tap to turn it.`} />
          </FadeIn>
        ))}
      </View>

      {!allUp && live && (
        <FadeIn delay={150 + n * 200} style={{ alignItems: "center", gap: 8 }}>
          <Text style={s.small}>Tap each card to turn it.</Text>
          {n > 1 && (
            <PressableScale onPress={onTurnAll} style={s.link} accessibilityLabel="Turn all cards">
              <Text style={s.linkText}>Turn them all</Text>
            </PressableScale>
          )}
        </FadeIn>
      )}

      {cards.map((d, i) => up[i] ? (
        <FadeIn key={`m${d.card.n}`} delay={450}>
          <View style={s.card}>
            <View style={s.line}>
              <Text style={s.secTitle}>{labelFor(i)}</Text>
              <Text style={s.small}>{spread.positions[i].hint}</Text>
            </View>
            <Text style={s.cardName}>{d.card.name}{d.reversed ? " · reversed" : ""}</Text>
            <Text style={s.body}>{cardText(d, spread.positions[i])}</Text>
          </View>
        </FadeIn>
      ) : null)}

      {sum && (
        <FadeIn delay={700} style={{ gap: 12 }}>
          <View style={[s.card, s.summary]}>
            <Text style={s.kicker}>The reading</Text>
            <Text style={s.verdict}>{sum.verdict}</Text>
            <Divider />
            {sum.lines.map((l) => <Text key={l} style={s.body}>✦ {l}</Text>)}
          </View>
          {live && saved && <Text style={s.savedNote}>☾ Saved to your past readings</Text>}
          <PressableScale onPress={onAgain} style={s.cta} accessibilityLabel={live ? "Shuffle and draw again" : "Back to past readings"}>
            <Shine /><Text style={s.ctaText}>{live ? "Draw again" : "Back to past readings"}</Text>
          </PressableScale>
          <PressableScale onPress={onOther} style={s.ghost} accessibilityLabel={live ? "New question" : "Delete this reading"}>
            <Text style={live ? s.ghostText : s.deleteText}>{live ? "New question" : "Delete this reading"}</Text>
          </PressableScale>
          <Text style={s.caveat}>Tarot is for reflection, not prediction.</Text>
        </FadeIn>
      )}
    </View>
  );
}

function History({ items, onOpen, onClear }: { items: SavedTarot[]; onOpen: (t: SavedTarot) => void; onClear: () => void }) {
  return (
    <View style={{ gap: 12 }}>
      <FadeIn>
        <View style={s.center}>
          <Text style={s.h1}>Past readings</Text>
          <Text style={s.lede}>Kept on this phone only. Tap one to read it again.</Text>
        </View>
      </FadeIn>
      {items.map((t, i) => {
        const d = decodeReading(t.spread, t.cards);
        if (!d) return null;
        const verdict = summary(d.spread, d.cards).verdict;
        return (
          <FadeIn key={t.id} delay={Math.min(i, 8) * 60}>
            <PressableScale onPress={() => onOpen(t)} style={s.pastRow} accessibilityLabel={`${d.spread.name}, ${when(t.at)}. ${t.question || "No question"}. ${verdict}`}>
              <View style={s.line}>
                <Text style={s.rowName} numberOfLines={1}>{d.spread.name}</Text>
                <Text style={s.small}>{when(t.at)}</Text>
              </View>
              {t.question ? <Text style={s.pastQ} numberOfLines={2}>“{t.question}”</Text> : null}
              <View style={s.mini}>
                {d.cards.map((c, j) => (
                  <View key={j} style={s.miniCard}>
                    <Text style={[s.miniGlyph, c.reversed && { transform: [{ rotate: "180deg" }] }]}>{c.card.glyph}</Text>
                  </View>
                ))}
                <Text style={s.miniVerdict} numberOfLines={1}>{verdict}</Text>
              </View>
            </PressableScale>
          </FadeIn>
        );
      })}
      <PressableScale onPress={onClear} style={s.link} accessibilityLabel="Delete all past readings">
        <Text style={s.deleteText}>Delete all</Text>
      </PressableScale>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, flexGrow: 1 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 2 },
  center: { alignItems: "center", gap: 8 },
  h1: { color: C.ink, fontSize: 26, fontFamily: F.displayBold, textAlign: "center" },
  lede: { color: C.mute, fontSize: 18, lineHeight: 24, fontFamily: F.serif, textAlign: "center" },
  kicker: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 3, textTransform: "uppercase", textAlign: "center" },
  incant: { color: C.ink, fontSize: 19, fontFamily: F.serif, textAlign: "center" },
  spreadGlyph: { color: C.gold, fontSize: 30 },
  spreadRow: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16 },
  rowGlyph: { color: C.gold, fontSize: 22, width: 52, textAlign: "center" },
  rowName: { color: C.ink, fontSize: 16, fontFamily: F.display },
  rowCount: { color: C.rose, fontSize: 13, fontFamily: F.display, borderColor: C.cardEdge, borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  input: { color: C.ink, fontSize: 16, backgroundColor: C.card, borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13 },
  deck: { alignSelf: "center", width: 100, height: 158, marginVertical: 8 },
  deckCard: { position: "absolute", width: 100, height: 158, borderRadius: 9, borderWidth: 1.5, borderColor: C.rose, backgroundColor: C.blue, padding: 5 },
  deckInner: { flex: 1, borderRadius: 6, borderWidth: 1, borderColor: "rgba(240,213,149,0.35)", alignItems: "center", justifyContent: "center" },
  table: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, rowGap: 18 },
  pos: { color: C.gold, fontSize: 12, fontFamily: F.display, letterSpacing: 1 },
  card: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 6 },
  summary: { borderColor: C.rose, alignItems: "stretch" },
  secTitle: { color: C.rose, fontSize: 15, fontFamily: F.display, letterSpacing: 1 },
  cardName: { color: C.gold, fontSize: 17, fontFamily: F.display },
  verdict: { color: C.gold, fontSize: 24, fontFamily: F.displayBold, textAlign: "center" },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 },
  link: { paddingVertical: 6, paddingHorizontal: 10 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 17, alignItems: "center", paddingHorizontal: 12 },
  ctaText: { color: C.onAccent, fontSize: 15, fontFamily: F.displayBold, letterSpacing: 1, textAlign: "center" },
  ghost: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  ghostText: { color: C.ink, fontSize: 15, fontFamily: F.display },
  pastLink: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderColor: C.violet, borderWidth: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: "rgba(27,42,85,0.45)" },
  pastLinkText: { color: C.gold, fontSize: 15, fontFamily: F.display, letterSpacing: 1 },
  pastRow: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  pastQ: { color: C.ink, fontSize: 16, fontFamily: F.serif },
  mini: { flexDirection: "row", alignItems: "center", gap: 6 },
  miniCard: { width: 24, height: 36, borderRadius: 4, borderWidth: 1, borderColor: C.rose, backgroundColor: "#100e15", alignItems: "center", justifyContent: "center" },
  miniGlyph: { color: C.gold, fontSize: 13 },
  miniVerdict: { color: C.mute, fontSize: 13, flex: 1, marginLeft: 6 },
  savedNote: { color: C.mute, fontSize: 13, textAlign: "center" },
  deleteText: { color: C.warn, fontSize: 15, fontFamily: F.display, textAlign: "center" },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
