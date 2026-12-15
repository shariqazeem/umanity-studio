import "server-only";
import { Connection } from "@solana/web3.js";
import { IS_DEVNET, IS_LOCALNET } from "@/lib/env";

const PUBLIC_RPC = IS_DEVNET ? "https://api.devnet.solana.com" : "https://api.mainnet-beta.solana.com";

/** RPC_URL, when it holds a whole http(s) URL. Anything else (a bare API key, a stray quote) falls back to the public
 *  endpoint, so a bad value slows the site instead of breaking it. The value itself is never logged. */
function providerUrl(): string | null {
  const raw = (process.env.RPC_URL ?? "").trim().replace(/^["']|["']$/g, "");
  if (!raw) return null;
  try {
    const { protocol } = new URL(raw);
    if (protocol === "https:" || protocol === "http:") return raw;
  } catch {
    // not a URL at all
  }
  console.error("RPC_URL is not a whole http(s) URL, so the public endpoint is used. Set it to the provider's full URL.");
  return null;
}

/** Server-side RPC. RPC_URL can hold a keyed provider URL; it never reaches the browser. */
export const SERVER_RPC_URL = IS_LOCALNET ? "http://127.0.0.1:8899" : (providerUrl() ?? PUBLIC_RPC);

let cached: Connection | null = null;
export function serverConnection() {
  cached ??= new Connection(SERVER_RPC_URL, "confirmed");
  return cached;
}
