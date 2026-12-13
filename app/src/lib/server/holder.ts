import "server-only";
import { PublicKey } from "@solana/web3.js";
import { dailyPdas, fetchBear, onShelf } from "@/lib/client/daily";
import { studioProgram } from "@/lib/client/studio";
import { BEAR_COLOURS } from "@/lib/day";
import { serverConnection } from "./rpc";

/**
 * A collector's own card of a day, read from the chain: the link only says whose wallet to look at, so nobody can
 * show a number or a foil they don't hold.
 */
export async function holderCard(owner: string | undefined, index: number, firstDay: number | undefined) {
  if (!owner || firstDay === undefined) return null;
  let key: PublicKey;
  try {
    key = new PublicKey(owner);
  } catch {
    return null;
  }
  const connection = serverConnection();
  const [bear, foil] = await Promise.all([
    fetchBear(connection, key).catch(() => null),
    studioProgram(connection).account.foil.fetchNullable(dailyPdas.foil(index, key)).catch(() => null),
  ]);
  if (!bear || !onShelf(bear, firstDay, index)) return null;
  return { owner: key.toBase58(), colour: BEAR_COLOURS[bear.colour] ?? "cherry", number: bear.number, foil: foil?.number };
}
