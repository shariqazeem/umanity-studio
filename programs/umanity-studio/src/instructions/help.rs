use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use super::{move_tokens, AdminEdition};
use crate::errors::StudioError;
use crate::events::*;
use crate::state::*;

impl<'info> AdminEdition<'info> {
    /// Posts the delivery film's hash and link. Starts the public review window.
    /// Posting again before release replaces the proof and restarts the window.
    pub fn post_proof(&mut self, proof_hash: [u8; 32], proof_uri: String) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let edition = &self.edition;
        require!(edition.is_filled(), StudioError::WrongStage);
        require!(
            matches!(edition.help, HelpState::Locked | HelpState::Proven),
            StudioError::HelpSettled
        );
        require!(now <= edition.delivery_deadline, StudioError::DeliveryDeadlinePassed);
        require!(proof_hash != [0; 32], StudioError::EmptyProof);
        require!(proof_uri.len() <= MAX_URI_LEN, StudioError::UriTooLong);

        let releasable_at = now
            .checked_add(edition.review_secs as i64)
            .ok_or(StudioError::Overflow)?;
        self.edition.proof_hash = proof_hash;
        self.edition.proof_uri = proof_uri;
        self.edition.proof_posted_at = now;
        self.edition.help = HelpState::Proven;

        emit!(ProofPosted {
            edition: self.edition.key(),
            proof_hash,
            releasable_at,
        });
        Ok(())
    }

    /// Withdraws a proof during its review window. A new proof is needed before the
    /// delivery deadline, or the help share goes back to the buyers.
    pub fn reject_proof(&mut self) -> Result<()> {
        require!(self.edition.help == HelpState::Proven, StudioError::NoProof);
        self.edition.proof_hash = [0; 32];
        self.edition.proof_uri = String::new();
        self.edition.proof_posted_at = 0;
        self.edition.help = HelpState::Locked;
        emit!(ProofRejected {
            edition: self.edition.key(),
        });
        Ok(())
    }
}

/// Pays the help vault to the delivery once its proof has been public for the review window.
/// Anyone can call it. The payee was fixed when the edition was created.
#[derive(Accounts)]
pub struct ReleaseHelp<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = usdc_mint)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [EDITION_SEED, &edition.id.to_le_bytes()], bump = edition.bump)]
    pub edition: Account<'info, Edition>,
    #[account(mut, seeds = [HELP_SEED, edition.key().as_ref()], bump = edition.help_vault_bump)]
    pub help_vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = payee_token.owner == edition.delivery_payee @ StudioError::WrongOwner,
        constraint = payee_token.mint == usdc_mint.key() @ StudioError::WrongMint
    )]
    pub payee_token: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

impl<'info> ReleaseHelp<'info> {
    pub fn handle(&mut self) -> Result<()> {
        // Not pausable: the payee was fixed at creation and the proof has stood for the review
        // window, so a pause could only hold the help share hostage.
        let now = Clock::get()?.unix_timestamp;
        let edition = &self.edition;
        require!(edition.help == HelpState::Proven, StudioError::NoProof);
        let releasable_at = edition
            .proof_posted_at
            .checked_add(edition.review_secs as i64)
            .ok_or(StudioError::Overflow)?;
        require!(now >= releasable_at, StudioError::ReviewWindowOpen);

        let amount = self.help_vault.amount;
        require!(amount > 0, StudioError::NothingToPay);
        let id = edition.id.to_le_bytes();
        let seeds: &[&[u8]] = &[EDITION_SEED, &id, &[edition.bump]];
        move_tokens(
            &self.token_program,
            &self.usdc_mint,
            &self.help_vault,
            &self.payee_token,
            self.edition.to_account_info(),
            Some(&[seeds]),
            amount,
        )?;
        self.edition.help = HelpState::Released;

        emit!(HelpReleased {
            edition: self.edition.key(),
            payee: self.edition.delivery_payee,
            amount,
        });
        Ok(())
    }
}

/// After the delivery deadline with no standing proof, sends one receipt's help share
/// back to its buyer. Anyone can call it, and pausing never stops it.
#[derive(Accounts)]
pub struct ReturnHelp<'info> {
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
    #[account(mut, seeds = [HELP_SEED, edition.key().as_ref()], bump = edition.help_vault_bump)]
    pub help_vault: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

impl<'info> ReturnHelp<'info> {
    pub fn handle(&mut self) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let edition = &self.edition;
        require!(edition.is_filled(), StudioError::WrongStage);
        require!(
            matches!(edition.help, HelpState::Locked | HelpState::Returning),
            StudioError::HelpSettled
        );
        require!(now > edition.delivery_deadline, StudioError::DeliveryDeadlineNotPassed);
        require!(!self.receipt.help_returned, StudioError::AlreadyReturned);
        require!(!self.receipt.refunded, StudioError::AlreadyRefunded);

        let pieces = self.receipt.pieces;
        let amount = mul(edition.help_share, pieces)?;
        let id = edition.id.to_le_bytes();
        let seeds: &[&[u8]] = &[EDITION_SEED, &id, &[edition.bump]];
        move_tokens(
            &self.token_program,
            &self.usdc_mint,
            &self.help_vault,
            &self.buyer_token,
            self.edition.to_account_info(),
            Some(&[seeds]),
            amount,
        )?;

        self.receipt.help_returned = true;
        self.edition.help = HelpState::Returning;
        self.edition.help_returned = self
            .edition
            .help_returned
            .checked_add(pieces)
            .ok_or(StudioError::Overflow)?;

        emit!(HelpReturned {
            edition: self.edition.key(),
            receipt: self.receipt.key(),
            buyer: self.receipt.buyer,
            amount,
        });
        Ok(())
    }
}
