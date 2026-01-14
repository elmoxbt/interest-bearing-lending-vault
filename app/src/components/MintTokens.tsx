import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey, Transaction } from '@solana/web3.js'
import { useState } from 'react'
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor'
import { TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync, createAssociatedTokenAccountInstruction } from '@solana/spl-token'
import { IDL } from '../idl'

const PROGRAM_ID = new PublicKey('GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW')

interface MintTokensProps {
  onSuccess: () => void
}

export default function MintTokens({ onSuccess }: MintTokensProps) {
  const { connection } = useConnection()
  const wallet = useWallet()
  const { publicKey } = wallet
  const [amount, setAmount] = useState('1000')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleMint = async (e: React.FormEvent) => {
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

      const config = await (program.account as any).vaultConfig.fetch(configPda)
      const collateralMint = config.collateralMint as PublicKey

      const userCollateralAccount = getAssociatedTokenAddressSync(
        collateralMint,
        publicKey,
        false,
        TOKEN_2022_PROGRAM_ID
      )

      const accountInfo = await connection.getAccountInfo(userCollateralAccount)
      const amountBN = new BN(parseFloat(amount) * 1e6)

      if (!accountInfo) {
        const createAtaIx = createAssociatedTokenAccountInstruction(
          publicKey,
          userCollateralAccount,
          publicKey,
          collateralMint,
          TOKEN_2022_PROGRAM_ID
        )

        const transaction = new Transaction().add(createAtaIx)
        const tx = await provider.sendAndConfirm(transaction)
        console.log('Created token account:', tx)
      }

      const mintTx = await program.methods
        .mintCollateral(amountBN)
        .accountsStrict({
          authority: config.authority,
          config: configPda,
          collateralMint,
          destination: userCollateralAccount,
          tokenProgram: TOKEN_2022_PROGRAM_ID,
        })
        .rpc()

      setSuccess(`Minted ${amount} USDC! TX: ${mintTx.slice(0, 8)}...`)
      setAmount('1000')
      onSuccess()
    } catch (err: any) {
      console.error('Mint error:', err)
      setError(err.message || 'Minting failed - make sure you are the vault authority')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card">
      <h2>Mint Test Tokens</h2>
      <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '1rem' }}>
        <strong>Authority wallet only!</strong> You must be connected with the wallet that deployed the vault.
      </p>
      <form onSubmit={handleMint}>
        <div className="form-group">
          <label>Amount (USDC)</label>
          <input
            type="number"
            step="0.000001"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="1000"
            required
            disabled={loading}
          />
        </div>
        <button type="submit" className="btn" disabled={loading || !publicKey}>
          {loading ? 'Minting...' : 'Mint Test Tokens'}
        </button>
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}
      </form>
    </div>
  )
}
