import { BN } from "@coral-xyz/anchor";
import { Connection, PublicKey, SystemProgram } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PROGRAM_ID, USDC_MINT } from "@/lib/env";
import { pdas, studioProgram } from "./studio";

const enc = (s: string) => new TextEncoder().encode(s);
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const hex = (a: number[]) => a.map((b) => b.toString(16).padStart(2, "0")).join("");

export const dailyPdas = {
  daily: () => PublicKey.findProgramAddressSync([enc("daily")], PROGRAM_ID)[0],
  day: (index: number) => PublicKey.findProgramAddressSync([enc("day"), u32(index)], PROGRAM_ID)[0],
  bear: (owner: PublicKey) => PublicKey.findProgramAddressSync([enc("bear"), owner.toBuffer()], PROGRAM_ID)[0],
  foil: (index: number, owner: PublicKey) =>
    PublicKey.findProgramAddressSync([enc("foil"), u32(index), owner.toBuffer()], PROGRAM_ID)[0],
};

export type DailyView = { scribe: string; treasury: string; foilPrice: number; firstDay: number; bears: number };

export type DayRecord = {
  index: number;
  address: string;
  solOpen: bigint;
  solHigh: bigint;
  solLow: bigint;
  solClose: bigint;
  solVolume: bigint;
  marketOpen: bigint;
  marketClose: bigint;
  reaction: number;
  factsHash: string;
  postedAt: number;
  collected: number;
  foils: number;
};

export type BearView = {
  address: string;
  owner: string;
  number: number;
  colour: number;
  joinedAt: number;
  shelf: number[];
  collected: number;
  foils: number;
};

export type FoilView = { address: string; owner: string; day: number; number: number; paid: number; boughtAt: number };

const big = (bn: BN) => BigInt(bn.toString());

export async function fetchDaily(connection: Connection): Promise<DailyView | null> {
  const d = await studioProgram(connection).account.daily.fetchNullable(dailyPdas.daily());
  if (!d) return null;
  return {
    scribe: d.scribe.toBase58(),
    treasury: d.treasury.toBase58(),
    foilPrice: d.foilPrice.toNumber() / 1e6,
    firstDay: d.firstDay,
    bears: d.bears,
  };
}

type RawDay = {
  index: number; solOpen: BN; solHigh: BN; solLow: BN; solClose: BN; solVolume: BN; marketOpen: BN; marketClose: BN;
  reaction: number; factsHash: number[]; postedAt: BN; collected: number; foils: number;
};

const toDay = (address: PublicKey, d: RawDay): DayRecord => ({
  index: d.index,
  address: address.toBase58(),
  solOpen: big(d.solOpen),
  solHigh: big(d.solHigh),
  solLow: big(d.solLow),
  solClose: big(d.solClose),
  solVolume: big(d.solVolume),
  marketOpen: big(d.marketOpen),
  marketClose: big(d.marketClose),
  reaction: d.reaction,
  factsHash: hex(d.factsHash),
  postedAt: d.postedAt.toNumber(),
  collected: d.collected,
  foils: d.foils,
});

export async function fetchDayRecord(connection: Connection, index: number): Promise<DayRecord | null> {
  const address = dailyPdas.day(index);
  const d = await studioProgram(connection).account.day.fetchNullable(address);
  return d ? toDay(address, d) : null;
}

/** Every written day between two indexes (inclusive), 100 accounts per request. */
export async function fetchDayRecords(connection: Connection, from: number, to: number): Promise<Map<number, DayRecord>> {
  const program = studioProgram(connection);
  const out = new Map<number, DayRecord>();
  const indexes = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  for (let i = 0; i < indexes.length; i += 100) {
    const chunk = indexes.slice(i, i + 100);
    const keys = chunk.map((n) => dailyPdas.day(n));
    const infos = await connection.getMultipleAccountsInfo(keys, "confirmed");
    infos.forEach((info, j) => {
      if (!info || !info.owner.equals(PROGRAM_ID)) return;
      const d = program.coder.accounts.decode("day", info.data) as RawDay;
      out.set(chunk[j], toDay(keys[j], d));
    });
  }
  return out;
}

