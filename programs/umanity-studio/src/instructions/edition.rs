use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use super::move_tokens;
use crate::errors::StudioError;
use crate::events::*;
use crate::state::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct EditionArgs {
    pub studio: Pubkey,
    pub delivery_payee: Pubkey,
    pub price: u64,
    pub production_share: u64,
    pub help_share: u64,
    pub reserve_share: u64,
    pub min_pieces: u32,
    pub max_pieces: u32,
    pub deadline: i64,
    pub delivery_deadline: i64,
    pub review_secs: u32,
    pub terms_hash: [u8; 32],
    pub uri: String,
}

#[derive(Accounts)]
pub struct CreateEdition<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin,
        has_one = usdc_mint
    )]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = admin,
        space = 8 + Edition::INIT_SPACE,
        seeds = [EDITION_SEED, &config.edition_count.to_le_bytes()],
        bump
    )]
    pub edition: Account<'info, Edition>,
    #[account(
        init,
        payer = admin,
        seeds = [VAULT_SEED, edition.key().as_ref()],
        bump,
        token::mint = usdc_mint,
        token::authority = edition
    )]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        init,
        payer = admin,
        seeds = [HELP_SEED, edition.key().as_ref()],
        bump,
        token::mint = usdc_mint,
        token::authority = edition
    )]
    pub help_vault: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

impl<'info> CreateEdition<'info> {
    pub fn handle(&mut self, args: EditionArgs, bumps: &CreateEditionBumps) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(!self.config.paused, StudioError::Paused);
        require!(args.price > 0, StudioError::ZeroPrice);
        require!(args.help_share > 0, StudioError::NoHelpShare);
        let total = args
            .production_share
            .checked_add(args.help_share)
            .and_then(|s| s.checked_add(args.reserve_share))
            .ok_or(StudioError::Overflow)?;
        require!(total == args.price, StudioError::BadSplit);
        require!(
            args.min_pieces >= 1 && args.min_pieces <= args.max_pieces,
            StudioError::BadPieces
        );
        // Guard the worst case so later arithmetic can't overflow.
        mul(args.price, args.max_pieces)?;
        require!(
            args.deadline > now && args.delivery_deadline > args.deadline,
            StudioError::BadDeadlines
        );
        require!(args.review_secs <= MAX_REVIEW_SECS, StudioError::ReviewTooLong);
        require!(args.uri.len() <= MAX_URI_LEN, StudioError::UriTooLong);
        require!(
            args.studio != Pubkey::default() && args.delivery_payee != Pubkey::default(),
            StudioError::MissingWallet
        );

        let id = self.config.edition_count;
        self.edition.set_inner(Edition {
            id,
            studio: args.studio,
            delivery_payee: args.delivery_payee,
            price: args.price,
            production_share: args.production_share,
            help_share: args.help_share,
            reserve_share: args.reserve_share,
            min_pieces: args.min_pieces,
            max_pieces: args.max_pieces,
            sold: 0,
            refunded: 0,
            help_returned: 0,
            reserve_paid: 0,
            deadline: args.deadline,
            delivery_deadline: args.delivery_deadline,
            review_secs: args.review_secs,
            proof_posted_at: 0,
            stage: Stage::Open,
            help: HelpState::Locked,
            terms_hash: args.terms_hash,
            proof_hash: [0; 32],
            uri: args.uri,
            proof_uri: String::new(),
            bump: bumps.edition,
            vault_bump: bumps.vault,
            help_vault_bump: bumps.help_vault,
        });
        self.config.edition_count = id.checked_add(1).ok_or(StudioError::Overflow)?;

        emit!(EditionCreated {
            edition: self.edition.key(),
            id,
            price: args.price,
            help_share: args.help_share,
            min_pieces: args.min_pieces,
            max_pieces: args.max_pieces,
            deadline: args.deadline,
            delivery_deadline: args.delivery_deadline,
            terms_hash: args.terms_hash,
        });
        Ok(())
    }
}

/// Closes pre-orders once the deadline passes or the last piece sells. Anyone can call it.
#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = usdc_mint)]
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

impl<'info> Settle<'info> {
    pub fn handle(&mut self) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let edition = &self.edition;
        require!(edition.stage == Stage::Open, StudioError::WrongStage);
        require!(
            now >= edition.deadline || edition.sold >= edition.max_pieces,
            StudioError::StillOpen
        );

        let mut filled = edition.sold >= edition.min_pieces;
        // A pause holds back the studio's production money, but it can't trap buyers: once the
        // delivery deadline has passed, a paused edition settles as failed and refunds open.
        if filled && self.config.paused {
            require!(now > edition.delivery_deadline, StudioError::Paused);
            filled = false;
        }
        let mut production_paid = 0;
        if filled {
            production_paid = mul(edition.production_share, edition.sold)?;
            let id = edition.id.to_le_bytes();
            let seeds: &[&[u8]] = &[EDITION_SEED, &id, &[edition.bump]];
            move_tokens(
                &self.token_program,
                &self.usdc_mint,
                &self.vault,
                &self.studio_token,
                self.edition.to_account_info(),
                Some(&[seeds]),
                production_paid,
            )?;
            self.edition.stage = Stage::InProduction;
        } else {
            self.edition.stage = Stage::Failed;
        }

        emit!(Settled {
            edition: self.edition.key(),
            filled,
            sold: self.edition.sold,
            production_paid,
        });
        Ok(())
    }
}

/// Admin actions on one edition: production stages and proof.
#[derive(Accounts)]
pub struct AdminEdition<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [EDITION_SEED, &edition.id.to_le_bytes()], bump = edition.bump)]
    pub edition: Account<'info, Edition>,
}

impl<'info> AdminEdition<'info> {
    pub fn advance_stage(&mut self) -> Result<()> {
        let next = match self.edition.stage {
            Stage::InProduction => Stage::Redeemable,
            Stage::Redeemable => Stage::Complete,
            _ => return err!(StudioError::WrongStage),
        };
        self.edition.stage = next;
        emit!(StageAdvanced {
            edition: self.edition.key(),
            stage: next as u8,
        });
        Ok(())
    }
}

#[derive(Accounts)]
pub struct MarkFulfilled<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(seeds = [EDITION_SEED, &edition.id.to_le_bytes()], bump = edition.bump)]
    pub edition: Account<'info, Edition>,
    #[account(mut, has_one = edition)]
    pub receipt: Account<'info, Receipt>,
}

impl<'info> MarkFulfilled<'info> {
    pub fn handle(&mut self) -> Result<()> {
        require!(
            matches!(self.edition.stage, Stage::Redeemable | Stage::Complete),
            StudioError::WrongStage
        );
        require!(!self.receipt.refunded, StudioError::AlreadyRefunded);
        self.receipt.fulfilled = true;
        Ok(())
    }
}
