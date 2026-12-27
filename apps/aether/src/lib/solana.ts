// Just enough Solana for the devnet demo, with no extra packages: base58,
// JSON-RPC calls, a hand-built "transfer + memo" transaction, and the Wallet
// Standard handshake that Phantom, Solflare and Backpack use in browsers.
export const RPC = process.env.EXPO_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
export const CHAIN = "solana:devnet";
/** Where pack payments go. Set EXPO_PUBLIC_AETHER_TREASURY to a devnet address you control. */
export const TREASURY = process.env.EXPO_PUBLIC_AETHER_TREASURY ?? "";
/** Test price: 0.01 devnet SOL per $1 of pack. */
export const LAMPORTS_PER_USD = 10_000_000;
export const LAMPORTS_PER_SOL = 1_000_000_000;
const SYSTEM_PROGRAM = "11111111111111111111111111111111";
const MEMO_PROGRAM = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

// ── base58 ─────────────────────────────────────────────────────────────
const ALPHA = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function b58encode(bytes: Uint8Array): string {
  const digits: number[] = [];
  for (const byte of bytes) {
    let carry = byte;
    for (let j = 0; j < digits.length; j++) { carry += digits[j] * 256; digits[j] = carry % 58; carry = Math.floor(carry / 58); }
    while (carry) { digits.push(carry % 58); carry = Math.floor(carry / 58); }
  }
  let out = "";
  for (const b of bytes) { if (b !== 0) break; out += "1"; }
  for (let i = digits.length - 1; i >= 0; i--) out += ALPHA[digits[i]];
  return out;
}

export function b58decode(s: string): Uint8Array {
  const bytes: number[] = [];
  for (const ch of s) {
    const v = ALPHA.indexOf(ch);
    if (v < 0) throw new Error("bad base58");
    let carry = v;
    for (let j = 0; j < bytes.length; j++) { carry += bytes[j] * 58; bytes[j] = carry & 0xff; carry >>= 8; }
    while (carry) { bytes.push(carry & 0xff); carry >>= 8; }
  }
  let zeros = 0;
  for (const ch of s) { if (ch !== "1") break; zeros++; }
  return new Uint8Array([...new Array(zeros).fill(0), ...bytes.reverse()]);
}

export const isAddress = (s: string) => { try { return b58decode(s).length === 32; } catch { return false; } };
export const short = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;

// ── RPC ────────────────────────────────────────────────────────────────
async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message ?? "RPC error");
  return j.result as T;
}

export const latestBlockhash = () => rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }]).then((r) => r.value.blockhash);
export const balance = (addr: string) => rpc<{ value: number }>("getBalance", [addr, { commitment: "confirmed" }]).then((r) => r.value);

/** Wait until a signature is confirmed (or fails). */
export async function confirm(sig: string, timeoutMs = 60_000): Promise<void> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const r = await rpc<{ value: ({ confirmationStatus?: string; err: unknown } | null)[] }>("getSignatureStatuses", [[sig]]);
    const s = r.value[0];
    if (s?.err) throw new Error("The payment failed on chain.");
    if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return;
    await new Promise((ok) => setTimeout(ok, 1200));
  }
  throw new Error("Timed out waiting for devnet to confirm.");
}

export interface PaymentCheck { ok: boolean; from?: string; lamports?: number; memo?: string; reason?: string }

/** Read a transaction from devnet and check it paid the treasury with our memo. */
export async function checkPayment(sig: string, wantMemo: string, minLamports: number, treasury = TREASURY): Promise<PaymentCheck> {
  type Ix = { program?: string; programId?: string; parsed?: unknown };
  const tx = await rpc<{ meta: { err: unknown } | null; transaction: { message: { instructions: Ix[] } } } | null>(
    "getTransaction", [sig, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }],
  );
  if (!tx) return { ok: false, reason: "Transaction not found on devnet." };
  if (tx.meta?.err) return { ok: false, reason: "That transaction failed." };
  let paid: { from: string; lamports: number } | null = null;
  let memo: string | undefined;
  for (const ix of tx.transaction.message.instructions) {
    const p = ix.parsed as { type?: string; info?: { source: string; destination: string; lamports: number } } | string | undefined;
    if (ix.program === "system" && typeof p === "object" && p?.type === "transfer" && p.info?.destination === treasury) {
      paid = { from: p.info!.source, lamports: p.info!.lamports };
    }
    if ((ix.program === "spl-memo" || ix.programId === MEMO_PROGRAM) && typeof p === "string") memo = p;
  }
  if (!paid) return { ok: false, reason: "It didn’t pay the Aether treasury." };
  if (paid.lamports < minLamports) return { ok: false, reason: "It paid less than the pack price.", ...paid, memo };
  if (memo !== wantMemo) return { ok: false, reason: "Its memo doesn’t match this pack.", ...paid, memo };
  return { ok: true, ...paid, memo };
}

