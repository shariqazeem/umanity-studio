import "server-only";
import { Connection } from "@solana/web3.js";
import { IS_DEVNET, IS_LOCALNET } from "@/lib/env";

/** Server-side RPC. RPC_URL can hold a keyed provider URL; it never reaches the browser. */
export const SERVER_RPC_URL = IS_LOCALNET
  ? "http://127.0.0.1:8899"
  : process.env.RPC_URL || (IS_DEVNET ? "https://api.devnet.solana.com" : "https://api.mainnet-beta.solana.com");

let cached: Connection | null = null;
export function serverConnection() {
  cached ??= new Connection(SERVER_RPC_URL, "confirmed");
  return cached;
}
