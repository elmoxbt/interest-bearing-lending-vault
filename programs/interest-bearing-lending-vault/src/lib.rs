use anchor_lang::prelude::*;

pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;
pub mod utils;

use instructions::*;

declare_id!("GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW");

#[program]
pub mod interest_bearing_lending_vault {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, initial_rate: u64) -> Result<()> {
        instructions::initialize::handler(ctx, initial_rate)
    }

    pub fn update_rate(ctx: Context<UpdateRate>, new_rate: u64) -> Result<()> {
        instructions::update_rate::handler(ctx, new_rate)
    }

    pub fn deposit(ctx: Context<Deposit>, collateral_amount: u64) -> Result<()> {
        instructions::deposit::handler(ctx, collateral_amount)
    }

    pub fn withdraw(ctx: Context<Withdraw>, shares_to_burn: u64) -> Result<()> {
        instructions::withdraw::handler(ctx, shares_to_burn)
    }

    pub fn admin_deposit_rewards(ctx: Context<AdminDepositRewards>, reward_amount: u64) -> Result<()> {
        instructions::admin_deposit_rewards::handler(ctx, reward_amount)
    }

    pub fn get_position_value(ctx: Context<GetPositionValue>) -> Result<()> {
        instructions::get_position_value::handler(ctx)
    }

    pub fn mint_collateral(ctx: Context<MintCollateral>, amount: u64) -> Result<()> {
        instructions::mint_collateral::handler(ctx, amount)
    }
}
