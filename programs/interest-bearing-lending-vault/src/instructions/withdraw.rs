use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{
        burn, transfer_checked, Burn, Mint, TokenAccount, TokenInterface, TransferChecked,
    },
};
use crate::{
    state::{VaultConfig, UserPosition},
    constants::{CONFIG_SEED, POSITION_SEED},
    error::ErrorCode,
    utils::calculate_total_vault_value,
};

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, VaultConfig>,

    #[account(
        mut,
        seeds = [POSITION_SEED, config.key().as_ref(), user.key().as_ref()],
        bump = user_position.bump,
        has_one = user,
        has_one = config
    )]
    pub user_position: Account<'info, UserPosition>,

    #[account(
        mut,
        constraint = collateral_mint.key() == config.collateral_mint
    )]
    pub collateral_mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        constraint = share_mint.key() == config.share_mint
    )]
    pub share_mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = collateral_mint,
        associated_token::authority = user,
        associated_token::token_program = token_program,
    )]
    pub user_collateral_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = share_mint,
        associated_token::authority = user,
        associated_token::token_program = token_program,
    )]
    pub user_share_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        constraint = vault_collateral_account.key() == config.vault_collateral_account
    )]
    pub vault_collateral_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<Withdraw>, shares_to_burn: u64) -> Result<()> {
    require!(shares_to_burn > 0, ErrorCode::InvalidAmount);

    let position = &mut ctx.accounts.user_position;
    let config = &mut ctx.accounts.config;
    let clock = Clock::get()?;

    require!(
        position.shares >= shares_to_burn,
        ErrorCode::InsufficientShares
    );

    let vault_balance = ctx.accounts.vault_collateral_account.amount;

    let collateral_to_return = (shares_to_burn as u128)
        .checked_mul(vault_balance as u128)
        .and_then(|v| v.checked_div(config.total_shares as u128))
        .and_then(|v| u64::try_from(v).ok())
        .ok_or(ErrorCode::MathOverflow)?;

    burn(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Burn {
                mint: ctx.accounts.share_mint.to_account_info(),
                from: ctx.accounts.user_share_account.to_account_info(),
                authority: ctx.accounts.user.to_account_info(),
            },
        ),
        shares_to_burn,
    )?;

    let seeds = &[CONFIG_SEED, &[config.bump]];
    let signer = &[&seeds[..]];

    transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.vault_collateral_account.to_account_info(),
                to: ctx.accounts.user_collateral_account.to_account_info(),
                authority: config.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
            },
            signer,
        ),
        collateral_to_return,
        ctx.accounts.collateral_mint.decimals,
    )?;

    position.shares = position
        .shares
        .checked_sub(shares_to_burn)
        .ok_or(ErrorCode::MathOverflow)?;

    config.total_shares = config
        .total_shares
        .checked_sub(shares_to_burn)
        .ok_or(ErrorCode::MathOverflow)?;
    config.total_collateral = config
        .total_collateral
        .checked_sub(collateral_to_return)
        .ok_or(ErrorCode::MathOverflow)?;

    msg!(
        "Burned {} shares, withdrew {} collateral",
        shares_to_burn,
        collateral_to_return
    );
    Ok(())
}
