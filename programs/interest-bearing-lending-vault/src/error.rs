use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Invalid amount provided")]
    InvalidAmount,
    #[msg("Math overflow")]
    MathOverflow,
    #[msg("Insufficient shares to burn")]
    InsufficientShares,
    #[msg("Insufficient vault balance")]
    InsufficientVaultBalance,
}
