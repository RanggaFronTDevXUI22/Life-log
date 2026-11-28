import { useEffect, useState } from 'react'
import { subscribe, syncNow } from '../lib/sync'

function SyncBadge() {
  const [s, setS] = useState(null)
  useEffect(() => subscribe(setS), [])
  if (!s) return null

  let text = '✓ Tersinkron'
  let color = 'text-gray-500'
  if (s.phase === 'syncing') text = '⟳ Menyinkronkan...'
  else if (s.phase === 'offline') text = `Offline${s.pending ? ` · ${s.pending} menunggu` : ''}`
  else if (s.phase === 'needs-login') { text = 'Masuk ulang untuk sinkron'; color = 'text-amber-500' }
  else if (s.phase === 'error') { text = 'Sinkron gagal'; color = 'text-red-500' }
  else if (s.conflicts) { text = `${s.conflicts} perlu dicek`; color = 'text-amber-500' }
  else if (s.errors) { text = `${s.errors} gagal dikirim`; color = 'text-red-500' }
  else if (s.pending) text = `${s.pending} menunggu`

  return (
    <button
      onClick={() => (s.phase === 'needs-login' ? window.dispatchEvent(new Event('auth-expired')) : syncNow())}
      className={`ml-auto text-xs ${color}`}
      title="Ketuk untuk menyinkronkan"
    >
      {text}
    </button>
  )
}

export default SyncBadge