use anchor_lang::prelude::*;

#[error_code]
pub enum StudioError {
    #[msg("The studio is paused")]
    Paused,
    #[msg("Only the program's upgrade authority can initialize it")]
    NotUpgradeAuthority,
    #[msg("The price must be above zero")]
    ZeroPrice,
    #[msg("Every edition must hold a share for help")]
    NoHelpShare,
    #[msg("The shares must add up to the price")]
    BadSplit,
    #[msg("The piece counts are invalid")]
    BadPieces,
    #[msg("The deadlines are invalid")]
    BadDeadlines,
    #[msg("The review window is too long")]
    ReviewTooLong,
    #[msg("A link is too long")]
    UriTooLong,
    #[msg("A wallet is missing")]
    MissingWallet,
    #[msg("Proof needs a file hash")]
    EmptyProof,
    #[msg("Pre-orders are closed")]
    PreordersClosed,
    #[msg("Not enough pieces left")]
    NotEnoughPieces,
    #[msg("The edition is still taking pre-orders")]
    StillOpen,
    #[msg("The edition isn't at the right stage for this")]
    WrongStage,
    #[msg("This receipt has already been refunded")]
    AlreadyRefunded,
    #[msg("This receipt's help share has already gone back")]
    AlreadyReturned,
    #[msg("The delivery deadline has passed")]
    DeliveryDeadlinePassed,
    #[msg("The delivery deadline hasn't passed yet")]
    DeliveryDeadlineNotPassed,
    #[msg("No proof is waiting")]
    NoProof,
    #[msg("The review window is still open")]
    ReviewWindowOpen,
    #[msg("The help share has already been settled")]
    HelpSettled,
    #[msg("The token account belongs to someone else")]
    WrongOwner,
    #[msg("The token account holds the wrong token")]
    WrongMint,
    #[msg("There's nothing to pay")]
    NothingToPay,
    #[msg("The reserve doesn't hold that much")]
    ReserveTooSmall,
    #[msg("No admin handover is pending")]
    NoPendingAdmin,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("A day can only be written once it's over")]
    DayNotOver,
    #[msg("That day is before the first day a shelf holds")]
    BeforeFirstDay,
    #[msg("The day's facts don't add up")]
    BadFacts,
    #[msg("There's no bear in that colour")]
    BadColour,
    #[msg("A day can only be collected on the day after it")]
    DayClosed,
    #[msg("This bear already collected that day")]
    AlreadyCollected,
    #[msg("This shelf can't hold that day")]
    ShelfFull,
}
