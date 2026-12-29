import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'

function Shell({ children }) {
  return (
    <div className=" min-h-screen flex items-center justify-center p-4 relative">
      <div className=" fixed inset-0 z-50 pointer-events-none opacity-40" />
      <div className="card card-glow-cyan w-full max-w-sm relative z-10 border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 bg-white inline-block animate-pulse"></span>
            <span className="text-xs   text-brown">ACCESS_TERMINAL</span>
          </div>
          <span className="text-[10px]  text-brown">SEC_LEVEL: 01</span>
        </div>
        {children}
      </div>
    </div>
  )
}

function AuthGate({ children }) {
  const [state, setState] = useState('loading')
  const [configured, setConfigured] = useState(true)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    api.get('/auth/status', { timeout: 5000, noAuthRedirect: true })
      .then((res) => {
        if (cancelled) return
        setConfigured(res.data.configured)
        if (res.data.authenticated) localStorage.setItem('lifelog_seen', '1')
        setState(res.data.authenticated ? 'ok' : 'login')
      })
      .catch((err) => {
        if (cancelled) return
        if (!err.response && localStorage.getItem('lifelog_seen')) {
          setState('ok')
        } else {
          setError(getErrorMessage(err))
          setState('error')
        }
      })

    const onExpired = () => setState('login')
    window.addEventListener('auth-expired', onExpired)
    return () => {
      cancelled = true
      window.removeEventListener('auth-expired', onExpired)
    }
  }, [attempt])

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/login', { pin })
      localStorage.setItem('lifelog_seen', '1')
      setPin('')
      setState('ok')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (state === 'ok') return children

  if (state === 'loading') {
    return (
      <Shell>
        <p className="text-center text-gray-500">Memuat...</p>
      </Shell>
    )
  }

  if (state === 'error') {
    return (
      <Shell>
        <p className="mb-3 text-red-600">{error}</p>
        <button onClick={() => { setState('loading'); setAttempt((n) => n + 1) }} className="btn-secondary">Coba lagi</button>
      </Shell>
    )
  }

  return (
    <Shell>
      <h1 className="mb-2 text-2xl font-black  text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] via-[#ff0055] to-[#fcee0a]">
        LIFELOG
      </h1>
      {configured ? (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-xs text-brown ">
            MASUKKAN PIN PROTOKOL UNTUK DEKRIPSI AKSES:
          </p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="input w-full text-center  text-lg"
            placeholder="••••"
            autoFocus
            autoComplete="current-password"
          />
          {error && <p className="text-xs text-brown  border-l-2 border-peach pl-2">{error}</p>}
          <button type="submit" disabled={busy || !pin} className="btn-primary w-full disabled:opacity-50">
            {busy ? 'MENGOTENTIKASI...' : 'MASUK KE SISTEM'}
          </button>
        </form>
      ) : (
        <p className="text-xs text-amber-400 ">
          PIN belum diatur. Di terminal server jalankan <span className="text-brown font-bold">node set-pin.js</span>.
        </p>
      )}
    </Shell>
  )
}

export default AuthGate