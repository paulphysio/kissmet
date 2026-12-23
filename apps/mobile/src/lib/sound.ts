// Soothing sound layer: soft effects (taps, bells, swishes, a heartbeat) (no background
// music). Respects the phone's silent switch, mixes with other apps, and
// remembers the mute choice.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

const SOURCES = {
  tap: require("../../assets/sounds/tap.wav"),
  select: require("../../assets/sounds/select.wav"),
  chime: require("../../assets/sounds/chime.wav"),
  flip: require("../../assets/sounds/flip.wav"),
  whoosh: require("../../assets/sounds/whoosh.wav"),
  crack: require("../../assets/sounds/crack.wav"),
  sparkle: require("../../assets/sounds/sparkle.wav"),
  pop: require("../../assets/sounds/pop.wav"),
  heart: require("../../assets/sounds/heart.wav"),
  message: require("../../assets/sounds/message.wav"),
  oops: require("../../assets/sounds/oops.wav"),
} as const;
export type Sfx = keyof typeof SOURCES;

const VOLUME: Record<Sfx, number> = {
  tap: 0.18, select: 0.35, chime: 0.45, flip: 0.4, whoosh: 0.22, crack: 0.5,
  sparkle: 0.3, pop: 0.25, heart: 0.55, message: 0.35, oops: 0.3,
};
const KEY = "kissmet.sound.v1";

let on = true;
let started = false;
const players: Partial<Record<Sfx, AudioPlayer>> = {};
const subs = new Set<(v: boolean) => void>();

function player(name: Sfx): AudioPlayer | null {
  try {
    players[name] ??= createAudioPlayer(SOURCES[name]);
    return players[name]!;
  } catch {
    return null;
  }
}

/** Plays a short effect from the start. Never throws. */
export function sfx(name: Sfx) {
  if (!on || !started) return;
  const p = player(name);
  if (!p) return;
  try {
    p.volume = VOLUME[name];
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}

/** Call once at startup: loads the mute choice, sets the audio mode, preloads the effects. */
export async function startSound() {
  if (started) return;
  started = true;
  try { on = (await AsyncStorage.getItem(KEY)) !== "off"; } catch {}
  subs.forEach((f) => f(on));
  try {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false });
  } catch {}
  for (const k of Object.keys(SOURCES) as Sfx[]) player(k);
}

export function setSoundOn(v: boolean) {
  on = v;
  subs.forEach((f) => f(v));
  AsyncStorage.setItem(KEY, v ? "on" : "off").catch(() => {});
  if (v) sfx("select");
}

export function useSoundOn() {
  const [v, setV] = useState(on);
  useEffect(() => {
    subs.add(setV);
    return () => { subs.delete(setV); };
  }, []);
  return v;
}
