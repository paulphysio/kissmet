// Today's moves for the 36 xStocks: the real tokens on Solana mainnet, priced
// by Jupiter's free, keyless price service. Cached for 15 minutes so every
// visitor shares one lookup. Read only: no keys, no wallet, nothing personal.
import XSTOCKS from "./xstocks-mainnet.json";

const PRICE_URL = "https://lite-api.jup.ag/price/v3?ids=";
const TTL = 15 * 60;

export interface Trending { at: string; source: string; movers: { ticker: string; change: number; price: number }[] }

export async function fetchTrending(): Promise<Trending> {
  const bySym = XSTOCKS as Record<string, string>;
  const byMint = new Map(Object.entries(bySym).map(([sym, mint]) => [mint, sym]));
  const r = await fetch(PRICE_URL + Object.values(bySym).join(","), { headers: { accept: "application/json", "user-agent": "aether-payout/1.0 (devnet demo)" } });
  if (!r.ok) throw new Error(`price service ${r.status}: ${(await r.text()).slice(0, 120)}`);
  const j = (await r.json()) as Record<string, { usdPrice?: number; priceChange24h?: number } | null>;
  const movers = Object.entries(j)
    .filter(([mint, v]) => byMint.has(mint) && v && Number.isFinite(v.priceChange24h) && Number.isFinite(v.usdPrice))
    .map(([mint, v]) => ({ ticker: byMint.get(mint)!, change: Math.round(v!.priceChange24h! * 100) / 100, price: Math.round(v!.usdPrice! * 100) / 100 }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  if (!movers.length) throw new Error("no prices");
  return { at: new Date().toISOString(), source: "Jupiter, Solana mainnet xStocks, last 24h", movers };
}

/** GET /trending, through Cloudflare's cache. */
export async function trending(req: Request, headers: Record<string, string>): Promise<Response> {
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL("/trending", req.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  let body: Trending;
  try { body = await fetchTrending(); } catch (e) {
    console.error("trending failed", e instanceof Error ? e.message : e);
    return new Response(JSON.stringify({ error: "Today's moves are unavailable right now." }), { status: 503, headers: { "content-type": "application/json", ...headers } });
  }
  const res = new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${TTL}`, ...headers } });
  await cache.put(key, res.clone());
  return res;
}
