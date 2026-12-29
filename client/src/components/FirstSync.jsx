import { useEffect, useState } from 'react'
import { getMeta } from '../lib/localDb'
import { syncNow } from '../lib/sync'

function FirstSync({ children }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (await getMeta('lastSync')) {
        if (!cancelled) setReady(true)
        return
      }
      await syncNow().catch(() => {})
      if (!cancelled) setReady(true)
    }
    run()
    return () => { cancelled = true }
  }, [])

  if (ready) return children
  return (
    <div className=" min-h-screen flex items-center justify-center p-4 relative">
      <div className=" fixed inset-0 z-50 pointer-events-none opacity-40" />
      <div className="card card-glow-pink w-full max-w-sm space-y-4 text-center border border-pink-500/30 bg-white relative z-10">
        <h1 className="text-2xl font-black  text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] via-[#ff0055] to-[#fcee0a]">
          LIFELOG
        </h1>
        <div className="h-0.5 bg-gradient-to-r from-transparent via-[#ff0055] to-transparent w-full my-2"></div>
        <p className="text-xs  text-brown">INITIALIZING NEURAL DATA SYNC...</p>
      </div>
    </div>
  )
}

export default FirstSync