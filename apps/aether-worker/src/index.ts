// Aether payout server (devnet only). After someone pays for a pack, the app calls POST /claim with the
// payment signature. We check the payment on chain, work out the same pull the app showed, and mint
// those test stocks (Token-2022, "NVDAx" etc.) plus a soulbound tarot badge to their wallet.
// These are worthless devnet test tokens, not real shares.
import { Keypair, PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import { payoutLines, pullFor, readPayment, isSig, type Line, type Mints, type ParsedTx } from "./claim";
import { Ledger, type Claim, type LedgerOp } from "./ledger";
import { payoutTx } from "./tx";
import { trending } from "./trending";
import mintsJson from "./mints.json";

export { Ledger };

interface RateLimit { limit(o: { key: string }): Promise<{ success: boolean }> }
interface DONamespace { idFromName(n: string): unknown; get(id: unknown): { fetch(url: string, init: RequestInit): Promise<Response> } }
export interface Env {
  TREASURY: string;
  MINTER: string;
  RPC: string;
  /** Secret: a private devnet RPC URL with its key, e.g. Helius. Never commit it. */
  RPC_URL?: string;
  MINTER_SECRET?: string;
  LEDGER: DONamespace;
  PER_IP?: RateLimit;
}

const MINTS = mintsJson as Mints;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...CORS } });

async function rpcAt<T>(url: string, method: string, params: unknown[]): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  } catch {
    throw new RpcError("network");
  }
  // A busy node answers 429 or 5xx, often with a body that isn't JSON.
  if (r.status === 429 || r.status >= 500) throw new RpcError(`http ${r.status}`);
  let j: { result?: T; error?: { message: string } };
  try { j = (await r.json()) as typeof j; } catch { throw new RpcError(`bad body (${r.status})`); }
  if (j.error) throw new RpcError(j.error.message);
  return j.result as T;
}

/** Uses the private RPC (secret RPC_URL, e.g. Helius free devnet) when set; falls back to the public one if it's busy. */
async function rpc<T>(env: Env, method: string, params: unknown[]): Promise<T> {
  if (env.RPC_URL) {
    try { return await rpcAt<T>(env.RPC_URL, method, params); } catch (e) {
      if (!(e instanceof RpcError) || !/^(network|http|bad body)/.test(e.message)) throw e;
      console.warn("private rpc busy, using public", e.message);
    }
  }
  return rpcAt<T>(env.RPC, method, params);
}
class RpcError extends Error {}

async function ledger<T>(env: Env, op: LedgerOp): Promise<T> {
  const stub = env.LEDGER.get(env.LEDGER.idFromName("claims"));
  const r = await stub.fetch("https://ledger/", { method: "POST", body: JSON.stringify(op) });
  return (await r.json()) as T;
}

