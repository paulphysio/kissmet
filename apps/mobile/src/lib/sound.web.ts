// Web version of the sound layer (sound.ts is used on phones): soft taps,
// bells, swishes and a heartbeat, no background music. Browsers block audio until the
// first tap, and Safari on iPhone ignores volume on <audio>, so this plays
// through Web Audio instead: it unlocks on the first tap or key and keeps the
// soft volumes.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Asset } from "expo-asset";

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
let unlocked = false;
let ctx: AudioContext | null = null;
const buffers: Partial<Record<Sfx, AudioBuffer>> = {};
const subs = new Set<(v: boolean) => void>();

function context(): AudioContext | null {
  if (ctx) return ctx;
  const AC = typeof window !== "undefined"
    ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    : undefined;
  if (!AC) return null;
  try { ctx = new AC(); } catch { ctx = null; }
  return ctx;
}

async function load(name: Sfx): Promise<void> {
  if (buffers[name]) return;
  const c = context();
  if (!c) return;
  try {
    const uri = Asset.fromModule(SOURCES[name]).uri;
    const data = await (await fetch(uri)).arrayBuffer();
    // The callback form also works on older Safari.
    buffers[name] = await new Promise<AudioBuffer>((res, rej) => c.decodeAudioData(data, res, rej));
  } catch {}
}

/** Plays a short effect from the start. Never throws. */
export function sfx(name: Sfx) {
  if (!on || !started || !unlocked) return;
  const c = context();
  const buf = buffers[name];
  if (!c || !buf) { load(name); return; }
  try {
    const src = c.createBufferSource();
    const gain = c.createGain();
    gain.gain.value = VOLUME[name];
    src.buffer = buf;
    src.connect(gain).connect(c.destination);
    src.start();
  } catch {}
}

// The first tap or key press is the only moment a browser allows sound to start.
function unlock() {
  const c = context();
  if (!c) return;
  // Older iPhones also need a sound started inside the tap itself.
  try {
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(c.destination);
    s.start(0);
  } catch {}
  c.resume().then(() => {
    if (unlocked) return;
    unlocked = true;
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("touchend", unlock, true);
    window.removeEventListener("keydown", unlock, true);
  }).catch(() => {});
}

/** Call once at startup: loads the mute choice and waits for the first tap. */
export async function startSound() {
  if (started || typeof window === "undefined") return;
  started = true;
  try { on = (await AsyncStorage.getItem(KEY)) !== "off"; } catch {}
  subs.forEach((f) => f(on));
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("touchend", unlock, true);
  window.addEventListener("keydown", unlock, true);
  // Decode the effects early so the first tap can already play one.
  for (const k of Object.keys(SOURCES) as Sfx[]) load(k);
}

export function setSoundOn(v: boolean) {
  on = v;
  subs.forEach((f) => f(v));
  AsyncStorage.setItem(KEY, v ? "on" : "off").catch(() => {});
  if (v) { unlock(); sfx("select"); }
}

export function useSoundOn() {
  const [v, setV] = useState(on);
  useEffect(() => {
    subs.add(setV);
    return () => { subs.delete(setV); };
  }, []);
  return v;
}
