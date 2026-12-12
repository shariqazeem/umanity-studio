# Umanity Studio

Umanity Studio designs limited editions of its own collectible art and sells them as pre-orders in USDC
on Solana. It earns from what it makes, never from giving. A fixed share of every sale is held for one
real delivery of help, and it moves only on proof.

> Work in progress for the Long Tail hackathon (CoinGecko × Superteam). Everything in this repository was
> built from 12 December 2026. Umanity's earlier giving app is a separate project, closed on 5 December.

## The rules, enforced by the program

1. **Every edition carries a help share,** fixed and disclosed at creation. The program refuses an edition
   without one, or one whose shares don't add up to the price.
2. **Pre-orders refund themselves.** If an edition hasn't reached its minimum by the deadline, anyone can
   trigger a full refund for every buyer.
3. **Help money moves only on proof.**
   - The help share sits in its own vault.
   - It's released to the delivery's payee, fixed when the edition was created, only after proof of the
     delivery has been public for the review window.
   - If there's no proof by the delivery deadline, each buyer's share goes back to them.
4. **No key can redirect it.** The admin can post or withdraw proof, but help money can only go to the
   named delivery or back to buyers. Pausing stops new money and payouts, never refunds or returns.

## Program

`programs/umanity-studio` is an Anchor 0.31 program.

| Instruction | Who | What it does |
| --- | --- | --- |
| `initialize` | upgrade authority | Creates the config with the USDC mint. Front-running the deploy is blocked. |
| `create_edition` | admin | Price and split, minimum and cap, deadlines, review window, terms hash, delivery payee. |
| `preorder` | buyer | Pays in USDC and gets numbered pieces on a receipt. The help share goes straight to the help vault. |
| `settle` | anyone | After the deadline or the last piece: pays the production share, or opens refunds. |
| `refund` | anyone | Full refund for one receipt of a failed edition. |
| `post_proof`, `reject_proof` | admin | The delivery film's hash and link. Posting starts the review window. |
| `release_help` | anyone | Pays the help vault to the named delivery once the review window has passed. |
| `return_help` | anyone | Gives one receipt's help share back if the delivery deadline passed without proof. |
| `advance_stage`, `mark_fulfilled` | admin | In production → Redeemable → Complete, and per-receipt fulfilment. |
| `pay_from_reserve`, `release_reserve` | admin | The reserve pays buyers for lost or damaged pieces; what's left goes to the studio at the end. |
| `propose_admin`, `accept_admin`, `set_paused` | admin | A two-step handover (for a multisig), and a pause. |

## Run the tests

```bash
npm install --legacy-peer-deps
anchor test
```

The tests run on a local validator. They cover the fill, proof and release path; the failure and refund
path (including while paused); the help returning to buyers when proof never comes; and the admin
handover.
