use anchor_lang::prelude::*;

pub const CONFIG_SEED: &[u8] = b"config";
pub const EDITION_SEED: &[u8] = b"edition";
pub const VAULT_SEED: &[u8] = b"vault";
pub const HELP_SEED: &[u8] = b"help";
pub const RECEIPT_SEED: &[u8] = b"receipt";

pub const MAX_URI_LEN: usize = 200;
/// The longest review window an edition may set: 30 days.
pub const MAX_REVIEW_SECS: u32 = 30 * 24 * 60 * 60;

/// One per program. Holds who runs the studio and which mint is money.
#[account]
#[derive(InitSpace)]
pub struct Config {
    /// Creates editions, posts proof and moves editions through production.
    /// Meant to become a multisig before real customer money.
    pub admin: Pubkey,
    /// Two-step handover: set by `propose_admin`, cleared by `accept_admin`.
    pub pending_admin: Pubkey,
    /// The only token the studio takes (USDC).
    pub usdc_mint: Pubkey,
    /// Stops new editions, new pre-orders and the studio's own payouts. Refunds, help returns and
    /// releases to a delivery's fixed payee are never paused, and a paused edition that passes its
    /// delivery deadline settles as failed so buyers can be refunded.
    pub paused: bool,
    pub edition_count: u64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum Stage {
    /// Taking pre-orders until the deadline or the last piece.
    Open,
    /// Closed under its minimum: every buyer can be refunded in full.
    Failed,
    /// Filled: the production share went to the studio and the press is printing.
    InProduction,
    /// Pieces are made and numbered, and buyers can redeem them.
    Redeemable,
    /// Every piece has shipped. What's left of the reserve can go to the studio.
    Complete,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum HelpState {
    /// The help share is held, waiting for proof.
    Locked,
    /// Proof is posted and its review window is running.
    Proven,
    /// Paid to the delivery.
    Released,
    /// No proof by the delivery deadline: each buyer can take their share back.
    Returning,
}

/// One limited edition and the rules it was sold under. The split, the payee of
/// the help share and the deadlines can't change after creation.
#[account]
#[derive(InitSpace)]
pub struct Edition {
    pub id: u64,
    /// Receives the production share when the edition fills, and the reserve at the end.
    pub studio: Pubkey,
    /// Receives the help share once the delivery is proven. Fixed at creation.
    pub delivery_payee: Pubkey,
    /// Price of one piece in the mint's base units. Always production + help + reserve.
    pub price: u64,
    pub production_share: u64,
    pub help_share: u64,
    pub reserve_share: u64,
    pub min_pieces: u32,
    pub max_pieces: u32,
    pub sold: u32,
    pub refunded: u32,
    pub help_returned: u32,
    /// Total paid out of the reserve to buyers (for lost or damaged pieces).
    pub reserve_paid: u64,
    /// Pre-orders close at this time.
    pub deadline: i64,
    /// Proof of the delivery must be posted by this time, or the help share goes back.
    pub delivery_deadline: i64,
    /// How long proof stays public before the help share can be released.
    pub review_secs: u32,
    pub proof_posted_at: i64,
    pub stage: Stage,
    pub help: HelpState,
    /// sha256 of the edition's published terms: the art, the delivery and the split.
    pub terms_hash: [u8; 32],
    /// sha256 of the delivery film.
    pub proof_hash: [u8; 32],
    #[max_len(200)]
    pub uri: String,
    #[max_len(200)]
    pub proof_uri: String,
    pub bump: u8,
    pub vault_bump: u8,
    pub help_vault_bump: u8,
}

impl Edition {
    pub fn is_filled(&self) -> bool {
        matches!(
            self.stage,
            Stage::InProduction | Stage::Redeemable | Stage::Complete
        )
    }

    pub fn held_share(&self) -> Result<u64> {
        self.production_share
            .checked_add(self.reserve_share)
            .ok_or(error!(crate::errors::StudioError::Overflow))
    }
}

/// One purchase: a run of numbered pieces in one edition.
#[account]
#[derive(InitSpace)]
pub struct Receipt {
    pub edition: Pubkey,
    pub buyer: Pubkey,
    /// The piece numbers are first_number ..= first_number + pieces - 1.
    pub first_number: u32,
    pub pieces: u32,
    pub paid: u64,
    pub reserved_at: i64,
    pub refunded: bool,
    pub help_returned: bool,
    pub fulfilled: bool,
    pub bump: u8,
}

pub fn mul(amount: u64, pieces: u32) -> Result<u64> {
    amount
        .checked_mul(pieces as u64)
        .ok_or(error!(crate::errors::StudioError::Overflow))
}
