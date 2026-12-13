//! The daily. Each midnight UTC the scribe writes the day that just ended: SOL's open, close, low, high
//! and volume, and the whole market's value, from CoinGecko. The program picks the bear's reaction by a
//! published rule. All the next day, anyone with a bear can collect that day for free, or buy it in foil.
use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use super::move_tokens;
use crate::errors::StudioError;
use crate::events::*;
use crate::state::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct DailyArgs {
    pub scribe: Pubkey,
    pub treasury: Pubkey,
    pub foil_price: u64,
}

fn check_args(args: &DailyArgs) -> Result<()> {
    require!(
        args.scribe != Pubkey::default() && args.treasury != Pubkey::default(),
        StudioError::MissingWallet
    );
    require!(args.foil_price > 0, StudioError::ZeroPrice);
    Ok(())
}

fn today() -> Result<i64> {
    Ok(Clock::get()?.unix_timestamp / DAY_SECS)
}

/// The bear's reaction to a day: how far SOL moved from the day's open to its close.
/// Under 2%: asleep. Under 5%: stare. Under 10%: one brow up. 10% or more: it turns away. Never impressed.
pub fn reaction_for(open: u64, close: u64) -> Result<u8> {
    let moved = (open.abs_diff(close) as u128)
        .checked_mul(10_000)
        .ok_or(StudioError::Overflow)?
        / open as u128;
    Ok(match moved {
        0..=199 => 0,
        200..=499 => 1,
        500..=999 => 2,
        _ => 3,
    })
}

/// Puts a day on a bear's shelf. Returns false if it was already there.
fn shelve(bear: &mut Bear, day: &mut Day, first_day: u32) -> Result<bool> {
    let slot = day
        .index
        .checked_sub(first_day)
        .ok_or(StudioError::BeforeFirstDay)? as usize;
    require!(slot < SHELF_BYTES * 8, StudioError::ShelfFull);
    let (byte, bit) = (slot / 8, 1u8 << (slot % 8));
    if bear.shelf[byte] & bit != 0 {
        return Ok(false);
    }
    bear.shelf[byte] |= bit;
    bear.collected = bear.collected.checked_add(1).ok_or(StudioError::Overflow)?;
    day.collected = day.collected.checked_add(1).ok_or(StudioError::Overflow)?;
    Ok(true)
}

/// A day can be collected, or bought in foil, only on the day after it, while its card is new.
fn require_open(day: &Day) -> Result<()> {
    require!(today()? == day.index as i64 + 1, StudioError::DayClosed);
    Ok(())
}

/// Opens the daily, once. Admin only.
#[derive(Accounts)]
pub struct OpenDaily<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(init, payer = admin, space = 8 + Daily::INIT_SPACE, seeds = [DAILY_SEED], bump)]
    pub daily: Account<'info, Daily>,
    pub system_program: Program<'info, System>,
}

impl<'info> OpenDaily<'info> {
    pub fn handle(&mut self, args: DailyArgs, first_day: u32, bump: u8) -> Result<()> {
        check_args(&args)?;
        self.daily.set_inner(Daily {
            scribe: args.scribe,
            treasury: args.treasury,
            foil_price: args.foil_price,
            first_day,
            bears: 0,
            bump,
        });
        Ok(())
    }
}

/// Changes the scribe, the treasury or the foil price. Admin only. The first day never changes, so no
/// shelf ever shifts.
#[derive(Accounts)]
pub struct SetDaily<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [DAILY_SEED], bump = daily.bump)]
    pub daily: Account<'info, Daily>,
}

impl<'info> SetDaily<'info> {
    pub fn handle(&mut self, args: DailyArgs) -> Result<()> {
        check_args(&args)?;
        self.daily.scribe = args.scribe;
        self.daily.treasury = args.treasury;
        self.daily.foil_price = args.foil_price;
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct DayFacts {
    pub sol_open: u64,
    pub sol_close: u64,
    pub sol_low: u64,
    pub sol_high: u64,
    pub sol_volume: u64,
    pub market_open: u64,
    pub market_close: u64,
    pub facts_hash: [u8; 32],
}

/// Writes a day that has ended. Scribe only, once per day.
#[derive(Accounts)]
#[instruction(index: u32)]
pub struct PostDay<'info> {
    #[account(mut)]
    pub scribe: Signer<'info>,
    #[account(seeds = [DAILY_SEED], bump = daily.bump, has_one = scribe)]
    pub daily: Account<'info, Daily>,
    #[account(
        init,
        payer = scribe,
        space = 8 + Day::INIT_SPACE,
        seeds = [DAY_SEED, &index.to_le_bytes()],
        bump
    )]
    pub day: Account<'info, Day>,
    pub system_program: Program<'info, System>,
}

impl<'info> PostDay<'info> {
    pub fn handle(&mut self, index: u32, facts: DayFacts, bump: u8) -> Result<()> {
        require!((index as i64) < today()?, StudioError::DayNotOver);
        require!(index >= self.daily.first_day, StudioError::BeforeFirstDay);
        require!(
            facts.sol_open > 0
                && facts.sol_close > 0
                && facts.sol_low <= facts.sol_high
                && facts.market_open > 0
                && facts.market_close > 0,
            StudioError::BadFacts
        );
        let reaction = reaction_for(facts.sol_open, facts.sol_close)?;
        self.day.set_inner(Day {
            index,
            sol_open: facts.sol_open,
            sol_close: facts.sol_close,
            sol_low: facts.sol_low,
            sol_high: facts.sol_high,
            sol_volume: facts.sol_volume,
            market_open: facts.market_open,
            market_close: facts.market_close,
            reaction,
            facts_hash: facts.facts_hash,
            posted_at: Clock::get()?.unix_timestamp,
            collected: 0,
            foils: 0,
            bump,
        });
        emit!(DayPosted {
            day: self.day.key(),
            index,
            reaction,
            sol_open: facts.sol_open,
            sol_close: facts.sol_close,
        });
        Ok(())
    }
}