/** Has the payout landed? "yes", "no" (its blockhash expired, so it never will) or "maybe". */
async function landed(env: Env, c: Claim): Promise<"yes" | "no" | "maybe"> {
  const st = await rpc<{ value: ({ err: unknown; confirmationStatus?: string } | null)[] }>(env, "getSignatureStatuses", [[c.payoutSig], { searchTransactionHistory: true }]);
  const s = st.value[0];
  if (s && !s.err && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return "yes";
  if (s?.err) return "no";
  const height = await rpc<number>(env, "getBlockHeight", [{ commitment: "confirmed" }]);
  return height > c.lastValid ? "no" : "maybe";
}

const view = (c: Claim, lines: Line[]) => ({
  state: c.state, to: c.to, payoutSig: c.payoutSig,
  tokens: lines.map((l) => ({ symbol: l.symbol, mint: l.mint, amount: l.amount.toString(), decimals: l.decimals })),
});

async function claim(req: Request, env: Env): Promise<Response> {
  if (!env.MINTER_SECRET) return json({ error: "The payout server isn't set up yet." }, 503);
  if (!Object.keys(MINTS.stocks).length) return json({ error: "The test stocks haven't been created yet." }, 503);
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.PER_IP && !(await env.PER_IP.limit({ key: ip })).success) return json({ error: "Too many claims. Try again in a minute." }, 429);
  if (Number(req.headers.get("content-length") ?? 0) > 2000) return json({ error: "Request too large" }, 413);

  let body: { sig?: unknown; to?: unknown };
  try { body = (await req.json()) as typeof body; } catch { return json({ error: "Bad request" }, 400); }
  if (!isSig(body.sig)) return json({ error: "That isn't a payment signature." }, 400);
  const sig = body.sig;

  // 1. The payment, read from the chain. Sign and pack size come from its memo.
  const tx = await rpc<ParsedTx | null>(env, "getTransaction", [sig, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
  const paid = readPayment(tx, env.TREASURY);
  if (!paid.ok) return json({ error: paid.reason }, 422);
  const lines = payoutLines(pullFor(sig, paid.what), MINTS);

  // 2. Already paid out (or on its way)?
  const prev = await ledger<Claim | null>(env, { op: "get", sig });
  if (prev) {
    const l = await landed(env, prev);
    if (l === "yes") {
      const done: Claim = { ...prev, state: "done" };
      if (prev.state !== "done") await ledger(env, { op: "put", sig, claim: done });
      return json(view(done, lines));
    }
    if (l === "maybe") return json(view(prev, lines), 202);
    await ledger(env, { op: "drop", sig, payoutSig: prev.payoutSig });
  }

  // 3. Who gets it: the payer for a pack; for a gift, the wallet the recipient gives us.
  let to: PublicKey;
  if (paid.what.kind === "pack") to = new PublicKey(paid.payer);
  else {
    try { to = new PublicKey(String(body.to ?? "")); } catch { return json({ error: "Give a Solana wallet address to receive the gift." }, 400); }
  }
  if (!PublicKey.isOnCurve(to.toBytes())) return json({ error: "That address can't hold tokens. Use a normal wallet address." }, 400);

  // 4. Build and sign the payout, record it, then send it.
  const minter = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(env.MINTER_SECRET) as number[]));
  if (minter.publicKey.toBase58() !== env.MINTER) return json({ error: "The payout server is misconfigured." }, 500);
  const t = payoutTx(lines, to, minter.publicKey, sig);
  const bh = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>(env, "getLatestBlockhash", [{ commitment: "confirmed" }]);
  t.recentBlockhash = bh.value.blockhash;
  t.sign(minter);
  const payoutSig = bs58.encode(t.signature!);
  const c: Claim = { state: "sending", to: to.toBase58(), payoutSig, lastValid: bh.value.lastValidBlockHeight, at: Date.now() };
  const put = await ledger<{ ok?: true; conflict?: Claim }>(env, { op: "put", sig, claim: c });
  if (put.conflict) return json(view(put.conflict, lines), 202);

  try {
    await rpc(env, "sendTransaction", [t.serialize().toString("base64"), { encoding: "base64", preflightCommitment: "confirmed" }]);
  } catch (e) {
    // A failed preflight means it was never broadcast, so the claim can be tried again.
    if (e instanceof RpcError) await ledger(env, { op: "drop", sig, payoutSig });
    console.error("payout send failed", e instanceof Error ? e.message : e);
    return json({ error: e instanceof RpcError && /insufficient|0x1\b/i.test(e.message) ? "The payout server is out of devnet SOL. Try again later." : "Couldn't send the tokens. Try again." }, 502);
  }

  // 5. Wait a little for it to land; the app asks again if it's slow.
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    if ((await landed(env, c)) === "yes") {
      const done: Claim = { ...c, state: "done" };
      await ledger(env, { op: "put", sig, claim: done });
      return json(view(done, lines));
    }
  }
  return json(view(c, lines), 202);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return json({ ok: true, service: "aether-payout", cluster: "devnet", rpc: env.RPC_URL ? "private" : "public", treasury: env.TREASURY, minter: env.MINTER, ready: Boolean(env.MINTER_SECRET) && Object.keys(MINTS.stocks).length > 0, stocks: Object.keys(MINTS.stocks).length, badges: Object.keys(MINTS.badges).length });
    }
    if (req.method === "GET" && url.pathname === "/mints") return json(MINTS);
    if (req.method === "GET" && url.pathname === "/trending") return trending(req, CORS);
    if (req.method === "POST" && url.pathname === "/claim") {
      try { return await claim(req, env); } catch (e) {
        console.error("claim failed", e instanceof Error ? `${e.name}: ${e.message}` : e);
        return json({ error: e instanceof RpcError ? "Devnet is busy. Try again shortly." : "Something went wrong." }, 500);
      }
    }
    return json({ error: "Not found" }, 404);
  },
};
