use anchor_lang::prelude::*;

pub const CONFIG_SEED: &[u8] = b"config";
pub const EDITION_SEED: &[u8] = b"edition";
pub const VAULT_SEED: &[u8] = b"vault";
pub const HELP_SEED: &[u8] = b"help";
pub const RECEIPT_SEED: &[u8] = b"receipt";
pub const DAILY_SEED: &[u8] = b"daily";
pub const DAY_SEED: &[u8] = b"day";
pub const BEAR_SEED: &[u8] = b"bear";
pub const FOIL_SEED: &[u8] = b"foil";

/// Days are UTC calendar days, numbered from the Unix epoch.
pub const DAY_SECS: i64 = 86_400;
/// A shelf holds one bit per day from the daily's first day: 1,024 days, about two years and nine months.
pub const SHELF_BYTES: usize = 128;
/// A bear's colours: cherry, sky, butter, mint, caramel.
pub const COLOURS: u8 = 5;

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

/// The daily: each day the bear looks back at the market, and anyone with a bear can collect that day.
#[account]
#[derive(InitSpace)]
pub struct Daily {
    /// Writes each day's record after the day ends. It can do nothing else.
    pub scribe: Pubkey,
    /// The studio wallet whose USDC account receives foil money.
    pub treasury: Pubkey,
    /// What a foil costs, in USDC base units.
    pub foil_price: u64,
    /// The first day a shelf can hold (days since the Unix epoch). It never changes.
    pub first_day: u32,
    /// How many bears there are. The next bear's number is one more.
    pub bears: u32,
    pub bump: u8,
}

/// One day's record. Its card is drawn from these facts, and the reaction is the program's, by the rule
/// in `reaction_for`, so nobody picks it.
#[account]
#[derive(InitSpace)]
pub struct Day {
    /// Days since the Unix epoch (UTC).
    pub index: u32,
    /// SOL's price when the day opened and closed, and its low and high, in micro-USD.
    pub sol_open: u64,
    pub sol_close: u64,
    pub sol_low: u64,
    pub sol_high: u64,
    /// SOL traded during the day, in whole USD.
    pub sol_volume: u64,
    /// The whole crypto market's value when the day opened and closed, in whole USD.
    pub market_open: u64,
    pub market_close: u64,
    /// 0 asleep, 1 stare, 2 brow, 3 away. Never impressed.
    pub reaction: u8,
    /// sha256 of the day's full facts as published, every number with its CoinGecko source.
    pub facts_hash: [u8; 32],
    pub posted_at: i64,
    pub collected: u32,
    pub foils: u32,
    pub bump: u8,
}

/// One person's bear: its number, its colour and every day it collected.
#[account]
#[derive(InitSpace)]
pub struct Bear {
    pub owner: Pubkey,
    pub number: u32,
    pub colour: u8,
    pub joined_at: i64,
    /// One bit per day, counted from `Daily::first_day`.
    pub shelf: [u8; SHELF_BYTES],
    pub collected: u32,
    pub foils: u32,
    pub bump: u8,
}

/// One day's card in foil, numbered in the order they sold.
#[account]
#[derive(InitSpace)]
pub struct Foil {
    pub owner: Pubkey,
    pub day: u32,
    pub number: u32,
    pub paid: u64,
    pub bought_at: i64,
    pub bump: u8,
}
