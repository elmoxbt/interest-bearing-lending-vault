use anchor_lang::prelude::*;
use anchor_spl::token_interface::{
    transfer_checked, Mint, TokenAccount, TokenInterface, TransferChecked,
};
use crate::{state::VaultConfig, constants::CONFIG_SEED, error::ErrorCode};

#[derive(Accounts)]
pub struct AdminDepositRewards<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = authority
    )]
    pub config: Account<'info, VaultConfig>,

    #[account(
        mut,
        constraint = collateral_mint.key() == config.collateral_mint
    )]
    pub collateral_mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = collateral_mint,
        associated_token::authority = authority,
        associated_token::token_program = token_program,
    )]
    pub admin_collateral_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        constraint = vault_collateral_account.key() == config.vault_collateral_account
    )]
    pub vault_collateral_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
}

pub fn handler(ctx: Context<AdminDepositRewards>, reward_amount: u64) -> Result<()> {
    require!(reward_amount > 0, ErrorCode::InvalidAmount);

    let config = &mut ctx.accounts.config;

    transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.admin_collateral_account.to_account_info(),
                to: ctx.accounts.vault_collateral_account.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
            },
        ),
        reward_amount,
        ctx.accounts.collateral_mint.decimals,
    )?;

    config.total_collateral = config
        .total_collateral
        .checked_add(reward_amount)
        .ok_or(ErrorCode::MathOverflow)?;

    msg!("Admin deposited {} rewards", reward_amount);
    Ok(())
}
