use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};
use crate::{state::VaultConfig, constants::CONFIG_SEED};

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 + VaultConfig::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, VaultConfig>,

    #[account(
        init,
        payer = authority,
        mint::decimals = 6,
        mint::authority = config,
        mint::token_program = token_program,
    )]
    pub collateral_mint: InterfaceAccount<'info, Mint>,

    #[account(
        init,
        payer = authority,
        mint::decimals = 6,
        mint::authority = config,
        mint::token_program = token_program,
    )]
    pub share_mint: InterfaceAccount<'info, Mint>,

    #[account(
        init,
        payer = authority,
        associated_token::mint = collateral_mint,
        associated_token::authority = config,
        associated_token::token_program = token_program,
    )]
    pub vault_collateral_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<Initialize>, initial_rate: u64) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.authority = ctx.accounts.authority.key();
    config.collateral_mint = ctx.accounts.collateral_mint.key();
    config.share_mint = ctx.accounts.share_mint.key();
    config.vault_collateral_account = ctx.accounts.vault_collateral_account.key();
    config.total_shares = 0;
    config.total_collateral = 0;
    config.current_rate = initial_rate;
    config.last_update_time = Clock::get()?.unix_timestamp;
    config.bump = ctx.bumps.config;

    msg!("Vault initialized with rate: {} bps", initial_rate);
    Ok(())
}
