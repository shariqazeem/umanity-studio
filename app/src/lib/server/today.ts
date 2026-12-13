import "server-only";
import { cacheLife } from "next/cache";
import { fetchDaily, fetchDayRecord, fetchDayRecords, factsOfRecord, recordOf } from "@/lib/client/daily";
import { viewOf, type DayView } from "@/lib/day";
import { factsFor, yearOfDays } from "./days";
import { serverConnection } from "./rpc";

/** The daily's settings on this chain, or null before it opens. */
export async function dailyState() {
  "use cache";
  cacheLife("minutes");
  return fetchDaily(serverConnection());
}

/**
 * One finished day. Its record when the scribe has written it on Solana (the record is the truth), otherwise
 * CoinGecko's facts by the same rule. Null if neither has it yet.
 */
export async function dayView(index: number): Promise<DayView | null> {
  "use cache";
  cacheLife({ stale: 20, revalidate: 20, expire: 3600 });
  const record = await fetchDayRecord(serverConnection(), index).catch(() => null);
  if (record) return viewOf(factsOfRecord(record), recordOf(record));
  try {
    return viewOf(await factsFor(index));
  } catch {
    return null;
  }
}

/** Every finished day of a year: CoinGecko's history, with the written days' records in their place. */
export async function yearView(year: number, firstDay: number | null): Promise<DayView[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  const days = await yearOfDays(year);
  if (firstDay === null || !days.length) return days;
  const from = Math.max(firstDay, days[0].index);
  const records = await fetchDayRecords(serverConnection(), from, days[days.length - 1].index).catch(() => new Map());
  return days.map((d) => {
    const r = records.get(d.index);
    return r ? viewOf(factsOfRecord(r), recordOf(r)) : d;
  });
}
