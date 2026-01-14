use anchor_lang::prelude::*;
use crate::{
    state::{VaultConfig, UserPosition},
    constants::{CONFIG_SEED, POSITION_SEED},
    error::ErrorCode,
    utils::calculate_total_vault_value,
};

#[derive(Accounts)]
pub struct GetPositionValue<'info> {
    pub user: Signer<'info>,

    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, VaultConfig>,

    #[account(
        seeds = [POSITION_SEED, config.key().as_ref(), user.key().as_ref()],
        bump = user_position.bump,
        has_one = user,
        has_one = config
    )]
    pub user_position: Account<'info, UserPosition>,
}

pub fn handler(ctx: Context<GetPositionValue>) -> Result<()> {
    let position = &ctx.accounts.user_position;
    let config = &ctx.accounts.config;
    let clock = Clock::get()?;

    if position.shares == 0 {
        msg!("Position value: 0 (no shares)");
        return Ok(());
    }

    let total_value = calculate_total_vault_value(
        config.total_collateral,
        config.current_rate,
        config.last_update_time,
        clock.unix_timestamp,
    )?;

    let user_value = (position.shares as u128)
        .checked_mul(total_value as u128)
        .and_then(|v| v.checked_div(config.total_shares as u128))
        .and_then(|v| u64::try_from(v).ok())
        .ok_or(ErrorCode::MathOverflow)?;

    let profit = user_value.saturating_sub(position.initial_deposit);
    let time_elapsed = clock.unix_timestamp - position.deposit_time;

    msg!("Position value: {}", user_value);
    msg!("Initial deposit: {}", position.initial_deposit);
    msg!("Profit: {}", profit);
    msg!("Time elapsed: {} seconds", time_elapsed);
    msg!("Current APY: {} bps", config.current_rate);

    Ok(())
}
