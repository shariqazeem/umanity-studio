# Umanity Studio

Umanity Studio designs limited editions of its own collectible art and sells them as pre-orders in USDC on
Solana. It earns from what it makes, never from giving. A fixed share of every piece is held for one real
delivery of help, and it moves only on proof.

**Built for the Long Tail hackathon (CoinGecko × Superteam), Consumer track.** Everything in this repository
was written from 12 December 2026. Umanity's earlier giving app is a separate project, closed on 5 December.
Nothing from it is used here.

## What a buyer sees

1. **An edition** with a price, a minimum, a cap and a deadline, and where each dollar goes, fixed on-chain.
2. **Pay with what you hold.** Connect a wallet and the app lists the tokens you could pay with, priced by
   CoinGecko. Pick one. Jupiter finds a route that turns it into exactly the USDC needed, and the app checks
   that route against CoinGecko's market price before you sign. The swap and the pre-order happen in one
   transaction, so the edition only ever receives USDC, and if either part fails, nothing happens.
3. **A numbered receipt** on Solana: Reserved → In production → Redeemable → Fulfilled, or Refunded.
4. **The help share, in public.** The page shows the help vault, who it can pay, the proof deadline and the
   review window. When proof is posted, the film's link and hash are on-chain.

## The rules the program enforces

1. **Every edition carries a help share,** fixed at creation. The program refuses an edition without one,
   or one whose shares don't add up to the price.
2. **Pre-orders refund themselves.** If an edition hasn't reached its minimum by the deadline, anyone can
   send every buyer a full refund.
3. **Help money moves only on proof.** The help share sits in its own vault. It's released to the
   delivery's payee, fixed at creation, only after proof has been public for the review window. With no
   proof by the delivery deadline, each buyer's share goes back to them.
4. **No key can redirect it or hold it back.** The admin can post or withdraw proof, but help money can only
   go to the named payee or back to buyers. A pause stops new money and the studio's own payouts. It never
   stops refunds, returns or a release to the payee, and a paused edition that passes its delivery deadline
   settles as failed, so buyers can always be refunded.

> **Honest limits during the hackathon.** The program is upgradeable, and its upgrade authority is one key
> held by the studio. Before any real edition it moves to a multisig, or the program is made immutable.

## How CoinGecko's API is used

All calls run on the server (`app/src/lib/server/coingecko.ts`), so the key never reaches the browser.

| Endpoint | What it does in the app |
| --- | --- |
| `/onchain/networks/solana/tokens/multi/{addresses}` | Prices every token in the buyer's wallet, with its liquidity, name and icon, to decide which tokens are offered as payment. A token needs at least $50,000 of liquidity. |
| `/onchain/networks/solana/tokens/{address}/info` | Trust signals for the chosen token: GT score, honeypot flag, mint and freeze authority, holders. A token flagged as a honeypot is refused. |
| `/onchain/networks/solana/tokens/{address}/pools` | The deepest pools, shown so the buyer can see where the liquidity is. |
| `/simple/price?ids=usd-coin&vs_currencies=…` | The price in the buyer's own currency, in 42 fiat currencies. |

**The fair-price guard** (`app/src/lib/policy.ts`) is where CoinGecko's data protects the buyer. The swap's
input is valued at CoinGecko's market price and compared with the USDC it delivers. A route that costs more
than 2% over the market is refused, both when the quote is shown and again on the server before the swap
instructions are built.

## How Solana is used

- **An Anchor program** (`programs/umanity-studio`) holds each edition's money in program-owned USDC vaults:
  one for production and the reserve, one for the help share. Receipts are accounts, numbered per edition.
- **Atomic swap and pre-order.** The browser composes Jupiter's swap instructions with the program's
  `preorder` instruction in one versioned transaction, using Jupiter's address lookup tables and one of the
  studio's own. Measured on real routes, the whole transaction is 724–1,158 of 1,232 bytes.
- **Permissionless enforcement.** `settle`, `refund`, `release_help` and `return_help` can be called by
  anyone, so buyers never depend on the studio to get their money back.
- **Published terms.** Each edition stores the sha256 of its terms; the edition page re-hashes the
  published terms and shows whether they match.

| Instruction | Who | What it does |
| --- | --- | --- |
| `initialize` | upgrade authority | Creates the config with the USDC mint. Front-running the deploy is blocked. |
| `create_edition` | admin | Price and split, minimum and cap, deadlines, review window, terms hash, payee. |
| `preorder` | buyer | Pays in USDC for numbered pieces. The help share goes straight to the help vault. |
| `settle` | anyone | After the deadline or the last piece: pays production, or opens refunds. |
| `refund` | anyone | A full refund for one receipt of an edition that didn't fill. |
| `post_proof`, `reject_proof` | admin | The delivery film's hash and link; posting starts the review window. |
| `release_help` | anyone | Pays the help vault to the named payee once the review window has passed. |
| `return_help` | anyone | Gives one receipt's help share back after a missed delivery deadline. |
| `advance_stage`, `mark_fulfilled` | admin | In production → Redeemable → Complete, and fulfilment per receipt. |
| `pay_from_reserve`, `release_reserve` | admin | The reserve pays buyers for lost pieces; the rest goes to the studio at the end. |
| `propose_admin`, `accept_admin`, `set_paused` | admin | A two-step handover (for a multisig), and a pause. |

## Run it

Requirements: Rust, the Solana CLI (Agave 4.4.2 or later), Anchor 0.31, Node 22.

Since SIMD-0500 (devnet on 2 Dec 2026, mainnet on 10 Dec 2026), Solana only deploys or upgrades programs built
as SBPF v3. `scripts/build-program.sh` builds the program that way, and Agave 4.4.2's local validator enforces
the same rule as devnet and mainnet.

```bash
npm install --legacy-peer-deps
anchor build                 # the IDL and TypeScript types
scripts/build-program.sh     # the program as SBPF v3, into target/deploy
anchor test --skip-build     # 13 tests on a local validator
```

The app against a local chain, with test USDC and a test wallet:

```bash
solana-test-validator --reset --upgradeable-program E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV \
  target/deploy/umanity_studio.so $(solana-keygen pubkey ~/.config/umanity-studio/dev.json)
node scripts/studio.cjs setup-local      # test USDC, config, test edition T1, app/.env.development.local
cd app && npm install --legacy-peer-deps && npm run dev
```

On devnet the program is deployed at the same address. Its admin can run the suite there, against the shared
config, where every time window is ten times longer because devnet confirms in seconds:

```bash
node scripts/studio.cjs setup-devnet --cluster devnet --keypair <admin keypair>   # once: test USDC, config, T1
ANCHOR_PROVIDER_URL=https://api.devnet.solana.com ANCHOR_WALLET=<admin keypair> \
  npx ts-mocha -p ./tsconfig.json -t 1000000 'tests/**/*.ts'    # 12 tests; initialize is skipped, it already ran
```

The tests refuse to run on mainnet. If a run is stopped while the studio is paused, `node scripts/studio.cjs
unpause --cluster devnet` restarts it.

On mainnet, copy `app/.env.example` to `app/.env.local` and fill in the CoinGecko key.

## Layout

| Path | What |
| --- | --- |
| `programs/umanity-studio` | The Anchor program |
| `tests/` | Program tests (TypeScript; a local validator, or devnet) |
| `app/` | The Next.js app: pages, API routes for CoinGecko, Jupiter and RPC |
| `scripts/studio.cjs` | Admin tool: local and devnet setup, initialize, create an edition, lookup table, status, pause |
| `editions/` | Each edition's published terms and parameters |
