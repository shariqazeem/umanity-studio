/**
 * The rules for paying with a token you hold. Every number here is shown to the buyer.
 */
export const POLICY = {
  /** A token needs at least this much liquidity across its pools, by CoinGecko, to be offered. */
  minLiquidityUsd: 50_000,
  /** …and at least this much traded in the last 24 hours, which is harder to fake than liquidity. */
  minVolume24hUsd: 5_000,
  /** A swap may cost at most this much more than CoinGecko's market price for the same tokens. */
  maxPremium: 0.02,
  /** Slippage allowed on the swap itself. */
  slippageBps: 50,
  /** SOL kept back for fees and the receipt's rent when paying with SOL. */
  solReserve: 0.01,
} as const;

export type Verdict = {
  ok: boolean;
  /** What the swap takes, at CoinGecko's price. */
  marketValueUsd: number;
  /** What the edition receives. */
  payUsd: number;
  /** marketValueUsd / payUsd - 1. */
  premium: number;
  /** The same, if the swap fills at the worst price slippage allows. */
  worstPremium: number;
  reason?: string;
};

/**
 * The fair-price guard. Compares a swap quote with CoinGecko's market price and refuses routes that
 * would cost the buyer more than POLICY.maxPremium over the market.
 */
export function judgeQuote(q: {
  inAmount: string;
  maxInAmount: string;
  inDecimals: number;
  inPriceUsd: number | null;
  outAmount: string;
  outDecimals: number;
  outPriceUsd: number | null;
  priceImpactPct?: string;
}): Verdict {
  const payUsd = (Number(q.outAmount) / 10 ** q.outDecimals) * (q.outPriceUsd ?? 1);
  if (!q.inPriceUsd || !Number.isFinite(q.inPriceUsd)) {
    return { ok: false, marketValueUsd: 0, payUsd, premium: 0, worstPremium: 0, reason: "CoinGecko has no price for this token right now." };
  }
  const marketValueUsd = (Number(q.inAmount) / 10 ** q.inDecimals) * q.inPriceUsd;
  const worstValueUsd = (Number(q.maxInAmount) / 10 ** q.inDecimals) * q.inPriceUsd;
  const premium = marketValueUsd / payUsd - 1;
  const worstPremium = worstValueUsd / payUsd - 1;
  const ok = premium <= POLICY.maxPremium;
  return {
    ok,
    marketValueUsd,
    payUsd,
    premium,
    worstPremium,
    reason: ok
      ? undefined
      : `This swap would cost ${(premium * 100).toFixed(1)}% more than CoinGecko's market price. The limit is ${(POLICY.maxPremium * 100).toFixed(0)}%.`,
  };
}
