// Phones (native, Android): a Wallet Standard-shaped wallet backed by Solana
// Mobile Wallet Adapter. Connecting or paying opens the installed wallet app
// (Phantom, Solflare…) to approve, then returns here. Because it has the same
// shape as a browser wallet, the rest of the app (wallet.ts, solana.ts) is
// unchanged. The web version is mobileWallet.web.ts.
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { transact } from "@solana-mobile/mobile-wallet-adapter-protocol";
import { b58encode, CHAIN, type WsWallet } from "./solana";

const KEY = "aether.mwa.v1";
const IDENTITY = { name: "Aether", uri: "https://physionerdy-aether.expo.app", icon: "favicon.ico" };

const toB64 = (u: Uint8Array) => { let s = ""; for (const b of u) s += String.fromCharCode(b); return btoa(s); };
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

interface Auth { token: string; address: string; publicKey: number[] }
let auth: Auth | null = null;
let loaded: Promise<void> | null = null;
const load = () => (loaded ??= AsyncStorage.getItem(KEY).then((v) => { if (v) auth = JSON.parse(v) as Auth; }).catch(() => {}));
const save = () => (auth ? AsyncStorage.setItem(KEY, JSON.stringify(auth)) : AsyncStorage.removeItem(KEY)).catch(() => {});

const acct = () => (auth ? { address: auth.address, publicKey: new Uint8Array(auth.publicKey), chains: [CHAIN] as const } : null);

type Session = Parameters<Parameters<typeof transact>[0]>[0];
async function authorize(w: Session) {
  let r;
  try {
    r = await w.authorize({ chain: CHAIN, identity: IDENTITY, auth_token: auth?.token });
  } catch (e) {
    if (!auth?.token) throw e;
    // The wallet forgot us (expired or revoked): ask afresh.
    r = await w.authorize({ chain: CHAIN, identity: IDENTITY });
  }
  const pk = fromB64(r.accounts[0].address);
  auth = { token: r.auth_token, address: b58encode(pk), publicKey: [...pk] };
  save();
}

/** Plain-words messages for what the wallet app can say back. */
function explain(e: unknown): Error {
  const code = (e as { code?: string })?.code ?? "";
  const msg = (e as { message?: string })?.message ?? "";
  if (code === "ERROR_WALLET_NOT_FOUND" || /not found|no.*wallet/i.test(msg)) return new Error("No Solana wallet app found. Install Phantom or Solflare, switch it to Devnet, then try again.");
  if (/declin|cancel|reject/i.test(msg) || code === "ERROR_SESSION_CLOSED" || code === "ERROR_ASSOCIATION_CANCELLED" || code === "ERROR_AUTHORIZATION_FAILED") return new Error("Cancelled in the wallet.");
  return new Error(msg || "The wallet app couldn’t finish. Try again.");
}

const wallet: WsWallet = {
  name: "Wallet app",
  icon: "",
  chains: [CHAIN],
  get accounts() { const a = acct(); return a ? [a] : []; },
  features: {
    "standard:connect": {
      connect: async (o?: { silent?: boolean }) => {
        await load();
        if (!auth && !o?.silent) {
          try { await transact(authorize); } catch (e) { throw explain(e); }
        }
        const a = acct();
        return { accounts: a ? [a] : [] };
      },
    },
    "standard:disconnect": { disconnect: async () => { auth = null; save(); } },
    "solana:signAndSendTransaction": {
      signAndSendTransaction: async (...inputs: { transaction: Uint8Array }[]) => {
        try {
          return await transact(async (w) => {
            await authorize(w);
            const r = await w.signAndSendTransactions({ payloads: inputs.map((i) => toB64(i.transaction)) });
            return r.signatures.map((s) => ({ signature: fromB64(s) }));
          });
        } catch (e) { throw explain(e); }
      },
    },
  },
};

/** The wallets this device can use outside a browser: Android's wallet apps. */
export function nativeWallets(): WsWallet[] {
  return Platform.OS === "android" ? [wallet] : [];
}

/** Web only: lets Android Chrome reach wallet apps (see mobileWallet.web.ts). */
export function registerMobileWallet() {}
