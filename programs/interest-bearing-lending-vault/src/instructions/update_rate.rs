use anchor_lang::prelude::*;
use crate::{state::VaultConfig, constants::CONFIG_SEED};

#[derive(Accounts)]
pub struct UpdateRate<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = authority
    )]
    pub config: Account<'info, VaultConfig>,
}

pub fn handler(ctx: Context<UpdateRate>, new_rate: u64) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.current_rate = new_rate;
    config.last_update_time = Clock::get()?.unix_timestamp;

    msg!("Interest rate updated to: {} bps", new_rate);
    Ok(())
}