// ── Transaction bytes ─────────────────────────────────────────────────
function compactU16(n: number): number[] {
  const out: number[] = [];
  for (;;) { let b = n & 0x7f; n >>= 7; if (n) b |= 0x80; out.push(b); if (!n) return out; }
}

/** A legacy transaction: pay `lamports` from `from` to `to`, plus a memo. Unsigned (one empty signature slot). */
export function transferWithMemo(from: string, to: string, lamports: number, memo: string, blockhash: string): Uint8Array {
  const keys = [from, to, SYSTEM_PROGRAM, MEMO_PROGRAM].map(b58decode);
  const transfer = new Uint8Array(12);
  const dv = new DataView(transfer.buffer);
  dv.setUint32(0, 2, true);
  dv.setUint32(4, lamports % 2 ** 32, true);
  dv.setUint32(8, Math.floor(lamports / 2 ** 32), true);
  const memoBytes = new TextEncoder().encode(memo);
  const msg: number[] = [
    1, 0, 2, // header: 1 signer, 0 read-only signers, 2 read-only programs
    ...compactU16(keys.length), ...keys.flatMap((k) => [...k]),
    ...b58decode(blockhash),
    ...compactU16(2),
    2, ...compactU16(2), 0, 1, ...compactU16(transfer.length), ...transfer,
    3, ...compactU16(0), ...compactU16(memoBytes.length), ...memoBytes,
  ];
  return new Uint8Array([...compactU16(1), ...new Uint8Array(64), ...msg]);
}

// ── Wallet Standard ────────────────────────────────────────────────────
interface WsAccount { address: string; publicKey: Uint8Array; chains: readonly string[] }
export interface WsWallet {
  name: string;
  icon: string;
  chains: readonly string[];
  accounts: readonly WsAccount[];
  features: Record<string, unknown>;
}
type ConnectFeature = { connect: (o?: { silent?: boolean }) => Promise<{ accounts: readonly WsAccount[] }> };
type SendFeature = { signAndSendTransaction: (...i: { account: WsAccount; chain: string; transaction: Uint8Array }[]) => Promise<{ signature: Uint8Array }[]> };

const found: WsWallet[] = [];
let listening = false;

/** Find browser wallets that speak the Wallet Standard and can send Solana transactions. */
export function discoverWallets(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const register = (...ws: WsWallet[]) => {
    for (const w of ws) if (!found.includes(w) && w.features["solana:signAndSendTransaction"] && w.features["standard:connect"]) found.push(w);
    onChange();
    return () => {};
  };
  const api = { register };
  const onRegister = (e: Event) => (e as CustomEvent<(a: typeof api) => void>).detail?.(api);
  window.addEventListener("wallet-standard:register-wallet", onRegister);
  if (!listening) {
    listening = true;
    window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
  }
  onChange();
  return () => window.removeEventListener("wallet-standard:register-wallet", onRegister);
}
export const wallets = () => [...found];

export async function connectWallet(w: WsWallet, silent = false): Promise<WsAccount> {
  const r = await (w.features["standard:connect"] as ConnectFeature).connect(silent ? { silent: true } : undefined);
  const acc = r.accounts[0] ?? w.accounts[0];
  if (!acc) throw new Error("The wallet didn’t share an account.");
  return acc;
}

/** Ask the wallet to sign and send a devnet payment. Returns the signature (base58). */
export async function pay(w: WsWallet, acc: WsAccount, lamports: number, memo: string): Promise<string> {
  if (!TREASURY) throw new Error("No treasury address is set for this demo.");
  const tx = transferWithMemo(acc.address, TREASURY, lamports, memo, await latestBlockhash());
  const [res] = await (w.features["solana:signAndSendTransaction"] as SendFeature).signAndSendTransaction({ account: acc, chain: CHAIN, transaction: tx });
  return b58encode(res.signature);
}
