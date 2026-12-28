// The connected wallet, shared across screens. Browser wallets on the web
// (plus Android Chrome's wallet apps); on the Android app, the installed wallet
// app through Mobile Wallet Adapter (mobileWallet.ts).
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { balance, connectWallet, discoverWallets, wallets, type WsWallet } from "./solana";
import { nativeWallets, registerMobileWallet } from "./mobileWallet";

interface State { list: WsWallet[]; wallet: WsWallet | null; address: string | null; lamports: number | null }
let state: State = { list: [], wallet: null, address: null, lamports: null };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (p: Partial<State>) => { state = { ...state, ...p }; emit(); };

const LAST = "aether.wallet.v1";
let started = false;
let tried = false;
function start() {
  if (started) return;
  started = true;
  if (Platform.OS !== "web") {
    // Android: the installed wallet app, through Mobile Wallet Adapter.
    const list = nativeWallets();
    set({ list });
    const w = list[0];
    if (!w) return;
    AsyncStorage.getItem(LAST).then((name) => {
      if (name !== w.name) return;
      connectWallet(w, true).then((acc) => { set({ wallet: w, address: acc.address }); refreshBalance(); }).catch(() => {});
    }).catch(() => {});
    return;
  }
  registerMobileWallet();
  discoverWallets(() => {
    set({ list: wallets() });
    if (tried || state.address) return;
    // Quietly reconnect to the wallet used last time, if it still trusts this site.
    AsyncStorage.getItem(LAST).then((name) => {
      const w = name ? wallets().find((x) => x.name === name) : undefined;
      if (!w || tried) return;
      tried = true;
      connectWallet(w, true).then((acc) => { set({ wallet: w, address: acc.address }); refreshBalance(); }).catch(() => {});
    }).catch(() => {});
  });
}

export function useWallet(): State {
  const [, force] = useState(0);
  useEffect(() => {
    start();
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  return state;
}

export async function connect(w: WsWallet) {
  const acc = await connectWallet(w);
  set({ wallet: w, address: acc.address, lamports: null });
  AsyncStorage.setItem(LAST, w.name).catch(() => {});
  refreshBalance();
}

export function disconnect() {
  const w = state.wallet as { features?: Record<string, { disconnect?: () => Promise<void> }> } | null;
  set({ wallet: null, address: null, lamports: null });
  AsyncStorage.removeItem(LAST).catch(() => {});
  w?.features?.["standard:disconnect"]?.disconnect?.().catch(() => {});
}

export async function refreshBalance() {
  if (!state.address) return;
  try { set({ lamports: await balance(state.address) }); } catch { /* keep the old number */ }
}

/** The account object the wallet gave us, needed to sign. */
export function account() {
  const w = state.wallet;
  return w ? w.accounts.find((a) => a.address === state.address) ?? null : null;
}
