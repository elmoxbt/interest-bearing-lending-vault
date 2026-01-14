use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{
        mint_to, transfer_checked, Mint, MintTo, TokenAccount, TokenInterface, TransferChecked,
    },
};
use crate::{
    state::{VaultConfig, UserPosition},
    constants::{CONFIG_SEED, POSITION_SEED},
    error::ErrorCode,
    utils::calculate_total_vault_value,
};

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, VaultConfig>,

    #[account(
        init_if_needed,
        payer = user,
        space = 8 + UserPosition::INIT_SPACE,
        seeds = [POSITION_SEED, config.key().as_ref(), user.key().as_ref()],
        bump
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
        init_if_needed,
        payer = user,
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

pub fn handler(ctx: Context<Deposit>, collateral_amount: u64) -> Result<()> {
    require!(collateral_amount > 0, ErrorCode::InvalidAmount);

    let config = &mut ctx.accounts.config;
    let position = &mut ctx.accounts.user_position;
    let clock = Clock::get()?;

    let shares_to_mint = if config.total_shares == 0 {
        collateral_amount
    } else {
        let vault_balance = ctx.accounts.vault_collateral_account.amount;

        (collateral_amount as u128)
            .checked_mul(config.total_shares as u128)
            .and_then(|v| v.checked_div(vault_balance as u128))
            .and_then(|v| u64::try_from(v).ok())
            .ok_or(ErrorCode::MathOverflow)?
    };

    require!(shares_to_mint > 0, ErrorCode::InvalidAmount);

    transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.user_collateral_account.to_account_info(),
                to: ctx.accounts.vault_collateral_account.to_account_info(),
                authority: ctx.accounts.user.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
            },
        ),
        collateral_amount,
        ctx.accounts.collateral_mint.decimals,
    )?;

    let seeds = &[CONFIG_SEED, &[config.bump]];
    let signer = &[&seeds[..]];

    mint_to(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            MintTo {
                mint: ctx.accounts.share_mint.to_account_info(),
                to: ctx.accounts.user_share_account.to_account_info(),
                authority: config.to_account_info(),
            },
            signer,
        ),
        shares_to_mint,
    )?;

    if position.shares == 0 {
        position.user = ctx.accounts.user.key();
        position.config = config.key();
        position.initial_deposit = collateral_amount;
        position.deposit_time = clock.unix_timestamp;
        position.bump = ctx.bumps.user_position;
    } else {
        position.initial_deposit = position
            .initial_deposit
            .checked_add(collateral_amount)
            .ok_or(ErrorCode::MathOverflow)?;
    }

    position.shares = position
        .shares
        .checked_add(shares_to_mint)
        .ok_or(ErrorCode::MathOverflow)?;

    config.total_shares = config
        .total_shares
        .checked_add(shares_to_mint)
        .ok_or(ErrorCode::MathOverflow)?;
    config.total_collateral = config
        .total_collateral
        .checked_add(collateral_amount)
        .ok_or(ErrorCode::MathOverflow)?;

    msg!(
        "Deposited {} collateral, minted {} shares",
        collateral_amount,
        shares_to_mint
    );
    Ok(())
}
