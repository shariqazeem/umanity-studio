import { createHash } from "node:crypto";
import { BN } from "@coral-xyz/anchor";
import { ComputeBudgetProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { canonicalFacts, isoDate, latestDay, numbersOf, parseDate } from "@/lib/day";
import { dailyPdas, fetchDaily } from "@/lib/client/daily";
import { studioProgram } from "@/lib/client/studio";
import { factsFor } from "@/lib/server/days";
import { keyFrom } from "@/lib/server/keys";
import { serverConnection } from "@/lib/server/rpc";

/**
 * GET /api/scribe[?day=YYYY-MM-DD] writes a finished day on Solana: by default the day that just ended. Vercel's cron
 * calls it with `Authorization: Bearer $CRON_SECRET` seven times a day from 00:07 UTC (app/vercel.json; `run` only
 * tells the entries apart). CoinGecko publishes the day's candle up to about 40 minutes after midnight, and a Hobby
 * cron fires anywhere in its hour, so one call could come too early; until then this answers 503. It signs with
 * SCRIBE_KEYPAIR, a key the program lets write days and nothing else. The program refuses a day written twice,
 * so calling it again is harmless.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const allowed = secret ? req.headers.get("authorization") === `Bearer ${secret}` : process.env.NODE_ENV === "development";
  if (!allowed) return Response.json({ error: "Not allowed." }, { status: 401 });
  const scribe = keyFrom("SCRIBE_KEYPAIR");
  if (!scribe) return Response.json({ error: "No scribe key is set." }, { status: 503 });

  const given = new URL(req.url).searchParams.get("day");
  const index = given ? parseDate(given) : latestDay();
  if (index === null) return Response.json({ error: "day must be YYYY-MM-DD" }, { status: 400 });
  if (index > latestDay()) return Response.json({ error: `${isoDate(index)} isn't over yet.` }, { status: 400 });

  const connection = serverConnection();
  const daily = await fetchDaily(connection);
  if (!daily) return Response.json({ error: "The daily isn't open on this chain." }, { status: 503 });
  if (daily.scribe !== scribe.publicKey.toBase58())
    return Response.json({ error: "SCRIBE_KEYPAIR isn't the daily's scribe." }, { status: 503 });
  const day = dailyPdas.day(index);
  if (await connection.getAccountInfo(day, "confirmed"))
    return Response.json({ day: isoDate(index), written: false, address: day.toBase58(), note: "Already written." });

  let facts;
  try {
    facts = await factsFor(index);
  } catch (e) {
    return Response.json({ error: (e as Error).message, retry: true }, { status: 503 });
  }
  const n = numbersOf(facts);
  const text = canonicalFacts(index, n);
  const hash = createHash("sha256").update(text).digest();
  const bn = (v: bigint) => new BN(v.toString());
  const ix = await studioProgram(connection)
    .methods.postDay(index, {
      solOpen: bn(n.solOpen),
      solClose: bn(n.solClose),
      solLow: bn(n.solLow),
      solHigh: bn(n.solHigh),
      solVolume: bn(n.solVolume),
      marketOpen: bn(n.marketOpen),
      marketClose: bn(n.marketClose),
      factsHash: Array.from(hash),
    })
    .accountsPartial({ scribe: scribe.publicKey, daily: dailyPdas.daily(), day })
    .instruction();
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 60_000 }), ix);
  const signature = await sendAndConfirmTransaction(connection, tx, [scribe], { commitment: "confirmed" });
  return Response.json({ day: isoDate(index), written: true, address: day.toBase58(), signature, facts: JSON.parse(text) });
}
