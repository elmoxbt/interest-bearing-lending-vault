use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct VaultConfig {
    pub authority: Pubkey,
    pub collateral_mint: Pubkey,
    pub share_mint: Pubkey,
    pub vault_collateral_account: Pubkey,
    pub total_shares: u64,
    pub total_collateral: u64,
    pub current_rate: u64,
    pub last_update_time: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct UserPosition {
    pub user: Pubkey,
    pub config: Pubkey,
    pub shares: u64,
    pub initial_deposit: u64,
    pub deposit_time: i64,
    pub bump: u8,
}
