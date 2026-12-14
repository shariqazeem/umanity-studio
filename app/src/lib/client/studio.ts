import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, VersionedTransaction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import idl from "@/idl/umanity_studio.json";
import type { UmanityStudio } from "@/idl/umanity_studio";
import { PROGRAM_ID, USDC_MINT } from "@/lib/env";

const enc = (s: string) => new TextEncoder().encode(s);
const u64 = (n: number | BN) => new BN(n).toArrayLike(Buffer, "le", 8);
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};

export const pdas = {
  config: () => PublicKey.findProgramAddressSync([enc("config")], PROGRAM_ID)[0],
  edition: (id: number) => PublicKey.findProgramAddressSync([enc("edition"), u64(id)], PROGRAM_ID)[0],
  vault: (edition: PublicKey) => PublicKey.findProgramAddressSync([enc("vault"), edition.toBuffer()], PROGRAM_ID)[0],
  help: (edition: PublicKey) => PublicKey.findProgramAddressSync([enc("help"), edition.toBuffer()], PROGRAM_ID)[0],
  receipt: (edition: PublicKey, firstNumber: number) =>
    PublicKey.findProgramAddressSync([enc("receipt"), edition.toBuffer(), u32(firstNumber)], PROGRAM_ID)[0],
};

/** A read-only wallet for fetching accounts without a connected wallet. */
const readOnlyWallet = {
  publicKey: Keypair.generate().publicKey,
  signTransaction: async <T extends Transaction | VersionedTransaction>(t: T) => t,
  signAllTransactions: async <T extends Transaction | VersionedTransaction>(t: T[]) => t,
};

export function studioProgram(connection: Connection) {
  const provider = new AnchorProvider(connection, readOnlyWallet, { commitment: "confirmed" });
  const withAddress = { ...(idl as UmanityStudio), address: PROGRAM_ID.toBase58() };
  return new Program<UmanityStudio>(withAddress, provider);
}

export type Stage = "open" | "failed" | "inProduction" | "redeemable" | "complete";
export type HelpState = "locked" | "proven" | "released" | "returning";

export type EditionView = {
  id: number;
  address: string;
  studio: string;
  deliveryPayee: string;
  price: number;
  production: number;
  help: number;
  reserve: number;
  minPieces: number;
  maxPieces: number;
  sold: number;
  refunded: number;
  helpReturned: number;
  deadline: number;
  deliveryDeadline: number;
  reviewSecs: number;
  proofPostedAt: number;
  stage: Stage;
  helpState: HelpState;
  termsHash: string;
  proofHash: string;
  uri: string;
  proofUri: string;
  vaultBalance: number;
  helpVaultBalance: number;
};

const usd = (bn: BN) => bn.toNumber() / 1e6;
const hex = (a: number[]) => a.map((b) => b.toString(16).padStart(2, "0")).join("");
const key = <T extends string>(o: object) => Object.keys(o)[0] as T;

export async function fetchEdition(connection: Connection, id: number): Promise<EditionView | null> {
  const program = studioProgram(connection);
  const address = pdas.edition(id);
  const e = await program.account.edition.fetchNullable(address);
  if (!e) return null;
  const [vault, help] = await Promise.all([
    connection.getTokenAccountBalance(pdas.vault(address)).catch(() => null),
    connection.getTokenAccountBalance(pdas.help(address)).catch(() => null),
  ]);
  return {
    id,
    address: address.toBase58(),
    studio: e.studio.toBase58(),
    deliveryPayee: e.deliveryPayee.toBase58(),
    price: usd(e.price),
    production: usd(e.productionShare),
    help: usd(e.helpShare),
    reserve: usd(e.reserveShare),
    minPieces: e.minPieces,
    maxPieces: e.maxPieces,
    sold: e.sold,
    refunded: e.refunded,
    helpReturned: e.helpReturned,
    deadline: e.deadline.toNumber(),
    deliveryDeadline: e.deliveryDeadline.toNumber(),
    reviewSecs: e.reviewSecs,
    proofPostedAt: e.proofPostedAt.toNumber(),
    stage: key<Stage>(e.stage),
    helpState: key<HelpState>(e.help),
    termsHash: hex(e.termsHash),
    proofHash: hex(e.proofHash),
    uri: e.uri,
    proofUri: e.proofUri,
    vaultBalance: vault ? Number(vault.value.amount) / 1e6 : 0,
    helpVaultBalance: help ? Number(help.value.amount) / 1e6 : 0,
  };
}

