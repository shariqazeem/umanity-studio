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
/** Every answer but the refusal of a stranger leaves one line in the deployment's logs, so each night's write, or
 * why it didn't happen, can be read back afterwards. */
function answer(body: Record<string, unknown>, status = 200) {
  const what = body.error ? `${status} ${body.error}` : body.written ? `wrote ${body.day} · ${body.signature}` : `${body.day} already written`;
  console.log(`scribe · ${what}`);
  return Response.json(body, { status });
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const allowed = secret ? req.headers.get("authorization") === `Bearer ${secret}` : process.env.NODE_ENV === "development";
  if (!allowed) return Response.json({ error: "Not allowed." }, { status: 401 });
  const scribe = keyFrom("SCRIBE_KEYPAIR");
  if (!scribe) return answer({ error: "No scribe key is set." }, 503);

  const given = new URL(req.url).searchParams.get("day");
  const index = given ? parseDate(given) : latestDay();
  if (index === null) return answer({ error: "day must be YYYY-MM-DD" }, 400);
  if (index > latestDay()) return answer({ error: `${isoDate(index)} isn't over yet.` }, 400);

  const connection = serverConnection();
  const daily = await fetchDaily(connection);
  if (!daily) return answer({ error: "The daily isn't open on this chain." }, 503);
  if (daily.scribe !== scribe.publicKey.toBase58())
    return answer({ error: "SCRIBE_KEYPAIR isn't the daily's scribe." }, 503);
  const day = dailyPdas.day(index);
  if (await connection.getAccountInfo(day, "confirmed"))
    return answer({ day: isoDate(index), written: false, address: day.toBase58(), note: "Already written." });

  let facts;
  try {
    facts = await factsFor(index);
  } catch (e) {
    return answer({ error: (e as Error).message, retry: true }, 503);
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
  let signature: string;
  try {
    signature = await sendAndConfirmTransaction(connection, tx, [scribe], { commitment: "confirmed" });
  } catch (e) {
    return answer({ day: isoDate(index), error: (e as Error).message.slice(0, 300), retry: true }, 503);
  }
  return answer({ day: isoDate(index), written: true, address: day.toBase58(), signature, facts: JSON.parse(text) });
}
