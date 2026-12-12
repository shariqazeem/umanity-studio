use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use super::move_tokens;
use crate::errors::StudioError;
use crate::events::*;
use crate::state::*;

/// Pays a buyer from the reserve, for a lost or damaged piece. The reserve can only
/// ever go to a receipt's buyer, or to the studio once every piece has shipped.
#[derive(Accounts)]
pub struct PayFromReserve<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin, has_one = usdc_mint)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [EDITION_SEED, &edition.id.to_le_bytes()], bump = edition.bump)]
    pub edition: Account<'info, Edition>,
    #[account(has_one = edition)]
    pub receipt: Account<'info, Receipt>,
    #[account(
        mut,
        constraint = buyer_token.owner == receipt.buyer @ StudioError::WrongOwner,
        constraint = buyer_token.mint == usdc_mint.key() @ StudioError::WrongMint
    )]
    pub buyer_token: Account<'info, TokenAccount>,
    #[account(mut, seeds = [VAULT_SEED, edition.key().as_ref()], bump = edition.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

impl<'info> PayFromReserve<'info> {
    pub fn handle(&mut self, amount: u64) -> Result<()> {
        let edition = &self.edition;
        require!(edition.is_filled(), StudioError::WrongStage);
        require!(!self.receipt.refunded, StudioError::AlreadyRefunded);
        require!(amount > 0, StudioError::NothingToPay);
        require!(amount <= self.vault.amount, StudioError::ReserveTooSmall);

        let id = edition.id.to_le_bytes();
        let seeds: &[&[u8]] = &[EDITION_SEED, &id, &[edition.bump]];
        move_tokens(
            &self.token_program,
            &self.usdc_mint,
            &self.vault,
            &self.buyer_token,
            self.edition.to_account_info(),
            Some(&[seeds]),
            amount,
        )?;
        self.edition.reserve_paid = self
            .edition
            .reserve_paid
            .checked_add(amount)
            .ok_or(StudioError::Overflow)?;

        emit!(ReservePaid {
            edition: self.edition.key(),
            to: self.receipt.buyer,
            amount,
        });
        Ok(())
    }
}

/// Once every piece has shipped, what's left of the reserve goes to the studio.
#[derive(Accounts)]
pub struct ReleaseReserve<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin, has_one = usdc_mint)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [EDITION_SEED, &edition.id.to_le_bytes()], bump = edition.bump)]
    pub edition: Account<'info, Edition>,
    #[account(mut, seeds = [VAULT_SEED, edition.key().as_ref()], bump = edition.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = studio_token.owner == edition.studio @ StudioError::WrongOwner,
        constraint = studio_token.mint == usdc_mint.key() @ StudioError::WrongMint
    )]
    pub studio_token: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

impl<'info> ReleaseReserve<'info> {
    pub fn handle(&mut self) -> Result<()> {
        require!(!self.config.paused, StudioError::Paused);
        let edition = &self.edition;
        require!(edition.stage == Stage::Complete, StudioError::WrongStage);
        let amount = self.vault.amount;
        require!(amount > 0, StudioError::NothingToPay);

        let id = edition.id.to_le_bytes();
        let seeds: &[&[u8]] = &[EDITION_SEED, &id, &[edition.bump]];
        move_tokens(
            &self.token_program,
            &self.usdc_mint,
            &self.vault,
            &self.studio_token,
            self.edition.to_account_info(),
            Some(&[seeds]),
            amount,
        )?;

        emit!(ReservePaid {
            edition: self.edition.key(),
            to: self.edition.studio,
            amount,
        });
        Ok(())
    }
}