export type ReceiptView = {
  address: string;
  edition: string;
  buyer: string;
  firstNumber: number;
  pieces: number;
  paid: number;
  reservedAt: number;
  refunded: boolean;
  helpReturned: boolean;
  fulfilled: boolean;
};

const toReceipt = (address: PublicKey, r: {
  edition: PublicKey; buyer: PublicKey; firstNumber: number; pieces: number; paid: BN; reservedAt: BN;
  refunded: boolean; helpReturned: boolean; fulfilled: boolean;
}): ReceiptView => ({
  address: address.toBase58(),
  edition: r.edition.toBase58(),
  buyer: r.buyer.toBase58(),
  firstNumber: r.firstNumber,
  pieces: r.pieces,
  paid: usd(r.paid),
  reservedAt: r.reservedAt.toNumber(),
  refunded: r.refunded,
  helpReturned: r.helpReturned,
  fulfilled: r.fulfilled,
});

/** One receipt, or null when the address holds no receipt (nothing there, another program's account, or another
 *  kind of Umanity account). Only a failed read from Solana throws. */
export async function fetchReceipt(connection: Connection, address: string) {
  const program = studioProgram(connection);
  const pk = new PublicKey(address);
  const info = await connection.getAccountInfo(pk);
  if (!info || !info.owner.equals(program.programId)) return null;
  try {
    return toReceipt(pk, program.coder.accounts.decode("receipt", info.data));
  } catch {
    return null;
  }
}

/** Receipts held by one wallet. The buyer sits after the 8-byte discriminator and the edition key. */
export async function fetchReceiptsOf(connection: Connection, buyer: PublicKey) {
  const program = studioProgram(connection);
  const all = await program.account.receipt.all([{ memcmp: { offset: 8 + 32, bytes: buyer.toBase58() } }]);
  return all.map((a) => toReceipt(a.publicKey, a.account)).sort((a, b) => b.reservedAt - a.reservedAt);
}

/** The pre-order instruction. The receipt is keyed by the next piece number, so it's built from fresh state. */
export async function preorderInstruction(connection: Connection, buyer: PublicKey, editionId: number, pieces: number) {
  const program = studioProgram(connection);
  const edition = pdas.edition(editionId);
  const state = await program.account.edition.fetch(edition, "confirmed");
  const firstNumber = state.sold + 1;
  const receipt = pdas.receipt(edition, firstNumber);
  const ix = await program.methods
    .preorder(pieces)
    .accountsPartial({
      buyer,
      config: pdas.config(),
      edition,
      receipt,
      buyerToken: getAssociatedTokenAddressSync(USDC_MINT, buyer),
      vault: pdas.vault(edition),
      helpVault: pdas.help(edition),
      usdcMint: USDC_MINT,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .instruction();
  return { ix, receipt, firstNumber, amount: state.price.toNumber() * pieces };
}

/** Permissionless instructions a buyer may need: a refund after a failed edition, the help share after a missed deadline. */
export async function refundInstruction(connection: Connection, receipt: ReceiptView) {
  const program = studioProgram(connection);
  const edition = new PublicKey(receipt.edition);
  const buyer = new PublicKey(receipt.buyer);
  return program.methods
    .refund()
    .accountsPartial({
      config: pdas.config(),
      edition,
      receipt: new PublicKey(receipt.address),
      buyerToken: getAssociatedTokenAddressSync(USDC_MINT, buyer),
      vault: pdas.vault(edition),
      helpVault: pdas.help(edition),
      usdcMint: USDC_MINT,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .instruction();
}

export async function returnHelpInstruction(connection: Connection, receipt: ReceiptView) {
  const program = studioProgram(connection);
  const edition = new PublicKey(receipt.edition);
  const buyer = new PublicKey(receipt.buyer);
  return program.methods
    .returnHelp()
    .accountsPartial({
      config: pdas.config(),
      edition,
      receipt: new PublicKey(receipt.address),
      buyerToken: getAssociatedTokenAddressSync(USDC_MINT, buyer),
      helpVault: pdas.help(edition),
      usdcMint: USDC_MINT,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .instruction();
}
