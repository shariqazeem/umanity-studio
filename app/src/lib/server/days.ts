import "server-only";
import { cacheLife } from "next/cache";
import { coingecko } from "./coingecko";
import { DAY_SECS, dayStart, isoDate, latestDay, viewOf, type DayFacts, type DayView } from "@/lib/day";

/**
 * Each day's facts, from CoinGecko only:
 *   SOL's open, high, low and close   /coins/solana/ohlc/range, the daily candle (it closes at 00:00 UTC)
 *   SOL's volume for the day          /coins/solana/market_chart/range, the 24h volume at the day's close
 *   the whole market's value          /global/market_cap_chart, at the day's open and close
 */
const HOUR = 3_600_000;

type Candle = [number, number, number, number, number]; // closes at (ms), open, high, low, close
type Point = [number, number]; // ms, value

const secs = (ms: number) => Math.floor(ms / 1000);

/** The point nearest `t`, if one is within an hour of it. */
function nearest(points: Point[], t: number): number | null {
  let best: Point | null = null;
  for (const p of points) if (!best || Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
  return best && Math.abs(best[0] - t) <= HOUR ? best[1] : null;
}

const candlePath = (from: number, to: number) =>
  `/coins/solana/ohlc/range?vs_currency=usd&from=${secs(dayStart(from))}&to=${secs(dayStart(to))}&interval=daily`;
const volumePath = (index: number) =>
  `/coins/solana/market_chart/range?vs_currency=usd&from=${secs(dayStart(index))}&to=${secs(dayStart(index + 1)) + 1800}`;
const marketPath = (days: number) => `/global/market_cap_chart?vs_currency=usd&days=${days}`;

/** How many days back the market chart must reach to include `index`'s open. */
const marketDays = (index: number) => Math.min(365, Math.max(7, latestDay() + 1 - index + 1));

/** One finished day's facts. Throws if CoinGecko doesn't have the whole day yet. */
export async function factsFor(index: number): Promise<DayFacts> {
  "use cache";
  cacheLife("max");
  if (index > latestDay()) throw new Error(`${isoDate(index)} isn't over yet`);
  const [candles, chart, market] = await Promise.all([
    coingecko<Candle[]>(candlePath(index, index + 1)),
    coingecko<{ total_volumes: Point[] }>(volumePath(index)),
    coingecko<{ market_cap_chart: { market_cap: Point[] } }>(marketPath(marketDays(index))),
  ]);
  const candle = candles.find((c) => c[0] === dayStart(index + 1));
  const volume = nearest(chart.total_volumes, dayStart(index + 1));
  const marketOpen = nearest(market.market_cap_chart.market_cap, dayStart(index));
  const marketClose = nearest(market.market_cap_chart.market_cap, dayStart(index + 1));
  if (!candle || volume === null || marketOpen === null || marketClose === null)
    throw new Error(`CoinGecko doesn't have all of ${isoDate(index)} yet`);
  const [, open, high, low, close] = candle;
  return {
    index,
    sol: { open, high, low, close, volume },
    market: { open: marketOpen, close: marketClose },
  };
}

/**
 * Every finished day of a year, from CoinGecko's history: the daily candles (180 days per request) and the market
 * chart. Volume isn't in the archive; a day's own page reads it from the record or factsFor.
 */
export async function yearOfDays(year: number): Promise<DayView[]> {
  "use cache";
  cacheLife("hours");
  const first = Math.floor(Date.UTC(year, 0, 1) / 1000 / DAY_SECS);
  const last = Math.min(Math.floor(Date.UTC(year, 11, 31) / 1000 / DAY_SECS), latestDay());
  if (last < first) return [];
  const ranges: [number, number][] = [];
  for (let a = first; a <= last; a += 179) ranges.push([a, Math.min(a + 179, last + 1)]);
  const [market, ...parts] = await Promise.all([
    coingecko<{ market_cap_chart: { market_cap: Point[] } }>(marketPath(365)),
    ...ranges.map(([a, b]) => coingecko<Candle[]>(candlePath(a, b))),
  ]);
  const byClose = new Map<number, Candle>();
  for (const part of parts) for (const c of part) byClose.set(c[0], c);
  const caps = market.market_cap_chart.market_cap;
  const out: DayView[] = [];
  for (let i = first; i <= last; i++) {
    const c = byClose.get(dayStart(i + 1));
    const mo = nearest(caps, dayStart(i));
    const mc = nearest(caps, dayStart(i + 1));
    if (!c || mo === null || mc === null) continue;
    out.push(
      viewOf({
        index: i,
        sol: { open: c[1], high: c[2], low: c[3], close: c[4], volume: 0 },
        market: { open: mo, close: mc },
      })
    );
  }
  return out;
}

/**
 * What one US dollar was worth in each currency when a day closed: USDC's price in 60 currencies at 00:00 UTC the
 * next morning, from /coins/usd-coin/history. So a past day is shown at its own rate, not today's.
 */
export async function usdRatesAt(index: number): Promise<Record<string, number>> {
  "use cache";
  cacheLife("max");
  const d = new Date(dayStart(index + 1));
  const date = `${String(d.getUTCDate()).padStart(2, "0")}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${d.getUTCFullYear()}`;
  const body = await coingecko<{ market_data?: { current_price?: Record<string, number> } }>(
    `/coins/usd-coin/history?date=${date}&localization=false`
  );
  const p = body.market_data?.current_price ?? {};
  const usd = p.usd;
  if (!usd) return { usd: 1 };
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v / usd]));
}
