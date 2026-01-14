use anchor_lang::prelude::*;
use crate::error::ErrorCode;

pub fn calculate_total_vault_value(
    principal: u64,
    rate_bps: u64,
    last_update: i64,
    current_time: i64,
) -> Result<u64> {
    if principal == 0 {
        return Ok(0);
    }

    let time_elapsed = current_time.saturating_sub(last_update);
    if time_elapsed <= 0 {
        return Ok(principal);
    }

    const SECONDS_PER_YEAR: u64 = 31_536_000;
    const BASIS_POINTS: u64 = 10_000;

    let interest = (principal as u128)
        .checked_mul(rate_bps as u128)
        .and_then(|v| v.checked_mul(time_elapsed as u128))
        .and_then(|v| v.checked_div((BASIS_POINTS * SECONDS_PER_YEAR) as u128))
        .and_then(|v| u64::try_from(v).ok())
        .ok_or(ErrorCode::MathOverflow)?;

    principal
        .checked_add(interest)
        .ok_or(ErrorCode::MathOverflow.into())
}
