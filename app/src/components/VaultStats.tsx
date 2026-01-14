import { useConnection } from '@solana/wallet-adapter-react'
import { PublicKey } from '@solana/web3.js'
import { useState, useEffect } from 'react'
import { Program, AnchorProvider } from '@coral-xyz/anchor'
import { IDL } from '../idl'

const PROGRAM_ID = new PublicKey('GvnuivUTkTUBhaaJiFj8wAfNsZfvepTWWmoTSCCpr4dW')

export default function VaultStats() {
  const { connection } = useConnection()
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchVaultStats()
  }, [connection])

  const fetchVaultStats = async () => {
    try {
      const [configPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('config')],
        PROGRAM_ID
      )

      const provider = new AnchorProvider(connection, {} as any, {})
      const program = new Program(IDL as any, provider)

      const config: any = await (program.account as any).vaultConfig.fetch(configPda)

      setStats({
        totalCollateral: (Number(config.totalCollateral) / 1e6).toFixed(2),
        totalShares: (Number(config.totalShares) / 1e6).toFixed(2),
        currentRate: (Number(config.currentRate) / 100).toFixed(2),
      })
    } catch (error) {
      console.error('Error fetching vault stats:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="loading">Loading vault stats...</div>
  }

  if (!stats) {
    return null
  }

  return (
    <div className="card">
      <h2>Vault Statistics</h2>
      <div className="stat-row">
        <span className="stat-label">Total Value Locked</span>
        <span className="stat-value">{stats.totalCollateral} USDC</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Total Shares</span>
        <span className="stat-value">{stats.totalShares}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Current APY</span>
        <span className="stat-value">{stats.currentRate}%</span>
      </div>
    </div>
  )
}
