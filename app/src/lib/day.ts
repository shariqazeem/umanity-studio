/**
 * The daily's rules, shared by the pages, the share card and the scribe. The program applies the same reaction
 * rule on-chain (programs/umanity-studio/src/instructions/daily.rs), so a card never disagrees with its record.
 */

export const DAY_SECS = 86_400;

/** Days are UTC calendar days, numbered from 1 January 1970. */
export const dayIndexOf = (ms: number) => Math.floor(ms / 1000 / DAY_SECS);
export const dayStart = (index: number) => index * DAY_SECS * 1000;
export const isoDate = (index: number) => new Date(dayStart(index)).toISOString().slice(0, 10);
/** The day that just ended, the one people collect today. */
export const latestDay = (now = Date.now()) => dayIndexOf(now) - 1;

export function parseDate(s: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(t) && isoDate(dayIndexOf(t)) === s ? dayIndexOf(t) : null;
}

const long = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
/** "12 December 2026" */
export const longDate = (index: number) => long.format(dayStart(index));
/** "12 Dec" */
export const shortDate = (index: number) => short.format(dayStart(index));
export const weekdayOf = (index: number) => weekday.format(dayStart(index));

export type ReactionKey = "asleep" | "stare" | "sideeye" | "away";

/** The year's second line: the reaction the bear gave most, from each reaction's count. */
export function mostlyOf(counts: number[]): string {
  const top = counts.reduce((best, n, i) => (n > counts[best] ? i : best), 0);
  return ["Mostly asleep.", "Mostly not looking up.", "Mostly side-eye.", "Mostly turned away."][top];
}

/** The four reactions, in order. The bear is never impressed by the market. */
export const REACTIONS: { key: ReactionKey; name: string; rule: string; why: string }[] = [
  { key: "asleep", name: "Asleep", rule: "SOL moved less than 2%", why: "Under 2%, the bear stays asleep." },
  { key: "stare", name: "Doesn't look up", rule: "2% to under 5%", why: "Under 5%, it doesn't look up." },
  { key: "sideeye", name: "Side-eye", rule: "5% to under 10%", why: "Under 10%, it gives the market a side-eye." },
  { key: "away", name: "Turns away", rule: "10% or more", why: "At 10% or more, it turns away." },
];

/** "SOL fell 0.35% from the day's open to its close." */
export const moveLine = (solChange: number) =>
  `SOL ${solChange < 0 ? "fell" : "rose"} ${Math.abs(solChange).toFixed(Math.abs(solChange) < 1 ? 2 : 1)}% from the day's open to its close.`;

/** USD to the program's unit for prices, micro-USD. */
export const micro = (usd: number) => BigInt(Math.round(usd * 1e6));

/** How far SOL moved from the day's open to its close, in basis points, rounded down, as the program counts it. */
export function movedBp(openMicro: bigint, closeMicro: bigint): number {
  if (openMicro <= 0n) throw new Error("open must be positive");
  const diff = openMicro > closeMicro ? openMicro - closeMicro : closeMicro - openMicro;
  return Number((diff * 10_000n) / openMicro);
}

/** 0 asleep, 1 stare, 2 side-eye, 3 away: the program's reaction_for. */
export function reactionFor(openMicro: bigint, closeMicro: bigint): number {
  const bp = movedBp(openMicro, closeMicro);
  return bp < 200 ? 0 : bp < 500 ? 1 : bp < 1000 ? 2 : 3;
}

/** The bear's colours, in the program's order: a bear's `colour` is an index into this. */
export const BEAR_COLOURS = ["cherry", "sky", "butter", "mint", "caramel"] as const;
export type BearColour = (typeof BEAR_COLOURS)[number];

/** The day's still: the bear in a colour, reacting. 1000, 500 or 200 px square. */
export const dayArt = (colour: string, reaction: number, w: 200 | 500 | 1000 = 1000) =>
  `/days/art/${colour}-${REACTIONS[reaction]?.key ?? "stare"}-${w}.webp`;

