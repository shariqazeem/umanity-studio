import fs from "node:fs";
import os from "node:os";
import { Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { IS_LOCALNET, USDC_MINT } from "@/lib/env";
import { serverConnection } from "@/lib/server/rpc";

/** POST /api/faucet { to } — local chain only: 2 SOL and 25 test USDC, so the flow can be tried end to end. */
export async function POST(req: Request) {
  if (!IS_LOCALNET || process.env.NODE_ENV !== "development") {
    return Response.json({ error: "Not available." }, { status: 404 });
  }
  const { to } = (await req.json().catch(() => ({}))) as { to?: string };
  let owner: PublicKey;
  try {
    owner = new PublicKey(to ?? "");
  } catch {
    return Response.json({ error: "A wallet address is needed." }, { status: 400 });
  }
  const file = (process.env.LOCAL_ADMIN_KEYPAIR ?? "").replace(/^~/, os.homedir());
  const admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
  const conn = serverConnection();
  const sig = await conn.requestAirdrop(owner, 2 * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig, "confirmed");
  const ata = await getOrCreateAssociatedTokenAccount(conn, admin, USDC_MINT, owner);
  await mintTo(conn, admin, USDC_MINT, ata.address, admin, 25_000_000);
  return Response.json({ ok: true });
}
