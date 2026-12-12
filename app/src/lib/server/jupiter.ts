import "server-only";

/** Jupiter swap API. JUPITER_API_URL and JUPITER_API_KEY are optional (the free endpoint needs no key). */
const BASE = process.env.JUPITER_API_URL || "https://lite-api.jup.ag/swap/v1";
const KEY = process.env.JUPITER_API_KEY?.trim();

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: "application/json", "content-type": "application/json" };
  if (KEY) h["x-api-key"] = KEY;
  return h;
}

export type JupiterQuote = {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: "ExactIn" | "ExactOut";
  slippageBps: number;
  priceImpactPct: string;
  routePlan: { swapInfo: { label?: string; inputMint: string; outputMint: string } }[];
  [key: string]: unknown;
};

export type JupiterInstruction = {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string;
};

export type JupiterSwapInstructions = {
  computeBudgetInstructions: JupiterInstruction[];
  setupInstructions: JupiterInstruction[];
  swapInstruction: JupiterInstruction;
  cleanupInstruction: JupiterInstruction | null;
  otherInstructions: JupiterInstruction[];
  addressLookupTableAddresses: string[];
  computeUnitLimit?: number;
  simulationError?: { error?: string; errorCode?: string } | null;
};

export class JupiterError extends Error {}

/** A route that delivers exactly `outAmount` of the output token, paying with up to `otherAmountThreshold` input. */
export async function quoteExactOut(inputMint: string, outputMint: string, outAmount: string, slippageBps: number) {
  const qs = new URLSearchParams({
    inputMint,
    outputMint,
    amount: outAmount,
    swapMode: "ExactOut",
    slippageBps: String(slippageBps),
    // Leaves room in the transaction for the pre-order itself.
    maxAccounts: "30",
    restrictIntermediateTokens: "true",
  });
  const res = await fetch(`${BASE}/quote?${qs}`, { headers: headers() });
  const body = (await res.json().catch(() => null)) as (JupiterQuote & { error?: string }) | null;
  if (!res.ok || !body || body.error) {
    throw new JupiterError(body?.error ? `No route: ${body.error}` : `Jupiter answered ${res.status}`);
  }
  return body;
}

export async function swapInstructions(quote: JupiterQuote, userPublicKey: string) {
  const res = await fetch(`${BASE}/swap-instructions`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 100_000, priorityLevel: "medium" } },
    }),
  });
  const body = (await res.json().catch(() => null)) as (JupiterSwapInstructions & { error?: string }) | null;
  if (!res.ok || !body || body.error) throw new JupiterError(body?.error || `Jupiter answered ${res.status}`);
  return body;
}
