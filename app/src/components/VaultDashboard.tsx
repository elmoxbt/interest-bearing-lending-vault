import { useWallet } from '@solana/wallet-adapter-react'
import { useState } from 'react'
import VaultStats from './VaultStats'
import UserPosition from './UserPosition'
import DepositForm from './DepositForm'
import WithdrawForm from './WithdrawForm'
import MintTokens from './MintTokens'
import AdminRewards from './AdminRewards'

export default function VaultDashboard() {
  const { publicKey } = useWallet()
  const [refreshKey, setRefreshKey] = useState(0)

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1)
  }

  if (!publicKey) {
    return (
      <div className="loading">
        <h2>Please connect your wallet to continue</h2>
      </div>
    )
  }

  return (
    <div>
      <VaultStats key={`stats-${refreshKey}`} />

      <div className="grid">
        <MintTokens onSuccess={handleRefresh} />
        <AdminRewards onSuccess={handleRefresh} />
        <DepositForm onSuccess={handleRefresh} />
        <WithdrawForm onSuccess={handleRefresh} />
      </div>

      <div style={{ marginTop: '2rem' }}>
        <UserPosition key={`position-${refreshKey}`} />
      </div>
    </div>
  )
}
