import { COINGECKO_SOURCE, getUsdcFiat } from "@/lib/server/coingecko";

/** GET /api/fiat — one USDC in each supported fiat currency, by CoinGecko. */
export async function GET() {
  try {
    return Response.json({ rates: await getUsdcFiat(), source: COINGECKO_SOURCE });
  } catch (e) {
    return Response.json({ rates: {}, error: (e as Error).message }, { status: 502 });
  }
}
