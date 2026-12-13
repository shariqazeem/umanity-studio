pub mod admin;
pub mod daily;
pub mod edition;
pub mod help;
pub mod preorder;
pub mod reserve;

pub use admin::*;
pub use daily::*;
pub use edition::*;
pub use help::*;
pub use preorder::*;
pub use reserve::*;

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

/// Moves tokens with `transfer_checked`. When `signer` is set, the edition PDA signs.
pub fn move_tokens<'info>(
    token_program: &Program<'info, Token>,
    mint: &Account<'info, Mint>,
    from: &Account<'info, TokenAccount>,
    to: &Account<'info, TokenAccount>,
    authority: AccountInfo<'info>,
    signer: Option<&[&[&[u8]]]>,
    amount: u64,
) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let accounts = TransferChecked {
        from: from.to_account_info(),
        mint: mint.to_account_info(),
        to: to.to_account_info(),
        authority,
    };
    let cpi = match signer {
        Some(seeds) => CpiContext::new_with_signer(token_program.to_account_info(), accounts, seeds),
        None => CpiContext::new(token_program.to_account_info(), accounts),
    };
    token::transfer_checked(cpi, amount, mint.decimals)
}
