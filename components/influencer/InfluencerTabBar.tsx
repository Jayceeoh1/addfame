'use client'
// Bara de jos pentru influenceri (doar în aplicație).
import { Home, Briefcase, Zap, MessageSquare, User } from 'lucide-react'
import AppTabBar, { type AppTab } from '@/components/shared/AppTabBar'

const TABS: AppTab[] = [
  { href: '/influencer/dashboard', label: 'Acasă', icon: Home, match: ['/influencer/dashboard'] },
  { href: '/influencer/campaigns', label: 'Campanii', icon: Briefcase, match: ['/influencer/campaigns', '/influencer/castinguri'] },
  { href: '/influencer/collaborations', label: 'Colaborări', icon: Zap, match: ['/influencer/collaborations'] },
  { href: '/influencer/inbox', label: 'Mesaje', icon: MessageSquare, match: ['/influencer/inbox'] },
  {
    href: '/influencer/meniu', label: 'Mai mult', icon: User,
    match: ['/influencer/meniu', '/influencer/profile', '/influencer/media-kit', '/influencer/media-kit-setup', '/influencer/settings', '/influencer/rewards', '/influencer/academie', '/influencer/wallet'],
  },
]

export default function InfluencerTabBar() {
  return <AppTabBar tabs={TABS} accent="#5a35e6" />
}
