# Interest-Bearing Lending Vault

A production-ready Solana vault protocol where deposited collateral automatically accrues yield through admin-managed rewards. Built with Anchor, Token-2022, and React.

[![Solana](https://img.shields.io/badge/Solana-14F195?style=for-the-badge&logo=solana&logoColor=white)](https://solana.com)
[![Rust](https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white)](https://rust-lang.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Anchor](https://img.shields.io/badge/Anchor-0.31.1-purple?style=for-the-badge)](https://anchor-lang.com)

**Live Demo:** [Vercel Deployment](#) | **Program ID:** `GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW`

## Quickstart

### Try the Live App
1. Visit the [Live App](https://interest-bearing-lending-vault.vercel.app/) (Solana Devnet)
2. Connect your Phantom wallet
3. Mint test USDC tokens
4. Deposit collateral to receive shares
5. Watch your position value increase as rewards are added

### Local Development
```bash
# Clone and install dependencies
git clone <repo-url>
cd interest-bearing-lending-vault
npm install

# Build and deploy the program
anchor build
anchor deploy

# Run tests
anchor test

# Start frontend
cd app
npm install
npm run dev
```

### Deploy Your Own
```bash
# Run deployment script
npm run deploy

# Update program ID in app/src/components/*.tsx
# Deploy frontend to Vercel (root: app/)
```

## Features

**Core Vault Mechanics**
- Share-based deposits with dynamic valuation
- Admin-managed reward distribution
- Real-time profit/loss tracking
- Token-2022 integration for modern SPL tokens

**User Interface**
- Live wallet integration (Phantom, Solflare)
- Real-time balance updates
- Withdrawal preview showing exact USDC amounts
- Test token minting for devnet testing

## Tech Stack

**Program (Rust)**
- Anchor Framework
- Token-2022 (SPL Token Extensions)
- Solana Program Library

**Frontend (TypeScript)**
- React 18 + Vite 5
- Solana Wallet Adapter
- Coral-xyz Anchor client

## Architectural Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         SOLANA PROGRAM                              │
│                  (Anchor Framework + Token-2022)                    │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  │ RPC Calls
                                  │
        ┌─────────────────────────┼─────────────────────────┐
        │                         │                         │
        ▼                         ▼                         ▼
┌───────────────┐        ┌───────────────┐        ┌───────────────┐
│     Admin     │        │     User      │        │     User      │
│   Authority   │        │   Wallet A    │        │   Wallet B    │
└───────────────┘        └───────────────┘        └───────────────┘
        │                         │                         │
        │                         │                         │
        ▼                         ▼                         ▼
┌───────────────────────────────────────────────────────────────────┐
│                    PROGRAM ACCOUNTS (PDAs)                        │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐      │
│  │  VaultConfig PDA                                        │      │
│  │  • Authority: Admin Pubkey                              │      │
│  │  • Collateral Mint: USDC Token-2022                     │      │
│  │  • Share Mint: Vault Share Token                        │      │
│  │  • Total Shares: 1,000,000                              │      │
│  │  • Total Collateral: 1,100,000 USDC                     │      │
│  └─────────────────────────────────────────────────────────┘      │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐      │
│  │  UserPosition PDA (User A)                              │      │
│  │  • User: Wallet A Pubkey                                │      │
│  │  • Shares: 100,000                                      │      │
│  │  • Initial Deposit: 100,000 USDC                        │      │
│  │  • Current Value: 110,000 USDC (+10% profit)            │      │
│  └─────────────────────────────────────────────────────────┘      │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐      │
│  │  UserPosition PDA (User B)                              │      │
│  │  • User: Wallet B Pubkey                                │      │
│  │  • Shares: 900,000                                      │      │
│  │  • Initial Deposit: 900,000 USDC                        │      │
│  │  • Current Value: 990,000 USDC (+10% profit)            │      │
│  └─────────────────────────────────────────────────────────┘      │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
                                  │
                                  │
        ┌─────────────────────────┼─────────────────────────┐
        │                         │                         │
        ▼                         ▼                         ▼
┌───────────────┐        ┌───────────────┐        ┌───────────────┐
│  Vault USDC   │        │ User A Share  │        │ User B Share  │
│   ATA (Pool)  │        │      ATA      │        │      ATA      │
│ 1,100,000 USDC│        │  100,000 SHR  │        │  900,000 SHR  │
└───────────────┘        └───────────────┘        └───────────────┘
```

### Flow Diagram

```
┌─────────────┐
│ Initialize  │  Admin creates vault with USDC + Share mints
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Deposit   │  User deposits 100 USDC → receives 100 shares
└──────┬──────┘  (1:1 ratio on first deposit)
       │
       ▼
┌─────────────┐
│Add Rewards  │  Admin deposits 100 USDC as rewards
└──────┬──────┘  Vault now has 200 USDC, 100 shares
       │          Share value = 200/100 = 2 USDC per share
       ▼
┌─────────────┐
│   Deposit   │  New user deposits 100 USDC
└──────┬──────┘  Receives 100/2 = 50 shares
       │          (dynamic ratio based on vault value)
       ▼
┌─────────────┐
│  Withdraw   │  First user burns 100 shares
└─────────────┘  Receives (100/150) * 300 = 200 USDC
                 100% profit from rewards
```

## How It Works

1. **Initialization:** Admin deploys vault with collateral and share mints
2. **Deposits:** Users deposit collateral, receive shares proportional to vault value
3. **Rewards:** Admin deposits rewards, increasing share value for all holders
4. **Withdrawals:** Users burn shares to withdraw proportional USDC amount
5. **Value Accrual:** Share value = (total vault balance) / (total shares)

## Key Implementation Details

**Share Calculation**
```rust
// On deposit
shares_to_mint = (collateral_amount * total_shares) / vault_balance

// On withdrawal
collateral_to_return = (shares_to_burn * vault_balance) / total_shares
```

**Security Features**
- Math overflow protection with checked operations
- PDA-based authority verification
- Account ownership validation
- Proper error handling for edge cases


## Open to Collaboration

Building DeFi protocols, RWA tokenization, payment rails, or AI agent integrations on Solana. Available for contract work and technical consulting.

**Skills:** Anchor, Rust, TypeScript, SPL Token Extensions, DeFi primitives, full-stack Solana development

**Contact:** [@elmoxbt](https://x.com/elmoxbt) | elmoxbt@gmail.com

## License

MIT License - see [LICENSE](LICENSE) for details

---

