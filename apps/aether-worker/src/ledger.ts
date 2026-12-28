// One Durable Object holds every claim, so a payment can only ever be paid out once.
// Claims are handled one at a time (blockConcurrencyWhile), which closes the double-claim race.

interface DOState { storage: Storage; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> }
interface Storage { get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void>; delete(k: string): Promise<boolean> }

export interface Claim {
  /** "sending": a payout transaction was signed (payoutSig) and may still land. "done": it landed. */
  state: "sending" | "done";
  to: string;
  payoutSig: string;
  lastValid: number;
  at: number;
}

export type LedgerOp =
  | { op: "get"; sig: string }
  | { op: "put"; sig: string; claim: Claim }
  | { op: "drop"; sig: string; payoutSig: string };

const reply = (body: unknown) => new Response(JSON.stringify(body ?? null), { headers: { "content-type": "application/json" } });

export class Ledger {
  constructor(private state: DOState) {}

  async fetch(req: Request): Promise<Response> {
    const r = (await req.json()) as LedgerOp;
    return this.state.blockConcurrencyWhile(async () => {
      const key = `c:${r.sig}`;
      const cur = await this.state.storage.get<Claim>(key);
      if (r.op === "get") return reply(cur);
      if (r.op === "put") {
        // Never replace a payout that may still land with a different one.
        if (cur && cur.payoutSig !== r.claim.payoutSig && (cur.state === "done" || cur.state === "sending")) return reply({ conflict: cur });
        await this.state.storage.put(key, r.claim);
        return reply({ ok: true });
      }
      // drop: forget a payout that provably never landed, so the claim can be retried.
      if (cur && cur.payoutSig === r.payoutSig && cur.state === "sending") await this.state.storage.delete(key);
      return reply({ ok: true });
    });
  }
}
