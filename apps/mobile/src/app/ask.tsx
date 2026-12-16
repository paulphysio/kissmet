// Ask about your match: instant free answers from the chips, typed questions
// through the chat server. Short, casual, bullet-point answers.
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bestDates, compatibility, dailyFacts } from "@kissmet/engine";
import { FadeIn, PressableScale, SoundToggle, Starfield, tap, useReducedMotion } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { freeAnswer, QUICK, type Answer, type QuestionId } from "@/lib/answers";
import { askServer, CHAT_URL, ChatError, FREE_PER_DAY, usedToday } from "@/lib/chat";
import { getPair } from "@/lib/pair";
import { sfx } from "@/lib/sound";
import { C, F } from "@/lib/theme";

interface Msg { id: number; from: "me" | "reader"; text?: string; answer?: Answer }

const localToday = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
const answerText = (a: Answer) => [a.verdict, ...a.bullets, a.tip].join(" ");

function Typing() {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);
  return (
    <View style={[s.bubble, s.reader, s.typing]} accessibilityLabel="Reading">
      {[0, 1, 2].map((i) => {
        const start = i * 0.2;
        const translateY = v.interpolate({ inputRange: [0, start, start + 0.2, start + 0.4, 1], outputRange: [0, 0, -4, 0, 0] });
        const opacity = v.interpolate({ inputRange: [0, start, start + 0.2, start + 0.4, 1], outputRange: [0.4, 0.4, 1, 0.4, 0.4] });
        return <Animated.View key={i} style={[s.dot, { opacity, transform: [{ translateY }] }]} />;
      })}
    </View>
  );
}

function AnswerBubble({ a }: { a: Answer }) {
  return (
    <View style={[s.bubble, s.reader]}>
      <Text style={s.verdict}>{a.verdict}</Text>
      {a.bullets.map((b) => (
        <View key={b} style={s.bulletRow}><Text style={s.bulletDot}>✦</Text><Text style={s.body}>{b}</Text></View>
      ))}
      <Text style={s.tip}>{a.tip}</Text>
    </View>
  );
}