/// Gets a bear, numbered in the order bears arrive, in the colour its owner picks. The payer can be the
/// owner, or the studio paying the rent for them; the bear belongs to the owner either way.
#[derive(Accounts)]
pub struct Join<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub owner: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [DAILY_SEED], bump = daily.bump)]
    pub daily: Account<'info, Daily>,
    #[account(
        init,
        payer = payer,
        space = 8 + Bear::INIT_SPACE,
        seeds = [BEAR_SEED, owner.key().as_ref()],
        bump
    )]
    pub bear: Account<'info, Bear>,
    pub system_program: Program<'info, System>,
}

impl<'info> Join<'info> {
    pub fn handle(&mut self, colour: u8, bump: u8) -> Result<()> {
        require!(!self.config.paused, StudioError::Paused);
        require!(colour < COLOURS, StudioError::BadColour);
        let number = self.daily.bears.checked_add(1).ok_or(StudioError::Overflow)?;
        self.daily.bears = number;
        self.bear.set_inner(Bear {
            owner: self.owner.key(),
            number,
            colour,
            joined_at: Clock::get()?.unix_timestamp,
            shelf: [0; SHELF_BYTES],
            collected: 0,
            foils: 0,
            bump,
        });
        emit!(BearJoined {
            bear: self.bear.key(),
            owner: self.owner.key(),
            number,
            colour,
        });
        Ok(())
    }
}

/// Collects a day: free, once per bear, on the day after it.
#[derive(Accounts)]
#[instruction(index: u32)]
pub struct Collect<'info> {
    pub owner: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(seeds = [DAILY_SEED], bump = daily.bump)]
    pub daily: Account<'info, Daily>,
    #[account(mut, seeds = [DAY_SEED, &index.to_le_bytes()], bump = day.bump)]
    pub day: Account<'info, Day>,
    #[account(mut, seeds = [BEAR_SEED, owner.key().as_ref()], bump = bear.bump, has_one = owner)]
    pub bear: Account<'info, Bear>,
}

impl<'info> Collect<'info> {
    pub fn handle(&mut self, index: u32) -> Result<()> {
        require!(!self.config.paused, StudioError::Paused);
        require_open(&self.day)?;
        require!(
            shelve(&mut self.bear, &mut self.day, self.daily.first_day)?,
            StudioError::AlreadyCollected
        );
        emit!(DayCollected {
            bear: self.bear.key(),
            index,
            number: self.bear.number,
        });
        Ok(())
    }
}

/// Buys a day's card in foil, numbered, on the day after it. The USDC goes straight to the studio's
/// treasury. A foil also collects the day.
#[derive(Accounts)]
#[instruction(index: u32)]
pub struct BuyFoil<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = usdc_mint)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [DAILY_SEED], bump = daily.bump)]
    pub daily: Box<Account<'info, Daily>>,
    #[account(mut, seeds = [DAY_SEED, &index.to_le_bytes()], bump = day.bump)]
    pub day: Box<Account<'info, Day>>,
    #[account(
        mut,
        seeds = [BEAR_SEED, buyer.key().as_ref()],
        bump = bear.bump,
        constraint = bear.owner == buyer.key() @ StudioError::WrongOwner
    )]
    pub bear: Box<Account<'info, Bear>>,
    #[account(
        init,
        payer = buyer,
        space = 8 + Foil::INIT_SPACE,
        seeds = [FOIL_SEED, &index.to_le_bytes(), buyer.key().as_ref()],
        bump
    )]
    pub foil: Box<Account<'info, Foil>>,
    #[account(
        mut,
        constraint = buyer_token.owner == buyer.key() @ StudioError::WrongOwner,
        constraint = buyer_token.mint == usdc_mint.key() @ StudioError::WrongMint
    )]
    pub buyer_token: Box<Account<'info, TokenAccount>>,
    #[account(
        mut,
        constraint = treasury_token.owner == daily.treasury @ StudioError::WrongOwner,
        constraint = treasury_token.mint == usdc_mint.key() @ StudioError::WrongMint
    )]
    pub treasury_token: Box<Account<'info, TokenAccount>>,
    pub usdc_mint: Box<Account<'info, Mint>>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

impl<'info> BuyFoil<'info> {
    pub fn handle(&mut self, index: u32, bump: u8) -> Result<()> {
        require!(!self.config.paused, StudioError::Paused);
        require_open(&self.day)?;
        let price = self.daily.foil_price;
        move_tokens(
            &self.token_program,
            &self.usdc_mint,
            &self.buyer_token,
            &self.treasury_token,
            self.buyer.to_account_info(),
            None,
            price,
        )?;
        shelve(&mut self.bear, &mut self.day, self.daily.first_day)?;
        let number = self.day.foils.checked_add(1).ok_or(StudioError::Overflow)?;
        self.day.foils = number;
        self.bear.foils = self.bear.foils.checked_add(1).ok_or(StudioError::Overflow)?;
        let now = Clock::get()?.unix_timestamp;
        self.foil.set_inner(Foil {
            owner: self.buyer.key(),
            day: index,
            number,
            paid: price,
            bought_at: now,
            bump,
        });
        emit!(FoilBought {
            foil: self.foil.key(),
            owner: self.buyer.key(),
            index,
            number,
            paid: price,
        });
        Ok(())
    }
}
