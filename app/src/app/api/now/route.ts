import { solNow } from "@/lib/server/now";

/** GET /api/now — SOL's price now, by CoinGecko, cached on the server for a minute. Read-only. */
export async function GET() {
  try {
    return Response.json(await solNow(), { headers: { "cache-control": "public, max-age=30, s-maxage=60" } });
  } catch {
    return Response.json({ error: "CoinGecko has no SOL price right now" }, { status: 502 });
  }
}