export default function Ask() {
  const insets = useSafeAreaInsets();
  const [pair] = useState(getPair);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const nextId = useRef(1);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const [used, setUsed] = useState(0);
  const [kb, setKb] = useState(0);

  const data = useMemo(() => {
    if (!pair) return null;
    const c = compatibility(pair.a, pair.b);
    const tz = pair.a.birth.tz;
    const today = localToday(tz);
    const [y, m] = today.split("-").map(Number);
    return { c, tz, facts: dailyFacts(c.B.chart, today, tz), dates: bestDates(c.A.chart, c.B.chart, y, m, tz, 3, today) };
  }, [pair]);

  useEffect(() => { usedToday().then(setUsed); }, []);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  if (!pair || !data) return <Redirect href="/" />;
  const B = pair.b.name;
  const left = Math.max(0, FREE_PER_DAY - used);

  const push = (m: Omit<Msg, "id">) => setMsgs((xs) => [...xs, { ...m, id: nextId.current++ }]);
  const reply = (a: Answer) => { sfx("select"); push({ from: "reader", answer: a }); };

  const quick = (id: QuestionId, text: string) => {
    if (typing) return;
    tap();
    push({ from: "me", text });
    setTyping(true);
    // A short pause so it reads like an answer, not a lookup.
    setTimeout(() => { setTyping(false); reply(freeAnswer(id, data.c, data.facts, data.dates)); }, 650 + (msgs.length % 3) * 170);
  };

  const send = async () => {
    const q = input.trim();
    if (!q || typing) return;
    tap();
    setInput("");
    push({ from: "me", text: q });
    if (CHAT_URL && left <= 0) {
      push({ from: "reader", answer: { verdict: "That's your free questions for today.", bullets: ["The quick questions below are always free and unlimited."], tip: "Come back tomorrow for three more." } });
      return;
    }
    setTyping(true);
    const history: { q: string; a: string }[] = [];
    msgs.forEach((m, i) => {
      const next = msgs[i + 1];
      if (m.from === "me" && m.text && next?.answer) history.push({ q: m.text, a: answerText(next.answer) });
    });
    try {
      const a = await askServer(pair.a, pair.b, q, history, data.tz);
      setUsed((n) => n + 1);
      reply(a);
    } catch (e) {
      const msg = e instanceof ChatError ? e.message : "Something went wrong.";
      push({ from: "reader", answer: { verdict: msg, bullets: [], tip: "The quick questions below work offline, any time." } });
    } finally {
      setTyping(false);
    }
  };

  return (
    <View style={s.root}>
      <Inlay top={-140} size={360} />
      <Starfield count={22} />
      <View style={[s.topBar, { paddingTop: insets.top + 8 }]}>
        <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
          <Text style={s.backText}>‹</Text>
        </PressableScale>
        <Text style={s.topTitle} numberOfLines={1}>Ask about {B}</Text>
        <SoundToggle style={s.back} />
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={s.thread}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
      >
        <FadeIn>
          <View style={[s.bubble, s.reader]}>
            <Text style={s.verdict}>Ask me anything about {B}.</Text>
            <Text style={s.body}>Tap a question for an instant answer, or type your own.</Text>
          </View>
        </FadeIn>
        {msgs.map((m) => (
          <FadeIn key={m.id} from={10}>
            {m.from === "me"
              ? <View style={[s.bubble, s.me]}><Text style={s.meText}>{m.text}</Text></View>
              : <AnswerBubble a={m.answer!} />}
          </FadeIn>
        ))}
        {typing && <FadeIn from={6}><Typing /></FadeIn>}
      </ScrollView>

      <View style={[s.bottom, { paddingBottom: (kb || insets.bottom) + 10 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
          {QUICK.map((q) => (
            <PressableScale key={q.id} onPress={() => quick(q.id, q.ask(B))} style={s.chip} haptic={false} accessibilityLabel={q.ask(B)}>
              <Text style={s.chipText}>{q.ask(B)}</Text>
            </PressableScale>
          ))}
        </ScrollView>
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={input}
            onChangeText={(t) => setInput(t.slice(0, 300))}
            placeholder={`Ask anything about ${B}…`}
            placeholderTextColor={C.mute}
            onSubmitEditing={send}
            returnKeyType="send"
            accessibilityLabel="Type a question"
          />
          <PressableScale onPress={send} style={[s.send, (!input.trim() || typing) && { opacity: 0.4 }]} haptic={false} accessibilityLabel="Send">
            <Text style={s.sendText}>↑</Text>
          </PressableScale>
        </View>
        <Text style={s.quota}>
          {CHAT_URL ? `${left} of ${FREE_PER_DAY} free typed questions left today · quick questions are unlimited` : "Quick questions are free and unlimited"}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 6 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1, flexShrink: 1 },
  thread: { paddingHorizontal: 16, paddingVertical: 8, gap: 10 },
  bubble: { borderRadius: 18, padding: 14, maxWidth: "88%", gap: 6 },
  reader: { alignSelf: "flex-start", backgroundColor: "rgba(21,19,27,0.94)", borderColor: C.cardEdge, borderWidth: 1, borderBottomLeftRadius: 6 },
  me: { alignSelf: "flex-end", backgroundColor: C.rose, borderBottomRightRadius: 6 },
  meText: { color: C.onAccent, fontSize: 15, lineHeight: 21 },
  verdict: { color: C.gold, fontSize: 16, fontFamily: F.display, lineHeight: 22 },
  body: { color: C.ink, fontSize: 15, lineHeight: 21, flexShrink: 1 },
  bulletRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  bulletDot: { color: C.rose, fontSize: 10, marginTop: 6 },
  tip: { color: C.ink, fontSize: 17, lineHeight: 22, fontFamily: F.serif, marginTop: 4 },
  typing: { flexDirection: "row", gap: 6, paddingVertical: 16, paddingHorizontal: 18 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.gold },
  bottom: { borderTopColor: C.cardEdge, borderTopWidth: StyleSheet.hairlineWidth, backgroundColor: "rgba(11,10,15,0.96)", paddingTop: 10, gap: 8 },
  chips: { paddingHorizontal: 16, gap: 8 },
  chip: { borderColor: C.rose, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: "rgba(212,175,98,0.08)" },
  chipText: { color: C.gold, fontSize: 14 },
  inputRow: { flexDirection: "row", gap: 8, paddingHorizontal: 16, alignItems: "center" },
  input: { flex: 1, backgroundColor: C.card, color: C.ink, borderColor: C.cardEdge, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, fontSize: 16 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.rose, alignItems: "center", justifyContent: "center" },
  sendText: { color: C.onAccent, fontSize: 20, fontFamily: F.displayBold },
  quota: { color: C.mute, fontSize: 11, textAlign: "center", paddingHorizontal: 16 },
});
