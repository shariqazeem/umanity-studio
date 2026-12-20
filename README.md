# Umanity

**A new bear every day. SOL's move sets its mood.**

Umanity makes characters you collect: a free card every day, and soon real, numbered cards sent to your door.
It's a collectibles studio on Solana. Nothing real is made until enough people have pre-ordered it, and if they
don't, the code sends everyone their money back.

Its first character is the unimpressed bear. Each day just
after midnight UTC, the bear looks back at the day that ended. CoinGecko's numbers set its mood: asleep,
doesn't look up, side-eye, or turns away. The day is written on Solana as a card anyone can collect, free, for
the next 24 hours, in their own bear's colour. Then it's gone.

- **The daily card.** One per day, the same for everyone, drawn by one public rule from the real market.
  CoinGecko supplies the facts, Solana keeps the record, and the card says "Data: CoinGecko".
- **Your bear.** A numbered bear in one of five colours, free. The studio pays every Solana fee, so a new
  wallet can be empty.
- **Foils.** 2 USDC for a numbered foil of the day, sold only that day. Pay in USDC, or in any well-traded token
  you hold: CoinGecko prices it and checks its liquidity, and Jupiter swaps it into exactly 2 USDC in the same
  transaction.
- **Editions.** Real, numbered cards, and later prints and toys. A pre-order is held by code on Solana (an
  escrow), not by the studio. If the run fills, the cards are printed and shipped. If it doesn't, everyone is
  refunded in full. The code guarantees the refund; making and shipping is the studio's job.

**Built for the Long Tail hackathon (CoinGecko × Superteam), Consumer track.** Everything in this repository
was written from 12 December 2026. Umanity's earlier giving app is a separate project, closed on 5 December.
Nothing from it is used here.

