// Web: Chrome on Android has no wallet extensions, so wallets would only show
// inside Phantom's own browser. Solana Mobile Wallet Adapter adds a Wallet
// Standard wallet there that opens the installed wallet app; discoverWallets()
// in solana.ts picks it up like any other. It does nothing on desktop or iPhone.
import {
  createDefaultAuthorizationCache,
  createDefaultChainSelector,
  createDefaultWalletNotFoundHandler,
  registerMwa,
} from "@solana-mobile/wallet-standard-mobile";
import { CHAIN, type WsWallet } from "./solana";

let done = false;
export function registerMobileWallet() {
  if (done || typeof window === "undefined") return;
  done = true;
  try {
    registerMwa({
      appIdentity: { name: "Aether", uri: window.location.origin, icon: "favicon.ico" },
      authorizationCache: createDefaultAuthorizationCache(),
      chains: [CHAIN],
      chainSelector: createDefaultChainSelector(),
      onWalletNotFound: createDefaultWalletNotFoundHandler(),
    });
  } catch { /* not supported here */ }
}

export function nativeWallets(): WsWallet[] {
  return [];
}
