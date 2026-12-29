import { afterEach, describe, expect, it, vi } from "vitest";
import XSTOCKS from "./xstocks-mainnet.json";
import { fetchTrending } from "./trending";

const mint = (s: string) => (XSTOCKS as Record<string, string>)[s];

afterEach(() => vi.unstubAllGlobals());

describe("trending", () => {
  it("has a mainnet address for all 36 xStocks", () => {
    expect(Object.keys(XSTOCKS)).toHaveLength(36);
  });

  it("ranks the xStocks by the size of today's move and drops unknown tokens", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      [mint("NVDAx")]: { usdPrice: 142.83, priceChange24h: 3.6712 },
      [mint("UBERx")]: { usdPrice: 80.1, priceChange24h: -5.2 },
      [mint("KOx")]: { usdPrice: 70, priceChange24h: 0.1 },
      someOtherToken: { usdPrice: 1, priceChange24h: 99 },
      [mint("AAPLx")]: null,
    }))));
    const t = await fetchTrending();
    expect(t.movers.map((m) => m.ticker)).toEqual(["UBERx", "NVDAx", "KOx"]);
    expect(t.movers[1]).toEqual({ ticker: "NVDAx", change: 3.67, price: 142.83 });
  });

  it("fails clearly when the price service has nothing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    await expect(fetchTrending()).rejects.toThrow();
  });
});
