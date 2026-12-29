// Today's xStock moves, from the payout server's /trending (which reads the
// real xStocks on Solana mainnet through Jupiter, cached for 15 minutes), and
// the hook that turns them into your basket for the day.
import { useEffect, useMemo, useState } from "react";
import { signOf, type Sign } from "@kissmet/engine";
import { luckyNumber, todaysBasket, type Basket, type Lucky, type Move, type Pick } from "./basket";
import { PAYOUT_URL } from "./payout";
import { chartOf, useStore } from "./store";

export interface TrendingState { moves: Move[] | null; at: string | null; loading: boolean }

let cache: { moves: Move[]; at: string; got: number } | null = null;
let inflight: Promise<void> | null = null;
const subs = new Set<() => void>();
const FRESH = 10 * 60_000;

function load() {
  if (!PAYOUT_URL || inflight || (cache && Date.now() - cache.got < FRESH)) return;
  inflight = fetch(`${PAYOUT_URL}/trending`)
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { at?: string; movers?: Move[] } | null) => {
      if (j?.movers?.length) cache = { moves: j.movers.map(({ ticker, change }) => ({ ticker, change })), at: j.at ?? "", got: Date.now() };
    })
    .catch(() => { /* offline: the basket falls back to the sign's own order */ })
    .finally(() => { inflight = null; subs.forEach((f) => f()); });
}

export function useTrending(): TrendingState {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    subs.add(f);
    load();
    return () => { subs.delete(f); };
  }, []);
  return { moves: cache?.moves ?? null, at: cache?.at ?? null, loading: Boolean(inflight) && !cache };
}

/** Today's date on this device, YYYY-MM-DD. */
export const localToday = () => new Intl.DateTimeFormat("en-CA").format(new Date());

export interface Today { basket: Basket; lucky: Lucky; mySign: Sign | null; trending: TrendingState; pick: Pick }

/** Your basket for today: your sign (or the one picked), your lucky number, today's moves. */
export function useToday(sign?: Sign | null): Today {
  const { me } = useStore();
  const trending = useTrending();
  const mySign = useMemo<Sign | null>(() => { const c = me && chartOf(me); return c?.lon.Sun !== undefined ? signOf(c.lon.Sun) : null; }, [me]);
  const today = localToday();
  const lucky = luckyNumber(me?.date, today);
  const s = sign ?? mySign ?? "Leo";
  const basket = useMemo(() => todaysBasket(s, lucky.n, trending.moves), [s, lucky.n, trending.moves]);
  return { basket, lucky, mySign, trending, pick: { lucky: lucky.n, basket: basket.tickers } };
}