export async function fetchBear(connection: Connection, owner: PublicKey): Promise<BearView | null> {
  const address = dailyPdas.bear(owner);
  const b = await studioProgram(connection).account.bear.fetchNullable(address, "confirmed");
  if (!b) return null;
  return {
    address: address.toBase58(),
    owner: b.owner.toBase58(),
    number: b.number,
    colour: b.colour,
    joinedAt: b.joinedAt.toNumber(),
    shelf: Array.from(b.shelf),
    collected: b.collected,
    foils: b.foils,
  };
}

/** Foils held by one wallet. The owner sits right after the 8-byte discriminator. */
export async function fetchFoilsOf(connection: Connection, owner: PublicKey): Promise<FoilView[]> {
  const all = await studioProgram(connection).account.foil.all([{ memcmp: { offset: 8, bytes: owner.toBase58() } }]);
  return all
    .map(({ publicKey, account: f }) => ({
      address: publicKey.toBase58(),
      owner: f.owner.toBase58(),
      day: f.day,
      number: f.number,
      paid: f.paid.toNumber() / 1e6,
      boughtAt: f.boughtAt.toNumber(),
    }))
    .sort((a, b) => b.day - a.day);
}

/** Whether a bear's shelf holds a day: one bit a day, counted from the daily's first day. */
export function onShelf(bear: Pick<BearView, "shelf">, firstDay: number, index: number) {
  const slot = index - firstDay;
  if (slot < 0 || slot >= bear.shelf.length * 8) return false;
  return (bear.shelf[slot >> 3] & (1 << (slot & 7))) !== 0;
}

export function shelfDays(bear: Pick<BearView, "shelf">, firstDay: number): number[] {
  const days: number[] = [];
  for (let slot = 0; slot < bear.shelf.length * 8; slot++)
    if (bear.shelf[slot >> 3] & (1 << (slot & 7))) days.push(firstDay + slot);
  return days;
}

/** A bear for `owner`, in a colour. `payer` pays its rent: the owner, or the studio's sponsor. */
export function joinInstruction(connection: Connection, payer: PublicKey, owner: PublicKey, colour: number) {
  return studioProgram(connection)
    .methods.join(colour)
    .accountsPartial({
      payer,
      owner,
      config: pdas.config(),
      daily: dailyPdas.daily(),
      bear: dailyPdas.bear(owner),
      systemProgram: SystemProgram.programId,
    })
    .instruction();
}

export function collectInstruction(connection: Connection, owner: PublicKey, index: number) {
  return studioProgram(connection)
    .methods.collect(index)
    .accountsPartial({
      owner,
      config: pdas.config(),
      daily: dailyPdas.daily(),
      day: dailyPdas.day(index),
      bear: dailyPdas.bear(owner),
    })
    .instruction();
}

/** A foil of the day, paid in USDC from the buyer's own account into the studio's treasury. */
export function buyFoilInstruction(connection: Connection, buyer: PublicKey, index: number, treasury: PublicKey) {
  return studioProgram(connection)
    .methods.buyFoil(index)
    .accountsPartial({
      buyer,
      config: pdas.config(),
      daily: dailyPdas.daily(),
      day: dailyPdas.day(index),
      bear: dailyPdas.bear(buyer),
      foil: dailyPdas.foil(index, buyer),
      buyerToken: getAssociatedTokenAddressSync(USDC_MINT, buyer),
      treasuryToken: getAssociatedTokenAddressSync(USDC_MINT, treasury),
      usdcMint: USDC_MINT,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .instruction();
}

/** A written day's facts, back in USD. */
export const factsOfRecord = (r: DayRecord) => ({
  index: r.index,
  sol: {
    open: Number(r.solOpen) / 1e6,
    high: Number(r.solHigh) / 1e6,
    low: Number(r.solLow) / 1e6,
    close: Number(r.solClose) / 1e6,
    volume: Number(r.solVolume),
  },
  market: { open: Number(r.marketOpen), close: Number(r.marketClose) },
});

export const recordOf = (r: DayRecord) => ({
  address: r.address,
  postedAt: r.postedAt,
  collected: r.collected,
  foils: r.foils,
  factsHash: r.factsHash,
});
