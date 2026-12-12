import { SERVER_RPC_URL } from "@/lib/server/rpc";

/** The browser's RPC, proxied so a keyed provider URL stays on the server. Only read and send methods pass. */
const ALLOWED = new Set([
  "getAccountInfo", "getMultipleAccounts", "getBalance", "getLatestBlockhash", "isBlockhashValid",
  "getSignatureStatuses", "getTransaction", "sendTransaction", "simulateTransaction", "getSlot", "getBlockHeight",
  "getMinimumBalanceForRentExemption", "getTokenAccountsByOwner", "getTokenAccountBalance",
  "getProgramAccounts", "getFeeForMessage", "getRecentPrioritizationFees", "getEpochInfo", "getGenesisHash",
  "getVersion", "getHealth",
]);

type RpcCall = { method?: string; params?: unknown };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as RpcCall | RpcCall[] | null;
  const calls = Array.isArray(body) ? body : body ? [body] : [];
  if (!calls.length || calls.length > 20 || calls.some((c) => !c.method || !ALLOWED.has(c.method))) {
    return Response.json({ jsonrpc: "2.0", error: { code: -32601, message: "Method not allowed" }, id: null }, { status: 400 });
  }
  const res = await fetch(SERVER_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return new Response(res.body, { status: res.status, headers: { "content-type": "application/json" } });
}
