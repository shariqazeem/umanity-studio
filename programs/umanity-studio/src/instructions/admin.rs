use anchor_lang::prelude::*;
use anchor_spl::token::Mint;

use crate::errors::StudioError;
use crate::program::UmanityStudio;
use crate::state::*;

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        init,
        payer = admin,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    pub usdc_mint: Account<'info, Mint>,
    /// Only the program's upgrade authority may initialize, so nobody can front-run the deploy.
    #[account(constraint = program.programdata_address()? == Some(program_data.key()))]
    pub program: Program<'info, UmanityStudio>,
    #[account(
        constraint = program_data.upgrade_authority_address == Some(admin.key())
            @ StudioError::NotUpgradeAuthority
    )]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}

impl<'info> Initialize<'info> {
    pub fn handle(&mut self, bump: u8) -> Result<()> {
        self.config.set_inner(Config {
            admin: self.admin.key(),
            pending_admin: Pubkey::default(),
            usdc_mint: self.usdc_mint.key(),
            paused: false,
            edition_count: 0,
            bump,
        });
        Ok(())
    }
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}

impl<'info> AdminOnly<'info> {
    pub fn propose_admin(&mut self, new_admin: Pubkey) -> Result<()> {
        require!(new_admin != Pubkey::default(), StudioError::MissingWallet);
        self.config.pending_admin = new_admin;
        Ok(())
    }

    pub fn set_paused(&mut self, paused: bool) -> Result<()> {
        self.config.paused = paused;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    pub new_admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
}

impl<'info> AcceptAdmin<'info> {
    pub fn handle(&mut self) -> Result<()> {
        require!(
            self.config.pending_admin != Pubkey::default()
                && self.config.pending_admin == self.new_admin.key(),
            StudioError::NoPendingAdmin
        );
        self.config.admin = self.new_admin.key();
        self.config.pending_admin = Pubkey::default();
        Ok(())
    }
}
