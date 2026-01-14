import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey } from '@solana/web3.js'
import { useState } from 'react'
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor'
import { TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token'
import { IDL } from '../idl'

const PROGRAM_ID = new PublicKey('GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW')

interface DepositFormProps {
  onSuccess: () => void
}

export default function DepositForm({ onSuccess }: DepositFormProps) {
  const { connection } = useConnection()
  const wallet = useWallet()
  const { publicKey } = wallet
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!publicKey || !wallet) return

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const provider = new AnchorProvider(connection, wallet as any, {})
      const program = new Program(IDL as any, provider)

      const [configPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('config')],
        PROGRAM_ID
      )

      const config: any = await (program.account as any).vaultConfig.fetch(configPda)
      const collateralMint = config.collateralMint as PublicKey
      const shareMint = config.shareMint as PublicKey
      const vaultCollateralAccount = config.vaultCollateralAccount as PublicKey

      const [positionPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('position'), configPda.toBuffer(), publicKey.toBuffer()],
        PROGRAM_ID
      )

      const userCollateralAccount = getAssociatedTokenAddressSync(
        collateralMint,
        publicKey,
        false,
        TOKEN_2022_PROGRAM_ID
      )

      const userShareAccount = getAssociatedTokenAddressSync(
        shareMint,
        publicKey,
        false,
        TOKEN_2022_PROGRAM_ID
      )

      const amountBN = new BN(parseFloat(amount) * 1e6)

      const tx = await program.methods
        .deposit(amountBN)
        .accountsStrict({
          user: publicKey,
          config: configPda,
          userPosition: positionPda,
          collateralMint,
          shareMint,
          userCollateralAccount,
          userShareAccount,
          vaultCollateralAccount,
          tokenProgram: TOKEN_2022_PROGRAM_ID,
          associatedTokenProgram: new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL'),
          systemProgram: PublicKey.default,
        })
        .rpc()

      setSuccess(`Deposited successfully! TX: ${tx.slice(0, 8)}...`)
      setAmount('')
      onSuccess()
    } catch (err: any) {
      setError(err.message || 'Transaction failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card">
      <h2>Deposit Collateral</h2>
      <form onSubmit={handleDeposit}>
        <div className="form-group">
          <label>Amount (USDC)</label>
          <input
            type="number"
            step="0.000001"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            required
            disabled={loading}
          />
        </div>
        <button type="submit" className="btn" disabled={loading || !publicKey}>
          {loading ? 'Depositing...' : 'Deposit'}
        </button>
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}
      </form>
    </div>
  )
}
