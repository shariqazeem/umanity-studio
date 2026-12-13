import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import { STUDIO_LOOKUP_TABLE } from "@/lib/env";
import { buyFoilInstruction } from "./daily";
import { preorderInstruction } from "./studio";

type JupIx = { programId: string; accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[]; data: string };
type JupSwap = {
  computeBudgetInstructions: JupIx[];
  setupInstructions: JupIx[];
  swapInstruction: JupIx;
  cleanupInstruction: JupIx | null;
  otherInstructions: JupIx[];
  addressLookupTableAddresses: string[];
  computeUnitLimit?: number;
};

const toIx = (ix: JupIx) =>
  new TransactionInstruction({
    programId: new PublicKey(ix.programId),
    keys: ix.accounts.map((a) => ({ pubkey: new PublicKey(a.pubkey), isSigner: a.isSigner, isWritable: a.isWritable })),
    data: Buffer.from(ix.data, "base64"),
  });

/** Waits for a signature by polling, so it works without websockets (the RPC proxy has none). */
export async function confirm(connection: Connection, signature: string, lastValidBlockHeight: number) {
  for (;;) {
    const { value } = await connection.getSignatureStatuses([signature]);
    const s = value[0];
    if (s?.err) throw new Error(explain(JSON.stringify(s.err)));
    if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return;
    if ((await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) {
      throw new Error("The transaction expired before it landed. Nothing was taken. Try again.");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

/** Turns program and wallet errors into plain sentences. */
export function explain(message: string): string {
  if (/User rejected|rejected the request/i.test(message)) return "You cancelled it in your wallet. Nothing was taken.";
  if (/ConstraintSeeds|already in use|0x0\b/i.test(message)) return "Someone took that number a moment ago. Try again for the next one.";
  if (/NotEnoughPieces|0x1774/i.test(message)) return "There aren't that many pieces left.";
  if (/PreordersClosed/i.test(message)) return "Pre-orders for this edition have closed.";
  if (/DayClosed/i.test(message)) return "This day's card has closed. The next one opens just after midnight UTC.";
  if (/AlreadyCollected/i.test(message)) return "This day is already on your shelf.";
  if (/insufficient|0x1\b/i.test(message)) return "Not enough in your wallet for this, including network fees.";
  if (/slippage|0x1771|SlippageToleranceExceeded/i.test(message)) return "The price moved during the swap. Nothing was taken. Get a new quote.";
  return message.length > 220 ? message.slice(0, 220) + "…" : message;
}

async function sendV0(
  connection: Connection,
  wallet: WalletContextState,
  instructions: TransactionInstruction[],
  lookupTables: AddressLookupTableAccount[] = []
) {
  if (!wallet.publicKey) throw new Error("Connect a wallet first.");
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const message = new TransactionMessage({ payerKey: wallet.publicKey, recentBlockhash: blockhash, instructions }).compileToV0Message(lookupTables);
  const tx = new VersionedTransaction(message);
  const signature = await wallet.sendTransaction(tx, connection, { skipPreflight: false, maxRetries: 3 });
  await confirm(connection, signature, lastValidBlockHeight);
  return signature;
}

/** Pays in USDC already held. */
export async function payWithUsdc(connection: Connection, wallet: WalletContextState, editionId: number, pieces: number) {
  const buyer = wallet.publicKey!;
  const { ix, receipt, firstNumber } = await preorderInstruction(connection, buyer, editionId, pieces);
  const signature = await sendV0(connection, wallet, [ComputeBudgetProgram.setComputeUnitLimit({ units: 120_000 }), ix]);
  return { signature, receipt: receipt.toBase58(), firstNumber };
}

/**
 * Swaps a held token into exactly the USDC a payment needs, then makes the payment, in one transaction. If either
 * part fails, nothing happens: the swap and the payment land together or not at all. `then` is built after the
 * swap is prepared, so a numbered piece is read as late as possible.
 */
async function swapThen(
  connection: Connection,
  wallet: WalletContextState,
  quote: unknown,
  then: () => Promise<TransactionInstruction[]>,
  thenUnits: number
) {
  const buyer = wallet.publicKey!;
  const res = await fetch("/api/swap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ quote, user: buyer.toBase58() }),
  });
  const swap = (await res.json()) as JupSwap & { error?: string };
  if (!res.ok || swap.error) throw new Error(swap.error || "The swap couldn't be prepared.");

  const payment = await then();
  const tableAddresses = [...swap.addressLookupTableAddresses, ...(STUDIO_LOOKUP_TABLE ? [STUDIO_LOOKUP_TABLE] : [])];
  const tables = await Promise.all(
    tableAddresses.map(async (a) => (await connection.getAddressLookupTable(new PublicKey(a))).value)
  );
  const price = swap.computeBudgetInstructions
    .map(toIx)
    .filter((ix) => ix.data[0] === 3); // keep SetComputeUnitPrice, replace the limit
  const units = (swap.computeUnitLimit ?? 300_000) + thenUnits;
  const instructions = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: Math.min(units, 1_400_000) }),
    ...price,
    ...swap.setupInstructions.map(toIx),
    toIx(swap.swapInstruction),
    ...(swap.cleanupInstruction ? [toIx(swap.cleanupInstruction)] : []),
    ...swap.otherInstructions.map(toIx),
    ...payment,
  ];
  return sendV0(connection, wallet, instructions, tables.filter((t): t is AddressLookupTableAccount => !!t));
}

/** Swaps a held token into exactly the USDC needed and pre-orders, in one transaction. */
export async function payWithSwap(
  connection: Connection,
  wallet: WalletContextState,
  editionId: number,
  pieces: number,
  quote: unknown
) {
  const built: { preorder?: Awaited<ReturnType<typeof preorderInstruction>> } = {};
  const signature = await swapThen(
    connection,
    wallet,
    quote,
    async () => {
      built.preorder = await preorderInstruction(connection, wallet.publicKey!, editionId, pieces);
      return [built.preorder.ix];
    },
    90_000
  );
  const { receipt, firstNumber } = built.preorder!;
  return { signature, receipt: receipt.toBase58(), firstNumber };
}

/** Buys the day's foil: in USDC already held, or with a swap into exactly the price in the same transaction. */
export async function payFoil(
  connection: Connection,
  wallet: WalletContextState,
  index: number,
  treasury: PublicKey,
  quote?: unknown
) {
  const build = async () => [await buyFoilInstruction(connection, wallet.publicKey!, index, treasury)];
  return quote ? swapThen(connection, wallet, quote, build, 60_000) : sendV0(connection, wallet, await build());
}

export async function sendSimple(connection: Connection, wallet: WalletContextState, ixs: TransactionInstruction[]) {
  return sendV0(connection, wallet, ixs);
}
