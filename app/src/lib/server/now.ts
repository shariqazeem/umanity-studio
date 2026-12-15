import "server-only";
import { cacheLife } from "next/cache";
import { coingecko } from "./coingecko";

/**
 * SOL's price now, from CoinGecko's /simple/price. Cached on the server for a minute, so every visitor reads the
 * same answer and CoinGecko is asked at most once a minute however many people are looking.
 * It only feeds "today so far": the day's card is still drawn from the daily candle once the day is over.
 */
export async function solNow(): Promise<{ price: number; at: number }> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  const body = await coingecko<{ solana?: { usd?: number; last_updated_at?: number } }>(
    "/simple/price?ids=solana&vs_currencies=usd&include_last_updated_at=true"
  );
  const price = body.solana?.usd;
  if (!price || !Number.isFinite(price) || price <= 0) throw new Error("CoinGecko has no SOL price right now");
  return { price, at: body.solana?.last_updated_at ?? Math.floor(Date.now() / 1000) };
}
