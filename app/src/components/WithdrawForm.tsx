import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey } from '@solana/web3.js'
import { useState, useEffect } from 'react'
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor'
import { TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync, getAccount } from '@solana/spl-token'
import { IDL } from '../idl'

const PROGRAM_ID = new PublicKey('GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW')

interface WithdrawFormProps {
  onSuccess: () => void
}

export default function WithdrawForm({ onSuccess }: WithdrawFormProps) {
  const { connection } = useConnection()
  const wallet = useWallet()
  const { publicKey } = wallet
  const [shares, setShares] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [usdcValue, setUsdcValue] = useState<number | null>(null)
  const [availableShares, setAvailableShares] = useState<number | null>(null)
  const [vaultBalance, setVaultBalance] = useState<number>(0)
  const [totalShares, setTotalShares] = useState<number>(0)

  useEffect(() => {
    const fetchVaultData = async () => {
      if (!publicKey || !wallet) return

      try {
        const provider = new AnchorProvider(connection, wallet as any, {})
        const program = new Program(IDL as any, provider)

        const [configPda] = PublicKey.findProgramAddressSync(
          [Buffer.from('config')],
          PROGRAM_ID
        )

        const config: any = await (program.account as any).vaultConfig.fetch(configPda)
        const shareMint = config.shareMint as PublicKey
        const vaultCollateralAccount = config.vaultCollateralAccount as PublicKey

        const vaultAccount = await getAccount(
          connection,
          vaultCollateralAccount,
          undefined,
          TOKEN_2022_PROGRAM_ID
        )

        setVaultBalance(Number(vaultAccount.amount) / 1e6)
        setTotalShares(Number(config.totalShares) / 1e6)

        const userShareAccount = getAssociatedTokenAddressSync(
          shareMint,
          publicKey,
          false,
          TOKEN_2022_PROGRAM_ID
        )

        try {
          const shareAccount = await getAccount(
            connection,
            userShareAccount,
            undefined,
            TOKEN_2022_PROGRAM_ID
          )
          setAvailableShares(Number(shareAccount.amount) / 1e6)
        } catch {
          setAvailableShares(0)
        }
      } catch (err) {
        console.error('Error fetching vault data:', err)
      }
    }

    fetchVaultData()
  }, [publicKey, connection, wallet])

  useEffect(() => {
    if (!shares || totalShares === 0 || vaultBalance === 0) {
      setUsdcValue(null)
      return
    }

    const sharesNum = parseFloat(shares)
    if (isNaN(sharesNum) || sharesNum <= 0) {
      setUsdcValue(null)
      return
    }

    const calculatedUsdc = (sharesNum / totalShares) * vaultBalance
    setUsdcValue(calculatedUsdc)
  }, [shares, totalShares, vaultBalance])

  const handleWithdraw = async (e: React.FormEvent) => {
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

      const sharesBN = new BN(parseFloat(shares) * 1e6)

      const tx = await program.methods
        .withdraw(sharesBN)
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

      setSuccess(`Withdrawn successfully! TX: ${tx.slice(0, 8)}...`)
      setShares('')
      onSuccess()
    } catch (err: any) {
      setError(err.message || 'Transaction failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card">
      <h2>Withdraw</h2>
      {availableShares !== null && (
        <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '1rem' }}>
          Available shares: {availableShares.toFixed(6)}
        </p>
      )}
      <form onSubmit={handleWithdraw}>
        <div className="form-group">
          <label>Shares to Burn</label>
          <input
            type="number"
            step="0.000001"
            value={shares}
            onChange={(e) => setShares(e.target.value)}
            placeholder="0.00"
            required
            disabled={loading}
          />
          {usdcValue !== null && (
            <p style={{ fontSize: '0.9rem', marginTop: '0.5rem', color: '#4ade80' }}>
              You will receive approximately {usdcValue.toFixed(6)} USDC
            </p>
          )}
        </div>
        <button type="submit" className="btn" disabled={loading || !publicKey}>
          {loading ? 'Withdrawing...' : 'Withdraw'}
        </button>
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}
      </form>
    </div>
  )
}
