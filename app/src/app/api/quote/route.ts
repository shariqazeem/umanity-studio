import { USDC_DECIMALS, USDC_MINT, SWAPS_ENABLED } from "@/lib/env";
import { judgeQuote, POLICY } from "@/lib/policy";
import { COINGECKO_SOURCE, getTokens, getTokenSafety, getTopPools } from "@/lib/server/coingecko";
import { quoteExactOut } from "@/lib/server/jupiter";

const isMint = (s: string | null): s is string => !!s && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);

/**
 * GET /api/quote?inputMint=<mint>&out=<usdc base units>
 * A Jupiter route that delivers exactly `out` USDC, checked against CoinGecko's price by the fair-price guard.
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const inputMint = params.get("inputMint");
  const out = params.get("out") ?? "";
  if (!SWAPS_ENABLED) return Response.json({ error: "Swaps need mainnet." }, { status: 400 });
  if (!isMint(inputMint) || !/^\d{1,15}$/.test(out)) return Response.json({ error: "Bad request." }, { status: 400 });
  const usdc = USDC_MINT.toBase58();
  if (inputMint === usdc) return Response.json({ swap: false });

  try {
    const [quote, tokens, safety, pools] = await Promise.all([
      quoteExactOut(inputMint, usdc, out, POLICY.slippageBps),
      getTokens([inputMint, usdc]),
      getTokenSafety(inputMint).catch(() => null),
      getTopPools(inputMint).catch(() => []),
    ]);
    const token = tokens[inputMint];
    const inPrice = token?.priceUsd ?? null;
    const usdcPrice = tokens[usdc]?.priceUsd ?? null;
    if (!token) return Response.json({ error: "CoinGecko doesn't know this token." }, { status: 404 });
    const verdict = judgeQuote({
      inAmount: quote.inAmount,
      maxInAmount: quote.otherAmountThreshold,
      inDecimals: token.decimals,
      inPriceUsd: inPrice,
      outAmount: quote.outAmount,
      outDecimals: USDC_DECIMALS,
      outPriceUsd: usdcPrice ?? 1,
    });
    if (verdict.ok && safety?.honeypot === "yes") {
      verdict.ok = false;
      verdict.reason = "CoinGecko flags this token as a scam, so it can't be used.";
    }
    if (verdict.ok && (token.liquidityUsd ?? 0) < POLICY.minLiquidityUsd) {
      verdict.ok = false;
      verdict.reason = "This token isn't traded enough to price fairly.";
    }
    if (verdict.ok && (token.volume24hUsd ?? 0) < POLICY.minVolume24hUsd) {
      verdict.ok = false;
      verdict.reason = "This token has barely traded in the last day, so its price can't be trusted.";
    }
    return Response.json({
      swap: true,
      quote,
      verdict,
      token,
      prices: { inUsd: inPrice, usdcUsd: usdcPrice ?? 1 },
      safety,
      pools,
      route: quote.routePlan.map((r) => r.swapInfo.label).filter(Boolean),
      source: COINGECKO_SOURCE,
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
