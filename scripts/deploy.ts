import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { InterestBearingLendingVault } from "../target/types/interest_bearing_lending_vault";
import {
  TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { Connection, Keypair } from "@solana/web3.js";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");

  const walletPath = path.join(process.env.HOME || "", ".config/solana/id.json");
  const walletKeypair = Keypair.fromSecretKey(
    Buffer.from(JSON.parse(fs.readFileSync(walletPath, "utf-8")))
  );

  const wallet = new anchor.Wallet(walletKeypair);
  const provider = new anchor.AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });
  anchor.setProvider(provider);

  const program = anchor.workspace
    .InterestBearingLendingVault as Program<InterestBearingLendingVault>;

  console.log("Program ID:", program.programId.toString());
  console.log("Authority:", provider.wallet.publicKey.toString());

  const collateralMint = anchor.web3.Keypair.generate();
  const shareMint = anchor.web3.Keypair.generate();

  const [configPda] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("config")],
    program.programId
  );

  const vaultCollateralAccount = getAssociatedTokenAddressSync(
    collateralMint.publicKey,
    configPda,
    true,
    TOKEN_2022_PROGRAM_ID
  );

  const INITIAL_RATE = 500;

  console.log("\nChecking if vault is already initialized...");
  console.log("Config PDA:", configPda.toString());

  try {
    const existingConfig = await program.account.vaultConfig.fetch(configPda);
    console.log("\nVault already initialized!");
    console.log("Collateral Mint:", existingConfig.collateralMint.toString());
    console.log("Share Mint:", existingConfig.shareMint.toString());
    console.log("Vault Collateral Account:", existingConfig.vaultCollateralAccount.toString());
    console.log("\nSave these addresses for your frontend:");
    console.log(JSON.stringify({
      programId: program.programId.toString(),
      configPda: configPda.toString(),
      collateralMint: existingConfig.collateralMint.toString(),
      shareMint: existingConfig.shareMint.toString(),
      vaultCollateralAccount: existingConfig.vaultCollateralAccount.toString(),
    }, null, 2));
    return;
  } catch (err) {
    console.log("\nVault not initialized yet. Deploying...");
  }

  console.log("Collateral Mint:", collateralMint.publicKey.toString());
  console.log("Share Mint:", shareMint.publicKey.toString());
  console.log("Vault Collateral Account:", vaultCollateralAccount.toString());

  const tx = await program.methods
    .initialize(new anchor.BN(INITIAL_RATE))
    .accountsStrict({
      authority: provider.wallet.publicKey,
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

  console.log("\nVault initialized!");
  console.log("Transaction signature:", tx);
  console.log("\nSave these addresses for your frontend:");
  console.log(JSON.stringify({
    programId: program.programId.toString(),
    configPda: configPda.toString(),
    collateralMint: collateralMint.publicKey.toString(),
    shareMint: shareMint.publicKey.toString(),
    vaultCollateralAccount: vaultCollateralAccount.toString(),
  }, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
