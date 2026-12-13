//! Umanity Studio sells limited editions as pre-orders.
//!
//! The rules, all enforced here:
//! - If an edition doesn't reach its minimum by the deadline, every buyer is refunded in full.
//! - A fixed help share of every sale sits in its own vault for one named delivery. It's paid
//!   out only after proof has been public for the review window. With no proof by the delivery
//!   deadline, it goes back to the buyers.
//! - No key, the admin's included, can send help money anywhere else or hold it back. Refunds,
//!   returns and releases to the fixed payee can't be paused.
//!
//! The daily, in between editions: each day's market, written on-chain after the day ends, with the
//! bear's reaction picked by the program's own rule. Anyone with a bear collects it free the next day,
//! or buys it in foil.
use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

pub use instructions::*;

declare_id!("E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV");

#[program]
pub mod umanity_studio {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        ctx.accounts.handle(ctx.bumps.config)
    }

    pub fn propose_admin(ctx: Context<AdminOnly>, new_admin: Pubkey) -> Result<()> {
        ctx.accounts.propose_admin(new_admin)
    }

    pub fn accept_admin(ctx: Context<AcceptAdmin>) -> Result<()> {
        ctx.accounts.handle()
    }

    pub fn set_paused(ctx: Context<AdminOnly>, paused: bool) -> Result<()> {
        ctx.accounts.set_paused(paused)
    }

    pub fn create_edition(ctx: Context<CreateEdition>, args: EditionArgs) -> Result<()> {
        ctx.accounts.handle(args, &ctx.bumps)
    }

    pub fn preorder(ctx: Context<Preorder>, pieces: u32) -> Result<()> {
        ctx.accounts.handle(pieces, ctx.bumps.receipt)
    }

    pub fn settle(ctx: Context<Settle>) -> Result<()> {
        ctx.accounts.handle()
    }

    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        ctx.accounts.handle()
    }

    pub fn advance_stage(ctx: Context<AdminEdition>) -> Result<()> {
        ctx.accounts.advance_stage()
    }

    pub fn mark_fulfilled(ctx: Context<MarkFulfilled>) -> Result<()> {
        ctx.accounts.handle()
    }

    pub fn post_proof(ctx: Context<AdminEdition>, proof_hash: [u8; 32], proof_uri: String) -> Result<()> {
        ctx.accounts.post_proof(proof_hash, proof_uri)
    }

    pub fn reject_proof(ctx: Context<AdminEdition>) -> Result<()> {
        ctx.accounts.reject_proof()
    }

    pub fn release_help(ctx: Context<ReleaseHelp>) -> Result<()> {
        ctx.accounts.handle()
    }

    pub fn return_help(ctx: Context<ReturnHelp>) -> Result<()> {
        ctx.accounts.handle()
    }

    pub fn pay_from_reserve(ctx: Context<PayFromReserve>, amount: u64) -> Result<()> {
        ctx.accounts.handle(amount)
    }

    pub fn release_reserve(ctx: Context<ReleaseReserve>) -> Result<()> {
        ctx.accounts.handle()
    }

    pub fn open_daily(ctx: Context<OpenDaily>, args: DailyArgs, first_day: u32) -> Result<()> {
        ctx.accounts.handle(args, first_day, ctx.bumps.daily)
    }

    pub fn set_daily(ctx: Context<SetDaily>, args: DailyArgs) -> Result<()> {
        ctx.accounts.handle(args)
    }

    pub fn post_day(ctx: Context<PostDay>, index: u32, facts: DayFacts) -> Result<()> {
        ctx.accounts.handle(index, facts, ctx.bumps.day)
    }

    pub fn join(ctx: Context<Join>, colour: u8) -> Result<()> {
        ctx.accounts.handle(colour, ctx.bumps.bear)
    }

    pub fn collect(ctx: Context<Collect>, index: u32) -> Result<()> {
        ctx.accounts.handle(index)
    }

    pub fn buy_foil(ctx: Context<BuyFoil>, index: u32) -> Result<()> {
        ctx.accounts.handle(index, ctx.bumps.foil)
    }
}
