use anchor_lang::prelude::*;

#[event]
pub struct EditionCreated {
    pub edition: Pubkey,
    pub id: u64,
    pub price: u64,
    pub help_share: u64,
    pub min_pieces: u32,
    pub max_pieces: u32,
    pub deadline: i64,
    pub delivery_deadline: i64,
    pub terms_hash: [u8; 32],
}

#[event]
pub struct Preordered {
    pub edition: Pubkey,
    pub receipt: Pubkey,
    pub buyer: Pubkey,
    pub first_number: u32,
    pub pieces: u32,
    pub paid: u64,
}

#[event]
pub struct Settled {
    pub edition: Pubkey,
    pub filled: bool,
    pub sold: u32,
    pub production_paid: u64,
}

#[event]
pub struct Refunded {
    pub edition: Pubkey,
    pub receipt: Pubkey,
    pub buyer: Pubkey,
    pub amount: u64,
}

#[event]
pub struct StageAdvanced {
    pub edition: Pubkey,
    pub stage: u8,
}

#[event]
pub struct ProofPosted {
    pub edition: Pubkey,
    pub proof_hash: [u8; 32],
    pub releasable_at: i64,
}

#[event]
pub struct ProofRejected {
    pub edition: Pubkey,
}

#[event]
pub struct HelpReleased {
    pub edition: Pubkey,
    pub payee: Pubkey,
    pub amount: u64,
}

#[event]
pub struct HelpReturned {
    pub edition: Pubkey,
    pub receipt: Pubkey,
    pub buyer: Pubkey,
    pub amount: u64,
}

#[event]
pub struct ReservePaid {
    pub edition: Pubkey,
    pub to: Pubkey,
    pub amount: u64,
}

#[event]
pub struct DayPosted {
    pub day: Pubkey,
    pub index: u32,
    pub reaction: u8,
    pub sol_open: u64,
    pub sol_close: u64,
}

#[event]
pub struct BearJoined {
    pub bear: Pubkey,
    pub owner: Pubkey,
    pub number: u32,
    pub colour: u8,
}

#[event]
pub struct DayCollected {
    pub bear: Pubkey,
    pub index: u32,
    pub number: u32,
}

#[event]
pub struct FoilBought {
    pub foil: Pubkey,
    pub owner: Pubkey,
    pub index: u32,
    pub number: u32,
    pub paid: u64,
}
