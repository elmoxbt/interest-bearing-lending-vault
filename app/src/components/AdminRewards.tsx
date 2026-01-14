import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey } from '@solana/web3.js'
import { useState } from 'react'
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor'
import { TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token'
import { IDL } from '../idl'

const PROGRAM_ID = new PublicKey('GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW')

interface AdminRewardsProps {
  onSuccess: () => void
}

export default function AdminRewards({ onSuccess }: AdminRewardsProps) {
  const { connection } = useConnection()
  const wallet = useWallet()
  const { publicKey } = wallet
  const [amount, setAmount] = useState('50')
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
      const vaultCollateralAccount = config.vaultCollateralAccount as PublicKey

      const adminCollateralAccount = getAssociatedTokenAddressSync(
        collateralMint,
        publicKey,
        false,
        TOKEN_2022_PROGRAM_ID
      )

      const rewardAmount = new BN(parseFloat(amount) * 1e6)

      const tx = await program.methods
        .adminDepositRewards(rewardAmount)
        .accountsStrict({
          authority: publicKey,
          config: configPda,
          collateralMint,
          adminCollateralAccount,
          vaultCollateralAccount,
          tokenProgram: TOKEN_2022_PROGRAM_ID,
        })
        .rpc()

      setSuccess(`Deposited ${amount} USDC rewards! TX: ${tx.slice(0, 8)}...`)
      setAmount('50')
      onSuccess()
    } catch (err: any) {
      setError(err.message || 'Failed to deposit rewards')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card">
      <h2>Add Rewards (Simulate Yield)</h2>
      <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '1rem' }}>
        <strong>Authority only!</strong> Deposit rewards to increase share value and test profit.
      </p>
      <form onSubmit={handleDeposit}>
        <div className="form-group">
          <label>Reward Amount (USDC)</label>
          <input
            type="number"
            step="0.000001"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="50"
            required
            disabled={loading}
          />
        </div>
        <button type="submit" className="btn" disabled={loading || !publicKey}>
          {loading ? 'Depositing Rewards...' : 'Deposit Rewards'}
        </button>
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}
      </form>
    </div>
  )
}
