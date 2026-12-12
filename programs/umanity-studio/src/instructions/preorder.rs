use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use super::move_tokens;
use crate::errors::StudioError;
use crate::events::*;
use crate::state::*;

#[derive(Accounts)]
pub struct Preorder<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = usdc_mint)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [EDITION_SEED, &edition.id.to_le_bytes()], bump = edition.bump)]
    pub edition: Account<'info, Edition>,
    #[account(
        init,
        payer = buyer,
        space = 8 + Receipt::INIT_SPACE,
        seeds = [RECEIPT_SEED, edition.key().as_ref(), &edition.sold.saturating_add(1).to_le_bytes()],
        bump
    )]
    pub receipt: Account<'info, Receipt>,
    #[account(
        mut,
        constraint = buyer_token.owner == buyer.key() @ StudioError::WrongOwner,
        constraint = buyer_token.mint == usdc_mint.key() @ StudioError::WrongMint
    )]
    pub buyer_token: Account<'info, TokenAccount>,
    #[account(mut, seeds = [VAULT_SEED, edition.key().as_ref()], bump = edition.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, seeds = [HELP_SEED, edition.key().as_ref()], bump = edition.help_vault_bump)]
    pub help_vault: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

impl<'info> Preorder<'info> {
    pub fn handle(&mut self, pieces: u32, receipt_bump: u8) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(!self.config.paused, StudioError::Paused);
        let edition = &self.edition;
        require!(
            edition.stage == Stage::Open && now < edition.deadline,
            StudioError::PreordersClosed
        );
        require!(pieces >= 1, StudioError::BadPieces);
        let sold = edition
            .sold
            .checked_add(pieces)
            .ok_or(StudioError::Overflow)?;
        require!(sold <= edition.max_pieces, StudioError::NotEnoughPieces);

        let held = mul(edition.held_share()?, pieces)?;
        let help = mul(edition.help_share, pieces)?;
        let paid = held.checked_add(help).ok_or(StudioError::Overflow)?;
        let first_number = edition.sold + 1;

        let buyer = self.buyer.to_account_info();
        move_tokens(&self.token_program, &self.usdc_mint, &self.buyer_token, &self.vault, buyer.clone(), None, held)?;
        move_tokens(&self.token_program, &self.usdc_mint, &self.buyer_token, &self.help_vault, buyer, None, help)?;

        self.receipt.set_inner(Receipt {
            edition: self.edition.key(),
            buyer: self.buyer.key(),
            first_number,
            pieces,
            paid,
            reserved_at: now,
            refunded: false,
            help_returned: false,
            fulfilled: false,
            bump: receipt_bump,
        });
        self.edition.sold = sold;

        emit!(Preordered {
            edition: self.edition.key(),
            receipt: self.receipt.key(),
            buyer: self.buyer.key(),
            first_number,
            pieces,
            paid,
        });
        Ok(())
    }
}

/// Refunds one receipt in full after an edition fails. Anyone can call it, and pausing never stops it.
#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = usdc_mint)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [EDITION_SEED, &edition.id.to_le_bytes()], bump = edition.bump)]
    pub edition: Account<'info, Edition>,
    #[account(
        mut,
        has_one = edition,
        seeds = [RECEIPT_SEED, edition.key().as_ref(), &receipt.first_number.to_le_bytes()],
        bump = receipt.bump
    )]
    pub receipt: Account<'info, Receipt>,
    #[account(
        mut,
        constraint = buyer_token.owner == receipt.buyer @ StudioError::WrongOwner,
        constraint = buyer_token.mint == usdc_mint.key() @ StudioError::WrongMint
    )]
    pub buyer_token: Account<'info, TokenAccount>,
    #[account(mut, seeds = [VAULT_SEED, edition.key().as_ref()], bump = edition.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, seeds = [HELP_SEED, edition.key().as_ref()], bump = edition.help_vault_bump)]
    pub help_vault: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

impl<'info> Refund<'info> {
    pub fn handle(&mut self) -> Result<()> {
        let edition = &self.edition;
        require!(edition.stage == Stage::Failed, StudioError::WrongStage);
        require!(!self.receipt.refunded, StudioError::AlreadyRefunded);

        let pieces = self.receipt.pieces;
        let held = mul(edition.held_share()?, pieces)?;
        let help = mul(edition.help_share, pieces)?;
        let id = edition.id.to_le_bytes();
        let seeds: &[&[u8]] = &[EDITION_SEED, &id, &[edition.bump]];
        let authority = self.edition.to_account_info();
        move_tokens(&self.token_program, &self.usdc_mint, &self.vault, &self.buyer_token, authority.clone(), Some(&[seeds]), held)?;
        move_tokens(&self.token_program, &self.usdc_mint, &self.help_vault, &self.buyer_token, authority, Some(&[seeds]), help)?;

        self.receipt.refunded = true;
        self.edition.refunded = self
            .edition
            .refunded
            .checked_add(pieces)
            .ok_or(StudioError::Overflow)?;

        emit!(Refunded {
            edition: self.edition.key(),
            receipt: self.receipt.key(),
            buyer: self.receipt.buyer,
            amount: held + help,
        });
        Ok(())
    }
}
