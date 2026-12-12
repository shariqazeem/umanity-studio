import { PublicKey } from "@solana/web3.js";
import { USDC_DECIMALS, USDC_MINT, SWAPS_ENABLED } from "@/lib/env";
import { judgeQuote } from "@/lib/policy";
import { getTokenPrice, getTokens } from "@/lib/server/coingecko";
import { swapInstructions, type JupiterQuote } from "@/lib/server/jupiter";

/**
 * POST /api/swap { quote, user }
 * Re-runs the fair-price guard with a fresh CoinGecko price, then returns the swap's instructions so the
 * browser can put them in one transaction with the pre-order.
 */
export async function POST(req: Request) {
  if (!SWAPS_ENABLED) return Response.json({ error: "Swaps need mainnet." }, { status: 400 });
  const body = (await req.json().catch(() => null)) as { quote?: JupiterQuote; user?: string } | null;
  const quote = body?.quote;
  try {
    new PublicKey(body?.user ?? "");
  } catch {
    return Response.json({ error: "A wallet address is needed." }, { status: 400 });
  }
  const usdc = USDC_MINT.toBase58();
  if (!quote || quote.outputMint !== usdc || quote.swapMode !== "ExactOut") {
    return Response.json({ error: "Only exact-out swaps into USDC are allowed." }, { status: 400 });
  }
  try {
    const [tokens, inPrice, usdcPrice] = await Promise.all([
      getTokens([quote.inputMint]),
      getTokenPrice(quote.inputMint),
      getTokenPrice(usdc),
    ]);
    const token = tokens[quote.inputMint];
    const verdict = judgeQuote({
      inAmount: quote.inAmount,
      maxInAmount: quote.otherAmountThreshold,
      inDecimals: token?.decimals ?? 0,
      inPriceUsd: inPrice ?? token?.priceUsd ?? null,
      outAmount: quote.outAmount,
      outDecimals: USDC_DECIMALS,
      outPriceUsd: usdcPrice ?? 1,
    });
    if (!token || !verdict.ok) {
      return Response.json({ error: verdict.reason ?? "The price moved. Get a new quote.", verdict }, { status: 409 });
    }
    const ixs = await swapInstructions(quote, body!.user!);
    return Response.json(ixs);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
