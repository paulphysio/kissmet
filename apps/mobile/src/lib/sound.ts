// Soothing sound layer: soft effects plus a quiet ambient drone. Respects the
// phone's silent switch, mixes with other apps, and remembers the mute choice.
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

const SOURCES = {
  tap: require("../../assets/sounds/tap.wav"),
  select: require("../../assets/sounds/select.wav"),
  chime: require("../../assets/sounds/chime.wav"),
  flip: require("../../assets/sounds/flip.wav"),
  ambient: require("../../assets/sounds/ambient.wav"),
} as const;
export type Sfx = Exclude<keyof typeof SOURCES, "ambient">;

const VOLUME: Record<Sfx, number> = { tap: 0.18, select: 0.35, chime: 0.45, flip: 0.4 };
const AMBIENT_VOLUME = 0.16;
const KEY = "kissmet.sound.v1";

let on = true;
let started = false;
const players: Partial<Record<keyof typeof SOURCES, AudioPlayer>> = {};
const subs = new Set<(v: boolean) => void>();

function player(name: keyof typeof SOURCES): AudioPlayer | null {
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

let fade: ReturnType<typeof setInterval> | undefined;
function ambient(play: boolean) {
  const p = player("ambient");
  if (!p) return;
  if (fade) clearInterval(fade);
  try {
    if (play) {
      p.loop = true;
      p.volume = 0;
      p.play();
      // Fade in over ~3 s so it arrives, rather than starts.
      let v = 0;
      fade = setInterval(() => {
        v = Math.min(AMBIENT_VOLUME, v + AMBIENT_VOLUME / 30);
        try { p.volume = v; } catch {}
        if (v >= AMBIENT_VOLUME && fade) clearInterval(fade);
      }, 100);
    } else {
      p.pause();
    }
  } catch {}
}

/** Call once at startup: loads the mute choice, sets the audio mode, starts the drone. */
export async function startSound() {
  if (started) return;
  started = true;
  try { on = (await AsyncStorage.getItem(KEY)) !== "off"; } catch {}
  subs.forEach((f) => f(on));
  try {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false });
  } catch {}
  for (const k of ["tap", "select", "chime", "flip"] as const) player(k);
  if (on) ambient(true);
  // Pause the drone when the app leaves the screen.
  AppState.addEventListener("change", (s) => { if (on) ambient(s === "active"); });
}

export function setSoundOn(v: boolean) {
  on = v;
  subs.forEach((f) => f(v));
  AsyncStorage.setItem(KEY, v ? "on" : "off").catch(() => {});
  ambient(v);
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
