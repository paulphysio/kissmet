// Web: Chrome on Android has no wallet extensions, so wallets would only show
// inside Phantom's own browser. Solana Mobile Wallet Adapter adds a Wallet
// Standard wallet there that opens the installed wallet app; discoverWallets()
// in solana.ts picks it up like any other. It is only downloaded on Android
// phones, so desktop and iPhone don't pay for its size.
import { CHAIN, type WsWallet } from "./solana";

let done = false;
export function registerMobileWallet() {
  if (done || typeof window === "undefined" || typeof navigator === "undefined") return;
  done = true;
  if (!/Android/i.test(navigator.userAgent)) return;
  import("@solana-mobile/wallet-standard-mobile")
    .then((m) => m.registerMwa({
      appIdentity: { name: "Aether", uri: window.location.origin, icon: "favicon.ico" },
      authorizationCache: m.createDefaultAuthorizationCache(),
      chains: [CHAIN],
      chainSelector: m.createDefaultChainSelector(),
      onWalletNotFound: m.createDefaultWalletNotFoundHandler(),
    }))
    .catch(() => { /* not supported here */ });
}

export function nativeWallets(): WsWallet[] {
  return [];
}
