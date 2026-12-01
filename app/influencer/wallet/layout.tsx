// Portofelul e ascuns temporar (WALLET_HIDDEN în lib/withdrawals-config.ts): cine deschide /influencer/wallet ajunge pe dashboard.
import { redirect } from 'next/navigation'
import { WALLET_HIDDEN } from '@/lib/withdrawals-config'

export default function WalletLayout({ children }: { children: React.ReactNode }) {
  if (WALLET_HIDDEN) redirect('/influencer/dashboard')
  return <>{children}</>
}
