import { PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { IS_TEST_CHAIN, SWAPS_ENABLED, USDC_DECIMALS, USDC_MINT, WSOL_MINT } from "@/lib/env";
import { POLICY } from "@/lib/policy";
import { COINGECKO_SOURCE, getTokens, type TokenData } from "@/lib/server/coingecko";
import { serverConnection } from "@/lib/server/rpc";

export type Holding = {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  decimals: number;
  /** Raw amount the buyer can spend (SOL keeps a reserve back for fees). */
  amount: string;
  uiAmount: number;
  priceUsd: number | null;
  valueUsd: number | null;
  liquidityUsd: number | null;
  payable: boolean;
  why?: string;
};

const MAX_TOKENS = 90;

/** GET /api/holdings?owner=<wallet>&need=<usdc> — what this wallet could pay with, priced by CoinGecko. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  let owner: PublicKey;
  try {
    owner = new PublicKey(params.get("owner") ?? "");
  } catch {
    return Response.json({ error: "A wallet address is needed." }, { status: 400 });
  }
  const need = Number(params.get("need") ?? "0");
  const conn = serverConnection();

  const [lamports, classic, t22] = await Promise.all([
    conn.getBalance(owner),
    conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID }),
    conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }),
  ]);

  const byMint = new Map<string, { amount: bigint; decimals: number }>();
  for (const { account } of [...classic.value, ...t22.value]) {
    const info = account.data.parsed?.info;
    const amount = BigInt(info?.tokenAmount?.amount ?? "0");
    const decimals: number = info?.tokenAmount?.decimals ?? 0;
    if (amount === BigInt(0) || decimals === 0) continue; // skip empties and NFTs
    const prev = byMint.get(info.mint);
    byMint.set(info.mint, { amount: (prev?.amount ?? BigInt(0)) + amount, decimals });
  }
  const solSpendable = BigInt(Math.max(0, lamports - Math.round(POLICY.solReserve * 1e9)));
  if (solSpendable > BigInt(0)) byMint.set(WSOL_MINT, { amount: solSpendable, decimals: 9 });

  const usdc = USDC_MINT.toBase58();
  let data: Record<string, TokenData> = {};
  let source = COINGECKO_SOURCE;
  if (!IS_TEST_CHAIN) {
    const mints = [...byMint.keys()].slice(0, MAX_TOKENS);
    try {
      data = await getTokens(mints.length ? mints : [usdc]);
    } catch (e) {
      source = `CoinGecko unavailable: ${(e as Error).message}`;
    }
  }

  const holdings: Holding[] = [];
  for (const [mint, { amount, decimals }] of byMint) {
    const isUsdc = mint === usdc;
    const d = data[mint];
    if (!isUsdc && (IS_TEST_CHAIN || !d)) continue;
    const uiAmount = Number(amount) / 10 ** decimals;
    const priceUsd = isUsdc ? (d?.priceUsd ?? 1) : (d?.priceUsd ?? null);
    const valueUsd = priceUsd === null ? null : uiAmount * priceUsd;
    let payable = false;
    let why: string | undefined;
    if (isUsdc) {
      payable = uiAmount + 1e-9 >= need;
      if (!payable) why = "Not enough USDC";
    } else if (!SWAPS_ENABLED) {
      why = "Only on the live site";
    } else if (priceUsd === null) {
      why = "No CoinGecko price";
    } else if ((d?.liquidityUsd ?? 0) < POLICY.minLiquidityUsd) {
      why = "Not traded enough";
    } else if ((d?.volume24hUsd ?? 0) < POLICY.minVolume24hUsd) {
      why = "Too little trading in the last day";
    } else if ((valueUsd ?? 0) < need * (1 + POLICY.maxPremium + POLICY.slippageBps / 10_000)) {
      why = "Not enough to cover it";
    } else {
      payable = true;
    }
    holdings.push({
      mint,
      symbol: isUsdc ? "USDC" : (d?.symbol ?? "?"),
      name: isUsdc ? "USD Coin" : (d?.name ?? mint),
      imageUrl: d?.imageUrl ?? null,
      decimals: isUsdc ? USDC_DECIMALS : decimals,
      amount: amount.toString(),
      uiAmount,
      priceUsd,
      valueUsd,
      liquidityUsd: isUsdc ? null : (d?.liquidityUsd ?? null),
      payable,
      why,
    });
  }
  holdings.sort((a, b) => Number(b.payable) - Number(a.payable) || (b.valueUsd ?? 0) - (a.valueUsd ?? 0));
  return Response.json({ holdings, source, policy: POLICY });
}
