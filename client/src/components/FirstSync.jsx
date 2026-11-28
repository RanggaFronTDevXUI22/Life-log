import { useEffect, useState } from 'react'
import { getMeta } from '../lib/localDb'
import { syncNow, getSyncState } from '../lib/sync'

function FirstSync({ children }) {
  const [ready, setReady] = useState(false)
  const [msg, setMsg] = useState('')

  async function run() {
    setMsg('')
    if (await getMeta('lastSync')) return setReady(true)
    await syncNow()
    if (await getMeta('lastSync')) setReady(true)
    else {
      const s = getSyncState()
      setMsg(`Belum bisa mengunduh data pertama kali (${s.phase}${s.message ? `: ${s.message}` : ''}). Pastikan tersambung ke laptop (Tailscale aktif), lalu coba lagi.`)
    }
  }
  useEffect(() => { run() }, [])

  if (ready) return children
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm space-y-3 text-center">
        <h1 className="text-2xl font-bold text-violet-600">LifeLog</h1>
        <p className="text-sm text-gray-500">{msg || 'Menyiapkan data pertama kali...'}</p>
        {msg && <button onClick={run} className="btn-primary">Coba lagi</button>}
      </div>
    </div>
  )
}

export default FirstSync