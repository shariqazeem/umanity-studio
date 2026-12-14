import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { HAS_FAUCET, IS_LOCALNET, USDC_MINT } from "@/lib/env";
import { keyFrom } from "@/lib/server/keys";
import { allow, visitor } from "@/lib/server/limit";
import { serverConnection } from "@/lib/server/rpc";

/**
 * POST /api/faucet { to } — test chains only: 25 test USDC, plus a little SOL for fees, so the flow can be
 * tried end to end. It runs in development, and on a deployed test chain with NEXT_PUBLIC_TEST_FAUCET=1.
 * It signs with FAUCET_KEYPAIR (the test USDC's mint authority, holding a little devnet SOL, because the
 * public airdrop is rate-limited), or LOCAL_ADMIN_KEYPAIR in development. Deployed, three top-ups an hour each.
 */
export async function POST(req: Request) {
  if (!HAS_FAUCET) return Response.json({ error: "Not available." }, { status: 404 });
  if (process.env.NODE_ENV !== "development" && !allow(`faucet:${visitor(req)}`, 3, 60 * 60_000)) {
    return Response.json({ error: "That's three test top-ups this hour. Try again later." }, { status: 429 });
  }
  const { to } = (await req.json().catch(() => ({}))) as { to?: string };
  let owner: PublicKey;
  try {
    owner = new PublicKey(to ?? "");
  } catch {
    return Response.json({ error: "A wallet address is needed." }, { status: 400 });
  }
  const admin = keyFrom("FAUCET_KEYPAIR") ?? keyFrom("LOCAL_ADMIN_KEYPAIR");
  if (!admin) return Response.json({ error: "No faucet key is set." }, { status: 503 });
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