/** One day as the card shows it. Prices in USD; volume and the market in whole USD. */
export type DayFacts = {
  index: number;
  sol: { open: number; high: number; low: number; close: number; volume: number };
  market: { open: number; close: number };
};

export type DayView = DayFacts & {
  date: string;
  reaction: number;
  movedBp: number;
  /** Signed, in percent: SOL's open to close. */
  solChange: number;
  marketChange: number;
  /** Set once the scribe has written the day on Solana. */
  record?: { address: string; postedAt: number; collected: number; foils: number; factsHash: string };
};

export function viewOf(f: DayFacts, record?: DayView["record"]): DayView {
  const open = micro(f.sol.open);
  const close = micro(f.sol.close);
  return {
    ...f,
    date: isoDate(f.index),
    reaction: reactionFor(open, close),
    movedBp: movedBp(open, close),
    solChange: ((f.sol.close - f.sol.open) / f.sol.open) * 100,
    marketChange: ((f.market.close - f.market.open) / f.market.open) * 100,
    record,
  };
}

/** Where each of a day's facts comes from. It depends only on the day, so the hash can be rebuilt from the record. */
export function sourcesFor(index: number): string[] {
  const open = `${isoDate(index)}T00:00Z`;
  const close = `${isoDate(index + 1)}T00:00Z`;
  return [
    `CoinGecko /coins/solana/ohlc/range: the SOL/USD daily candle closing ${close}`,
    `CoinGecko /coins/solana/market_chart/range: SOL's 24h volume in USD at ${close}`,
    `CoinGecko /global/market_cap_chart: the total market cap in USD at ${open} and ${close}`,
  ];
}

/** A day's numbers in the program's units: SOL prices in micro-USD, volume and the market in whole USD. */
export type DayNumbers = {
  solOpen: bigint;
  solHigh: bigint;
  solLow: bigint;
  solClose: bigint;
  solVolume: bigint;
  marketOpen: bigint;
  marketClose: bigint;
};

export const numbersOf = (f: DayFacts): DayNumbers => ({
  solOpen: micro(f.sol.open),
  solHigh: micro(f.sol.high),
  solLow: micro(f.sol.low),
  solClose: micro(f.sol.close),
  solVolume: BigInt(Math.round(f.sol.volume)),
  marketOpen: BigInt(Math.round(f.market.open)),
  marketClose: BigInt(Math.round(f.market.close)),
});

/**
 * The text whose sha256 the record holds: the day, its numbers exactly as written on-chain, the rule and the
 * sources, keys in a fixed order. Anyone can rebuild it from the record and check the hash.
 */
export function canonicalFacts(index: number, n: DayNumbers): string {
  return JSON.stringify({
    v: 1,
    day: isoDate(index),
    sol: {
      open: n.solOpen.toString(),
      high: n.solHigh.toString(),
      low: n.solLow.toString(),
      close: n.solClose.toString(),
      volume: n.solVolume.toString(),
    },
    market: { open: n.marketOpen.toString(), close: n.marketClose.toString() },
    units: "SOL prices in micro-USD; volume and market in USD",
    rule: "the reaction by SOL's open-to-close move in basis points: under 200 asleep, under 500 stare, under 1000 side-eye, else away",
    sources: sourcesFor(index),
  });
}

/** What a card needs, plain numbers only, so it can be handed to the browser. */
export type CardDay = {
  index: number;
  reaction: number;
  solClose: number;
  solChange: number;
  marketClose: number;
  marketChange: number;
};

export const cardDayOf = (v: DayView): CardDay => ({
  index: v.index,
  reaction: v.reaction,
  solClose: v.sol.close,
  solChange: v.solChange,
  marketClose: v.market.close,
  marketChange: v.marketChange,
});

/** "−0.35%", "+8.1%": a true minus sign, two decimals under 1%. */
export const signedPct = (n: number) =>
  `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(Math.abs(n) < 1 ? 2 : 1)}%`;
