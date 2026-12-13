import "server-only";
import { cacheLife } from "next/cache";

/**
 * CoinGecko API, server-side only, so the key never reaches the browser.
 *
 * COINGECKO_API_KEY   the key
 * COINGECKO_API_PLAN  "pro" for paid plans (pro-api.coingecko.com), anything else for Demo keys
 */
const KEY = process.env.COINGECKO_API_KEY?.trim();
const PRO = process.env.COINGECKO_API_PLAN === "pro";
const BASE = PRO ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const KEY_HEADER = PRO ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

/**
 * CoinGecko's on-chain endpoints need a key. In development only, without one, the same on-chain data
 * is read from CoinGecko's public GeckoTerminal API (same paths minus "/onchain", same JSON). In
 * production a missing key is an error.
 */
const DEV_FALLBACK = !KEY && process.env.NODE_ENV !== "production";

export const COINGECKO_SOURCE = KEY ? (PRO ? "CoinGecko API (paid plan)" : "CoinGecko API (demo plan)") : DEV_FALLBACK ? "CoinGecko on-chain data (development, no key)" : "CoinGecko API (no key set)";

export class CoinGeckoError extends Error {
  constructor(
    public status: number,
    path: string
  ) {
    super(`CoinGecko answered ${status} for ${path.split("?")[0]}`);
  }
}

export async function coingecko<T>(path: string): Promise<T> {
  let url = BASE + path;
  const headers: Record<string, string> = { accept: "application/json" };
  if (KEY) headers[KEY_HEADER] = KEY;
  else if (path.startsWith("/onchain/")) {
    if (!DEV_FALLBACK) throw new CoinGeckoError(401, path);
    url = "https://api.geckoterminal.com/api/v2" + path.slice("/onchain".length);
  }
  let res = await fetch(url, { headers });
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 1500));
    res = await fetch(url, { headers });
  }
  if (!res.ok) throw new CoinGeckoError(res.status, path);
  return (await res.json()) as T;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export type TokenData = {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  imageUrl: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  coingeckoId: string | null;
};

type MultiResponse = {
  data: {
    attributes: {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
      image_url: string | null;
      price_usd: string | null;
      total_reserve_in_usd: string | null;
      volume_usd?: { h24?: string | null };
      coingecko_coin_id: string | null;
    };
  }[];
};

/** Price, liquidity and name for up to 30 Solana tokens per call: /onchain/networks/solana/tokens/multi */
export async function getTokens(addresses: string[]): Promise<Record<string, TokenData>> {
  "use cache";
  cacheLife({ stale: 15, revalidate: 15, expire: 600 });
  const out: Record<string, TokenData> = {};
  const sorted = [...new Set(addresses)].sort();
  for (let i = 0; i < sorted.length; i += 30) {
    const chunk = sorted.slice(i, i + 30);
    const body = await coingecko<MultiResponse>(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`);
    for (const { attributes: a } of body.data) {
      out[a.address] = {
        address: a.address,
        name: a.name,
        symbol: a.symbol,
        decimals: a.decimals,
        imageUrl: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
        priceUsd: num(a.price_usd),
        liquidityUsd: num(a.total_reserve_in_usd),
        volume24hUsd: num(a.volume_usd?.h24),
        coingeckoId: a.coingecko_coin_id,
      };
    }
  }
  return out;
}

export type TokenSafety = {
  gtScore: number | null;
  honeypot: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  holders: number | null;
  top10Pct: number | null;
};

/** Trust signals for one token: /onchain/networks/solana/tokens/{address}/info */
export async function getTokenSafety(address: string): Promise<TokenSafety> {
  "use cache";
  cacheLife("hours");
  const { data } = await coingecko<{
    data: {
      attributes: {
        gt_score?: number | null;
        is_honeypot?: string | null;
        mint_authority?: string | null;
        freeze_authority?: string | null;
        holders?: { count?: number | null; distribution_percentage?: { top_10?: string | null } } | null;
      };
    };
  }>(`/onchain/networks/solana/tokens/${address}/info`);
  const a = data.attributes;
  return {
    gtScore: num(a.gt_score),
    honeypot: a.is_honeypot ?? "unknown",
    mintAuthority: a.mint_authority ?? null,
    freezeAuthority: a.freeze_authority ?? null,
    holders: num(a.holders?.count),
    top10Pct: num(a.holders?.distribution_percentage?.top_10),
  };
}

export type Pool = { address: string; name: string; dex: string; liquidityUsd: number; volume24hUsd: number };

/** Pools priced against these set a token's fair price; a pool against another small token doesn't. */
const MAJOR_QUOTES = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "So11111111111111111111111111111111111111112", // SOL
]);

type Ref = { data?: { id?: string } };
const tokenOf = (r?: Ref) => r?.data?.id?.replace(/^solana_/, "") ?? "";

/**
 * Where a token's price is made: /onchain/networks/solana/tokens/{address}/pools, ranked by 24h volume
 * (reported liquidity alone is easy to fake), keeping pools against USDC, USDT or SOL when there are any.
 */
export async function getTopPools(address: string): Promise<Pool[]> {
  "use cache";
  cacheLife("minutes");
  const body = await coingecko<{
    data: {
      attributes: { address: string; name: string; reserve_in_usd: string | null; volume_usd?: { h24?: string | null } };
      relationships?: { dex?: Ref; base_token?: Ref; quote_token?: Ref };
    }[];
  }>(`/onchain/networks/solana/tokens/${address}/pools?page=1&sort=h24_volume_usd_desc`);
  const pools = body.data
    .map((p) => {
      const base = tokenOf(p.relationships?.base_token);
      const quote = tokenOf(p.relationships?.quote_token);
      return {
        address: p.attributes.address,
        name: p.attributes.name,
        dex: tokenOf(p.relationships?.dex),
        liquidityUsd: num(p.attributes.reserve_in_usd) ?? 0,
        volume24hUsd: num(p.attributes.volume_usd?.h24) ?? 0,
        other: base === address ? quote : base,
      };
    })
    .filter((p) => p.volume24hUsd > 0);
  const major = pools.filter((p) => p.other !== address && MAJOR_QUOTES.has(p.other));
  return (major.length ? major : pools)
    .slice(0, 3)
    .map((p) => ({ address: p.address, name: p.name, dex: p.dex, liquidityUsd: p.liquidityUsd, volume24hUsd: p.volume24hUsd }));
}

/** Fiat currencies the price is shown in, by the buyer's own locale. */
export const FIATS = [
  "usd", "eur", "gbp", "jpy", "cny", "inr", "idr", "brl", "mxn", "ngn", "try", "php", "vnd", "krw",
  "aud", "cad", "chf", "sek", "nok", "dkk", "pln", "czk", "huf", "zar", "aed", "sar", "sgd", "myr",
  "thb", "hkd", "twd", "nzd", "ils", "ars", "clp", "cop", "egp", "kes", "uah", "bdt", "pkr", "lkr",
] as const;

/** What one USDC is worth in each fiat currency: /simple/price?ids=usd-coin */
export async function getUsdcFiat(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("minutes");
  const body = await coingecko<Record<string, Record<string, number>>>(
    `/simple/price?ids=usd-coin&vs_currencies=${FIATS.join(",")}`
  );
  return body["usd-coin"] ?? {};
}
