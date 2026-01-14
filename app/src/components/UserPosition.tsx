import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey } from '@solana/web3.js'
import { useState, useEffect } from 'react'
import { Program, AnchorProvider } from '@coral-xyz/anchor'
import { IDL } from '../idl'

const PROGRAM_ID = new PublicKey('GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW')

export default function UserPosition() {
  const { connection } = useConnection()
  const { publicKey } = useWallet()
  const [position, setPosition] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (publicKey) {
      fetchPosition()
      const interval = setInterval(fetchPosition, 10000)
      return () => clearInterval(interval)
    }
  }, [connection, publicKey])

  const fetchPosition = async () => {
    if (!publicKey) return

    try {
      const [configPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('config')],
        PROGRAM_ID
      )

      const [positionPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('position'), configPda.toBuffer(), publicKey.toBuffer()],
        PROGRAM_ID
      )

      const provider = new AnchorProvider(connection, {} as any, {})
      const program = new Program(IDL as any, provider)

      const positionAccount = await (program.account as any).userPosition.fetch(positionPda)
      const config = await (program.account as any).vaultConfig.fetch(configPda)

      const shares = Number(positionAccount.shares)
      const totalShares = Number(config.totalShares)
      const totalCollateral = Number(config.totalCollateral)

      let currentValue = 0
      if (totalShares > 0 && shares > 0) {
        currentValue = (shares / totalShares) * totalCollateral
      }

      const initialDeposit = Number(positionAccount.initialDeposit)
      const profit = currentValue - initialDeposit

      setPosition({
        shares: (shares / 1e6).toFixed(6),
        initialDeposit: (initialDeposit / 1e6).toFixed(2),
        currentValue: (currentValue / 1e6).toFixed(2),
        profit: (profit / 1e6).toFixed(2),
      })
    } catch (error) {
      console.log('No position found or error:', error)
      setPosition(null)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="loading">Loading your position...</div>
  }

  if (!position || Number(position.shares) === 0) {
    return (
      <div className="card">
        <h2>Your Position</h2>
        <p style={{ opacity: 0.7, textAlign: 'center', padding: '2rem' }}>
          No active position. Deposit collateral to start earning!
        </p>
      </div>
    )
  }

  return (
    <div className="card">
      <h2>Your Position</h2>
      <div className="stat-row">
        <span className="stat-label">Your Shares</span>
        <span className="stat-value">{position.shares}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Initial Deposit</span>
        <span className="stat-value">{position.initialDeposit} USDC</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Current Value</span>
        <span className="stat-value">{position.currentValue} USDC</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Profit/Loss</span>
        <span className="stat-value" style={{ color: Number(position.profit) >= 0 ? '#4caf50' : '#f44336' }}>
          {Number(position.profit) >= 0 ? '+' : ''}{position.profit} USDC
        </span>
      </div>
    </div>
  )
}
