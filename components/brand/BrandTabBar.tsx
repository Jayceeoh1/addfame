'use client'
// Bara de jos pentru branduri (doar în aplicație).
import { Home, Briefcase, Users, MessageSquare, Menu } from 'lucide-react'
import AppTabBar, { type AppTab } from '@/components/shared/AppTabBar'

const TABS: AppTab[] = [
  { href: '/brand/dashboard', label: 'Acasă', icon: Home, match: ['/brand/dashboard'] },
  { href: '/brand/campaigns', label: 'Campanii', icon: Briefcase, match: ['/brand/campaigns'] },
  { href: '/brand/influencers', label: 'Creatori', icon: Users, match: ['/brand/influencers'] },
  { href: '/brand/inbox', label: 'Mesaje', icon: MessageSquare, match: ['/brand/inbox'] },
  {
    href: '/brand/meniu', label: 'Mai mult', icon: Menu,
    match: ['/brand/meniu', '/brand/collaborations', '/brand/drepturi', '/brand/analytics', '/brand/verify', '/brand/calendar', '/brand/wallet', '/brand/settings'],
  },
]

export default function BrandTabBar() {
  return <AppTabBar tabs={TABS} accent="#4423c4" />
}