**Live:** [umanity.studio](https://umanity.studio) · **Program:** `E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV` on Solana mainnet since 15 December 2026 (the same address on devnet)

**Demo video (1:27):** [youtu.be/0x00OIT3MQM](https://youtu.be/0x00OIT3MQM) · **Launch post:** [@umanity_xyz on X](https://x.com/umanity_xyz/status/2132873055332643220)

| Today's card, before collecting | A foil on the shelf |
| --- | --- |
| ![The home page's first screen: today's bear, filmed, beside "A new bear every day. SOL's move sets its mood." and the button to collect today's card](docs/today.jpg) | ![A day collected in foil, numbered Foil 06](docs/foil.jpg) |
| **A day's record: CoinGecko's facts, the Solana account, and the hash checked in the browser** | **The year in bears: every day of 2026 from CoinGecko's history** |
| ![The page for 14 December 2026 on mainnet: CoinGecko's facts, the Solana account, and the hash matching in the browser](docs/day.jpg) | ![348 days, mostly asleep: every day of 2026 as a square, darker the further SOL moved, beside the bear and its counts, 195 asleep, 111 doesn't look up, 34 side-eye, 8 turns away](docs/year.jpg) |

## The business, and where it's going

Umanity is a collectibles studio. It designs characters and sells them as numbered objects: foil-stamped
cards first, then prints and toys. The daily bear is how people meet the character and why they come back. It
isn't the whole business.

**Where it came from.** Umanity began as a giving app on Solana: give, and see exactly where it goes. A
program held each gift until its delivery was proven, or refunded it. Its last version launched on Solana
mainnet on 9 November 2026, was one of 8 finalists of the Encode × Solana Hackathon, and won a place in the
Encode × Solana Accelerator. But it depended on giving, and Umanity won't earn from giving, so there was no
business under it. It was closed on 5 December.

**What it is now.** On 11 December we kept the rule (money held by code, returned if the promise fails) and
put it under things people want to own. The first commit in this repository, on 12 December, was the pre-order
escrow. The bear was designed the same day. The daily card came on 13 December, a reason to come every day
before any edition opens. The program went to mainnet on 15 December.

**How it earns.**

| | Price | What it is for |
| --- | --- | --- |
| The daily card | Free | The way in. A new collector costs the studio about 0.0008 SOL of rent, then a network fee a day. |
| Foils | 2 USDC | The first revenue. Numbered, sold only on their day. |
| Editions | Set per edition | The main business. Pre-ordered in escrow, made only if the run fills. |

**Where it's going.** Edition 001 is the bear as a numbered, foil-stamped 63 × 88 mm card in six colours,
each with its twin on Solana. Pre-orders open soon; there is nothing to pay yet, and no edition is open on
mainnet. If the run fills by its deadline, the cards are printed and shipped. If it doesn't, everyone gets
everything back. The escrow, refund and receipt instructions are already in the mainnet program. Prints and
toys follow, sold the same way. No token is planned until the business is profitable.

**Where giving lives.** Only in the physical editions. A fixed share of every card, disclosed before
pre-orders open, is held by the program for one named organisation and paid only on proof. Otherwise it goes
back to the buyers. Daily cards and foils carry none. Umanity earns from what it makes, never from giving.

**Day one.** There are no collectors or sales to report yet.

## The rule

The bear reacts to how far SOL moved from the day's open to its close, in basis points, rounded down. The
program on Solana computes the reaction itself from the posted prices, so nobody picks the mood by hand.

| SOL moved | The bear |
| --- | --- |
| less than 2% | Asleep |
| 2% to under 5% | Doesn't look up |
| 5% to under 10% | Side-eye |
| 10% or more | Turns away |

From 1 January to 14 December 2026: 195 days asleep, 111 not looking up, 34 side-eye,
8 turned away.

## How CoinGecko's API is used

CoinGecko is where every card comes from. All calls run on the server (`app/src/lib/server/coingecko.ts` and
`app/src/lib/server/days.ts`), so the key never reaches the browser.

**The day's facts** (`factsFor` in `days.ts`), fetched once a day is over and cached for good:

| Endpoint | What it gives the card |
| --- | --- |
| `/coins/solana/ohlc/range?interval=daily` | SOL's open, high, low and close for the day. A daily candle is stamped with its closing time, so day D is the candle at D+1 00:00 UTC. The open and close set the bear's reaction. |
| `/coins/solana/market_chart/range` | SOL's 24-hour trading volume at the day's close. |
| `/global/market_cap_chart` | The whole crypto market's value at the day's open and close, the card's second line. |
| `/coins/usd-coin/history?date=…` | That day's exchange rates, so a reader in London sees the day in pounds at the day's own rate, not today's. |

**The year in bears** (`yearOfDays`): `/coins/solana/ohlc/range` in 179-day windows, plus
`/global/market_cap_chart?days=365`, draw every day of 2026 by the same rule. Days written on Solana are underlined: from 14 December on
mainnet, from 1 December on devnet. Running across the year turns the bear to each day's mood, and "today so far"
reads SOL's price now from `/simple/price`, cached on the server for a minute.

**Paying with any token**, for foils and editions:

| Endpoint | What it does |
| --- | --- |
| `/onchain/networks/solana/tokens/multi/{addresses}` | Prices every token in the buyer's wallet, with its liquidity, to decide which can pay. A token needs at least $50,000 of liquidity. |
| `/onchain/networks/solana/tokens/{address}/info` | Trust signals for the chosen token. A token flagged as a honeypot is refused. |
| `/onchain/networks/solana/tokens/{address}/pools` | The deepest pools, shown so the buyer sees where the liquidity is. |
| `/simple/price?ids=usd-coin&vs_currencies=…` | Prices in the buyer's own currency. |

**The fair-price guard** (`app/src/lib/policy.ts`). Jupiter quotes a route into exactly the USDC needed. The app
values what the buyer gives at CoinGecko's market price, and refuses a route that costs more than 2% over the
market. It checks when the quote is shown, and again on the server before the swap is built.

**Attribution.** Every card carries "Data: CoinGecko". Every day's page lists its sources, naming the endpoint and
the exact timestamp each number came from, and the footer credits CoinGecko.

## How Solana is used

One Anchor program (`programs/umanity-studio`, 22 instructions) holds the daily and the editions.

- **Each day is a Solana account.** After midnight UTC a scribe key posts the day: SOL's open, high, low, close
  and volume, and the market's open and close, as integers. It also posts the sha256 of the day's canonical
  facts. The program checks that the day is over and the facts are sane, then computes the reaction itself. The
  scribe key can do nothing else. A day can be written once and never changed.
- **Anyone can check a day.** The day's page rebuilds the canonical facts from the account's numbers and hashes
  them in the browser. It shows whether they match the hash on-chain, next to the CoinGecko sources the numbers
  came from.
- **A bear per wallet, with its shelf inside it.** A bear account holds its number, its colour and a 1,024-bit
  shelf. Collecting a day sets that day's bit. The program allows it only during the 24 hours after the day
  ends, once per bear.
- **Free for the collector.** The studio's sponsor key pays the bear's rent and every fee. The server builds the
  transaction with the sponsor as fee payer. The collector's wallet signs only as the bear's owner. Getting a
  bear and collecting the first day take one signature.
- **Foils, in any token, in one transaction.** `buy_foil` moves the price in USDC to the treasury and numbers
  the foil for that day. Paying in another token puts Jupiter's exact-out swap and `buy_foil` in one versioned
  transaction, using Jupiter's lookup tables and the studio's own. Measured on real routes from SOL, JUP and
  BONK, the whole transaction is 824–944 of 1,232 bytes.
- **Editions held in escrow.** Pre-orders pay into program-owned vaults. If an edition doesn't fill by its
  deadline, anyone can trigger a full refund. Receipts are numbered accounts.

| Instruction | Who | What it does |
| --- | --- | --- |
| `open_daily`, `set_daily` | admin | The scribe, the treasury, the foil price and the first day. |
| `post_day` | the scribe | Writes a finished day's facts and hash; the program sets the reaction. |
| `join` | owner, sponsor pays | A numbered bear in the colour chosen. |
| `collect` | owner | Puts the day on the bear's shelf, only in its 24 hours. |
| `buy_foil` | buyer | 2 USDC to the treasury, a numbered foil, and the day on the shelf. |
| `initialize`, `create_edition` | admin | The config with the USDC mint; an edition's price, split, minimum, cap and deadlines. |
| `preorder` | buyer | Pays in USDC for numbered pieces of an edition. |
| `settle`, `refund` | anyone | After the deadline: pays production, or refunds every buyer in full. |
| `post_proof`, `reject_proof`, `release_help`, `return_help` | admin / anyone | A physical edition's share for help, paid only to its named payee after proof, or returned to buyers. |
| `advance_stage`, `mark_fulfilled`, `pay_from_reserve`, `release_reserve` | admin | Production stages, fulfilment and the reserve for lost pieces. |
| `propose_admin`, `accept_admin`, `set_paused` | admin | A two-step handover, for a multisig, and a pause. A pause never stops refunds. |

## Run it

Requirements: Rust, the Solana CLI (Agave 4.4.2 or later), Anchor 0.31, Node 22.

Since SIMD-0500 (devnet on 2 Dec 2026, mainnet on 10 Dec 2026), Solana only deploys or upgrades programs built
as SBPF v3. `scripts/build-program.sh` builds the program that way.

```bash
npm install --legacy-peer-deps
anchor build                 # the IDL and TypeScript types
scripts/build-program.sh     # the program as SBPF v3, into target/deploy
anchor test --skip-build     # 19 tests on a local validator: editions, refunds, help, and the daily
```

The app, against devnet (the program has the same address on devnet and mainnet):

```bash
cd app && npm install --legacy-peer-deps
cp .env.example .env.local   # then fill it in: see below
npm run dev
```

`app/.env.example` lists every setting. The ones that matter:

| Setting | What it is |
| --- | --- |
| `COINGECKO_API_KEY`, `COINGECKO_API_PLAN` | Your CoinGecko key, and `demo` or `pro`. |
| `NEXT_PUBLIC_CLUSTER` | `devnet` or `mainnet`. Swaps run on mainnet only. |
| `NEXT_PUBLIC_USDC_MINT`, `NEXT_PUBLIC_STUDIO_LOOKUP_TABLE` | On devnet, the test USDC mint and the lookup table printed by `setup-devnet`. |
| `SCRIBE_KEYPAIR` | The key that writes each day. A file path or a JSON secret key. |
| `SPONSOR_KEYPAIR` | The key that pays for free bears and collecting. Keep its balance small. |
| `CRON_SECRET` | Sent by the daily cron to `/api/scribe`. |
| `LOCAL_ADMIN_KEYPAIR` | Development only: the test USDC faucet on devnet, if `FAUCET_KEYPAIR` isn't set. |
| `FAUCET_KEYPAIR`, `NEXT_PUBLIC_TEST_FAUCET` | Test chains only: the faucet's key (the test USDC's mint authority), and `1` to open the faucet, and so foils, on a deployed devnet. Never on mainnet. |

Setting up the daily on a chain, once, with the program's admin key:

```bash
node scripts/studio.cjs open-daily --cluster devnet --keypair <admin keypair> \
  --scribe <scribe pubkey> --treasury <treasury pubkey> --foil 2 --first-day 2026-12-01
node scripts/studio.cjs make-alt --cluster devnet --keypair <admin keypair> --edition <id>   # the lookup table
node scripts/studio.cjs status --cluster devnet
```

Each day is then written by `GET /api/scribe` (Vercel crons from 00:07 UTC, repeated through the day in `app/vercel.json`, because CoinGecko publishes the day's candle up to about 40 minutes after midnight; a day already written is skipped). In development,
`/api/scribe?day=2026-12-12` writes a given past day.

A local chain works too: `node scripts/studio.cjs setup-local` creates test USDC, the config and a test edition,
and writes `app/.env.development.local`.

## Honest limits

- **One key can upgrade the program.** It runs on mainnet since 15 December 2026 and is upgradeable; its upgrade
  authority is one key held by the studio. Before paid editions it moves to a multisig, or the program is made
  immutable.
- **The scribe is trusted for the numbers, not the mood.** The program can't read CoinGecko. It trusts the
  scribe's numbers, and anyone can compare them with CoinGecko's public history on the day's page. The
  program computes the reaction from those numbers. A day, once written, can't be rewritten.
- **The sponsor pays for strangers.** Free bears cost the studio about 0.0008 SOL of rent each. The sponsor key
  only signs transactions the server built, for one bear per wallet, and holds a small balance.

## Layout

| Path | What |
| --- | --- |
| `programs/umanity-studio` | The Anchor program: `instructions/daily.rs` for the daily, the rest for editions |
| `tests/` | Program tests, on a local validator |
| `app/` | The Next.js app: pages, the card, and API routes for CoinGecko, Jupiter, the scribe and the sponsor |
| `app/public/days/` | The bear's four reactions in five colours, rendered in Blender |
| `scripts/studio.cjs` | Admin tool: setup, the daily, editions, the lookup table, status, pause |
| `editions/` | Each edition's published terms |
