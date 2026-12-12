import fs from "node:fs";
import os from "node:os";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { IS_LOCALNET, IS_TEST_CHAIN, USDC_MINT } from "@/lib/env";
import { serverConnection } from "@/lib/server/rpc";

/**
 * POST /api/faucet { to } — test chains, development only: 25 test USDC, plus a little SOL for fees,
 * so the flow can be tried end to end. On devnet the SOL comes from the studio's test key, because
 * the public airdrop is rate-limited.
 */
export async function POST(req: Request) {
  if (!IS_TEST_CHAIN || process.env.NODE_ENV !== "development") {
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
  if (IS_LOCALNET) {
    const sig = await conn.requestAirdrop(owner, 2 * LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
  } else if ((await conn.getBalance(owner)) < 0.01 * LAMPORTS_PER_SOL) {
    const tx = new Transaction().add(
      SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: owner, lamports: 0.02 * LAMPORTS_PER_SOL }),
    );
    await sendAndConfirmTransaction(conn, tx, [admin], { commitment: "confirmed" });
  }
  const ata = await getOrCreateAssociatedTokenAccount(conn, admin, USDC_MINT, owner);
  await mintTo(conn, admin, USDC_MINT, ata.address, admin, 25_000_000);
  return Response.json({ ok: true });
}
