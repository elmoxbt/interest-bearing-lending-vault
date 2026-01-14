import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { InterestBearingLendingVault } from "../target/types/interest_bearing_lending_vault";
import {
  TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountInstruction,
} from "@solana/spl-token";
import { assert } from "chai";

describe("interest-bearing-lending-vault", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace
    .InterestBearingLendingVault as Program<InterestBearingLendingVault>;

  const authority = provider.wallet as anchor.Wallet;
  const user = anchor.web3.Keypair.generate();

  let configPda: anchor.web3.PublicKey;
  let configBump: number;
  let collateralMint: anchor.web3.Keypair;
  let shareMint: anchor.web3.Keypair;
  let vaultCollateralAccount: anchor.web3.PublicKey;
  let userPositionPda: anchor.web3.PublicKey;
  let userPositionBump: number;
  let userCollateralAccount: anchor.web3.PublicKey;
  let userShareAccount: anchor.web3.PublicKey;
  let adminCollateralAccount: anchor.web3.PublicKey;

  const INITIAL_RATE = 500;
  const COLLATERAL_AMOUNT = 1_000_000_000;
  const REWARD_AMOUNT = 50_000_000;

  before(async () => {
    collateralMint = anchor.web3.Keypair.generate();
    shareMint = anchor.web3.Keypair.generate();

    const airdropSig = await provider.connection.requestAirdrop(
      user.publicKey,
      10 * anchor.web3.LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(airdropSig);

    [configPda, configBump] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("config")],
      program.programId
    );
  });

  it("Initializes the vault", async () => {

    vaultCollateralAccount = getAssociatedTokenAddressSync(
      collateralMint.publicKey,
      configPda,
      true,
      TOKEN_2022_PROGRAM_ID
    );

    adminCollateralAccount = getAssociatedTokenAddressSync(
      collateralMint.publicKey,
      authority.publicKey,
      false,
      TOKEN_2022_PROGRAM_ID
    );

    const tx = await program.methods
      .initialize(new anchor.BN(INITIAL_RATE))
      .accountsStrict({
        authority: authority.publicKey,
        config: configPda,
        collateralMint: collateralMint.publicKey,
        shareMint: shareMint.publicKey,
        vaultCollateralAccount: vaultCollateralAccount,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([collateralMint, shareMint])
      .rpc();

    console.log("Initialize transaction signature", tx);

    const config = await program.account.vaultConfig.fetch(configPda);
    assert.equal(config.authority.toBase58(), authority.publicKey.toBase58());
    assert.equal(config.currentRate.toNumber(), INITIAL_RATE);
    assert.equal(config.totalShares.toNumber(), 0);
    assert.equal(config.totalCollateral.toNumber(), 0);

    const createAdminAtaIx = createAssociatedTokenAccountInstruction(
      authority.publicKey,
      adminCollateralAccount,
      authority.publicKey,
      collateralMint.publicKey,
      TOKEN_2022_PROGRAM_ID
    );

    await provider.sendAndConfirm(
      new anchor.web3.Transaction().add(createAdminAtaIx)
    );

    await program.methods
      .mintCollateral(new anchor.BN(10_000_000_000))
      .accountsStrict({
        authority: authority.publicKey,
        config: configPda,
        collateralMint: collateralMint.publicKey,
        destination: adminCollateralAccount,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
      })
      .rpc();
  });

  it("Deposits collateral and mints shares", async () => {
    userCollateralAccount = getAssociatedTokenAddressSync(
      collateralMint.publicKey,
      user.publicKey,
      false,
      TOKEN_2022_PROGRAM_ID
    );

    userShareAccount = getAssociatedTokenAddressSync(
      shareMint.publicKey,
      user.publicKey,
      false,
      TOKEN_2022_PROGRAM_ID
    );

    [userPositionPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [
        Buffer.from("position"),
        configPda.toBuffer(),
        user.publicKey.toBuffer(),
      ],
      program.programId
    );

    const createAtaIx = createAssociatedTokenAccountInstruction(
      authority.publicKey,
      userCollateralAccount,
      user.publicKey,
      collateralMint.publicKey,
      TOKEN_2022_PROGRAM_ID
    );

    await provider.sendAndConfirm(
      new anchor.web3.Transaction().add(createAtaIx)
    );

    await program.methods
      .mintCollateral(new anchor.BN(COLLATERAL_AMOUNT * 2))
      .accountsStrict({
        authority: authority.publicKey,
        config: configPda,
        collateralMint: collateralMint.publicKey,
        destination: userCollateralAccount,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
      })
      .rpc();

    const tx = await program.methods
      .deposit(new anchor.BN(COLLATERAL_AMOUNT))
      .accountsStrict({
        user: user.publicKey,
        config: configPda,
        userPosition: userPositionPda,
        collateralMint: collateralMint.publicKey,
        shareMint: shareMint.publicKey,
        userCollateralAccount,
        userShareAccount,
        vaultCollateralAccount,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([user])
      .rpc();

    console.log("Deposit transaction signature", tx);

    const config = await program.account.vaultConfig.fetch(configPda);
    assert.equal(config.totalCollateral.toNumber(), COLLATERAL_AMOUNT);
    assert.equal(config.totalShares.toNumber(), COLLATERAL_AMOUNT);

    const position = await program.account.userPosition.fetch(userPositionPda);
    assert.equal(position.shares.toNumber(), COLLATERAL_AMOUNT);
    assert.equal(position.initialDeposit.toNumber(), COLLATERAL_AMOUNT);
  });

  it("Admin deposits rewards to vault", async () => {
    const tx = await program.methods
      .adminDepositRewards(new anchor.BN(REWARD_AMOUNT))
      .accountsStrict({
        authority: authority.publicKey,
        config: configPda,
        collateralMint: collateralMint.publicKey,
        adminCollateralAccount,
        vaultCollateralAccount,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
      })
      .rpc();

    console.log("Admin deposit rewards transaction signature", tx);

    const config = await program.account.vaultConfig.fetch(configPda);
    assert.equal(
      config.totalCollateral.toNumber(),
      COLLATERAL_AMOUNT + REWARD_AMOUNT
    );
  });

  it("Simulates time passage and checks accrued value", async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const tx = await program.methods
      .getPositionValue()
      .accountsStrict({
        user: user.publicKey,
        config: configPda,
        userPosition: userPositionPda,
      })
      .signers([user])
      .rpc();

    console.log("Get position value transaction signature", tx);
  });

  it("Updates interest rate", async () => {
    const newRate = 1000;

    const tx = await program.methods
      .updateRate(new anchor.BN(newRate))
      .accountsStrict({
        authority: authority.publicKey,
        config: configPda,
      })
      .rpc();

    console.log("Update rate transaction signature", tx);

    const config = await program.account.vaultConfig.fetch(configPda);
    assert.equal(config.currentRate.toNumber(), newRate);
  });

  it("Withdraws collateral and burns shares", async () => {
    const position = await program.account.userPosition.fetch(userPositionPda);
    const sharesToBurn = position.shares.divn(2);

    const tx = await program.methods
      .withdraw(sharesToBurn)
      .accountsStrict({
        user: user.publicKey,
        config: configPda,
        userPosition: userPositionPda,
        collateralMint: collateralMint.publicKey,
        shareMint: shareMint.publicKey,
        userCollateralAccount,
        userShareAccount,
        vaultCollateralAccount,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([user])
      .rpc();

    console.log("Withdraw transaction signature", tx);

    const updatedPosition = await program.account.userPosition.fetch(
      userPositionPda
    );
    assert.equal(
      updatedPosition.shares.toNumber(),
      position.shares.sub(sharesToBurn).toNumber()
    );
  });

  it("Full withdrawal test", async () => {
    const position = await program.account.userPosition.fetch(userPositionPda);

    const tx = await program.methods
      .withdraw(position.shares)
      .accountsStrict({
        user: user.publicKey,
        config: configPda,
        userPosition: userPositionPda,
        collateralMint: collateralMint.publicKey,
        shareMint: shareMint.publicKey,
        userCollateralAccount,
        userShareAccount,
        vaultCollateralAccount,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([user])
      .rpc();

    console.log("Full withdrawal transaction signature", tx);

    const updatedPosition = await program.account.userPosition.fetch(
      userPositionPda
    );
    assert.equal(updatedPosition.shares.toNumber(), 0);
  });
});
