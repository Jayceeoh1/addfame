'use client'
// Pe pagina de confirmare: ține minte pe acest dispozitiv că s-a votat, ca pagina de vot să nu mai ofere alt vot.
import { useEffect } from 'react'

export default function RememberVote({ awardId, nomineeId, name }: { awardId: string; nomineeId: string; name: string }) {
  useEffect(() => {
    try { localStorage.setItem(`af-vot-${awardId}`, JSON.stringify({ nomineeId, name, state: 'confirmed' })) } catch {}
  }, [awardId, nomineeId, name])
  return null
}
