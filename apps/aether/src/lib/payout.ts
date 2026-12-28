// Asks the Aether payout server to send a paid pull's devnet test tokens to a wallet.
// The server checks the payment on chain itself; this only tells it which payment.
export const PAYOUT_URL = (process.env.EXPO_PUBLIC_AETHER_PAYOUT_URL ?? "").replace(/\/$/, "");
export const payoutOn = Boolean(PAYOUT_URL);

export interface Token { symbol: string; mint: string; amount: string; decimals: number }
export interface PayoutResult { state: "sending" | "done"; to: string; payoutSig: string; tokens: Token[] }

/** Sends the claim, and asks again while the payout is still landing. */
export async function claimTokens(sig: string, to?: string, onSending?: (r: PayoutResult) => void): Promise<PayoutResult> {
  for (let i = 0; i < 8; i++) {
    let res: Response;
    try {
      res = await fetch(`${PAYOUT_URL}/claim`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sig, to }) });
    } catch {
      throw new Error("Couldn’t reach the payout server. Check your connection and try again.");
    }
    const body = (await res.json().catch(() => ({}))) as Partial<PayoutResult> & { error?: string };
    if (res.status === 200 && body.state === "done") return body as PayoutResult;
    if (res.status === 202 && body.payoutSig) { onSending?.(body as PayoutResult); await new Promise((r) => setTimeout(r, 4000)); continue; }
    throw new Error(body.error || "The payout server couldn’t send the tokens.");
  }
  throw new Error("Still landing on devnet. Try again in a minute; it won’t pay twice.");
}

/** "42170" with 6 decimals → "0.04217". */
export function tokenAmount(t: Pick<Token, "amount" | "decimals">): string {
  const n = Number(t.amount) / 10 ** t.decimals;
  return t.decimals === 0 ? String(n) : n.toFixed(6).replace(/\.?0+$/, "");
}
