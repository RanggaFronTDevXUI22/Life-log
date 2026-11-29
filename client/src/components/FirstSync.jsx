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
    <div className="cyber-bg min-h-screen flex items-center justify-center p-4 relative">
      <div className="scanline fixed inset-0 z-50 pointer-events-none opacity-40" />
      <div className="card card-glow-pink w-full max-w-sm space-y-4 text-center border border-pink-500/30 bg-[#0c101c]/90 relative z-10">
        <h1 className="text-2xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] via-[#ff0055] to-[#fcee0a]">
          LIFELOG
        </h1>
        <div className="h-0.5 bg-gradient-to-r from-transparent via-[#ff0055] to-transparent w-full my-2"></div>
        <p className="text-xs font-mono text-cyan-300/80">{msg || 'INITIALIZING NEURAL DATA SYNC...'}</p>
        {msg && <button onClick={run} className="btn-primary w-full">COBA LAGI</button>}
      </div>
    </div>
  )
}

export default FirstSync