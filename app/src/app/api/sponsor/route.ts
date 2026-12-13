import { PublicKey, Transaction } from "@solana/web3.js";
import { latestDay } from "@/lib/day";
import { BEAR_COLOURS } from "@/lib/day";
import { collectInstruction, dailyPdas, fetchBear, joinInstruction, onShelf, fetchDaily } from "@/lib/client/daily";
import { keyFrom } from "@/lib/server/keys";
import { allow, visitor } from "@/lib/server/limit";
import { serverConnection } from "@/lib/server/rpc";

/**
 * POST /api/sponsor { owner, colour?, collect? } builds the free part of the daily with the studio paying:
 *   colour    a new bear in that colour (0 cherry … 4 caramel), its rent paid by the studio
 *   collect   the day that just ended, onto the owner's shelf
 * Both can go in one transaction. The studio's sponsor key pays the fee and signs first; the owner signs and
 * sends it from their wallet. It only ever signs transactions it builds here, holding these two instructions.
 */
export async function POST(req: Request) {
  const sponsor = keyFrom("SPONSOR_KEYPAIR");
  if (!sponsor) return Response.json({ error: "Free collecting isn't set up here yet." }, { status: 503 });
  const who = visitor(req);
  if (!allow(`any:${who}`, 60, 10 * 60_000))
    return Response.json({ error: "Too many requests from this network. Try again in a few minutes." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { owner?: string; colour?: number; collect?: boolean };
  let owner: PublicKey;
  try {
    owner = new PublicKey(body.owner ?? "");
  } catch {
    return Response.json({ error: "A wallet address is needed." }, { status: 400 });
  }
  const connection = serverConnection();
  const [daily, bear] = await Promise.all([fetchDaily(connection), fetchBear(connection, owner)]);
  if (!daily) return Response.json({ error: "The daily isn't open on this chain." }, { status: 503 });

  const tx = new Transaction();
  if (!bear) {
    const colour = Number(body.colour);
    if (!Number.isInteger(colour) || colour < 0 || colour >= BEAR_COLOURS.length)
      return Response.json({ error: "Pick a colour for your bear." }, { status: 400 });
    if (!allow(`bear:${who}`, 20, 60 * 60_000))
      return Response.json({ error: "Lots of new bears from this network in the last hour. Try again a little later." }, { status: 429 });
    tx.add(await joinInstruction(connection, sponsor.publicKey, owner, colour));
  }
  if (body.collect) {
    const index = latestDay();
    if (!(await connection.getAccountInfo(dailyPdas.day(index), "confirmed")))
      return Response.json({ error: "Today's card isn't on Solana yet. It's written just after midnight UTC." }, { status: 409 });
    if (bear && onShelf(bear, daily.firstDay, index))
      return Response.json({ error: "Your bear already has today's card." }, { status: 409 });
    tx.add(await collectInstruction(connection, owner, index));
  }
  if (!tx.instructions.length) return Response.json({ error: "Nothing to do." }, { status: 400 });

  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  tx.feePayer = sponsor.publicKey;
  tx.recentBlockhash = blockhash;
  tx.partialSign(sponsor);
  return Response.json({
    transaction: tx.serialize({ requireAllSignatures: false }).toString("base64"),
    lastValidBlockHeight,
  });
}
