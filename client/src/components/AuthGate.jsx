import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'

function Shell({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="card w-full max-w-sm">{children}</div>
    </div>
  )
}

function AuthGate({ children }) {
  const [state, setState] = useState('loading')
  const [configured, setConfigured] = useState(true)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function check() {
    try {
      const res = await api.get('/auth/status', { timeout: 5000, noAuthRedirect: true })
      setConfigured(res.data.configured)
      if (res.data.authenticated) localStorage.setItem('lifelog_seen', '1')
      setState(res.data.authenticated ? 'ok' : 'login')
    } catch (err) {
      if (!err.response && localStorage.getItem('lifelog_seen')) {
        setState('ok')
      } else {
        setError(getErrorMessage(err))
        setState('error')
      }
    }
  }

  useEffect(() => {
    check()
    const onExpired = () => setState('login')
    window.addEventListener('auth-expired', onExpired)
    return () => window.removeEventListener('auth-expired', onExpired)
  }, [])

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
        <button onClick={check} className="btn-secondary">Coba lagi</button>
      </Shell>
    )
  }

  return (
    <Shell>
      <h1 className="mb-1 text-2xl font-bold text-violet-600">LifeLog</h1>
      {configured ? (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-gray-500">Masukkan PIN untuk melanjutkan.</p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="input w-full"
            placeholder="PIN"
            autoFocus
            autoComplete="current-password"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={busy || !pin} className="btn-primary w-full disabled:opacity-50">
            {busy ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>
      ) : (
        <p className="text-sm text-gray-500">
          PIN belum diatur. Di terminal, folder <span className="font-mono">server</span>, jalankan{' '}
          <span className="font-mono">node set-pin.js</span>, lalu muat ulang halaman ini.
        </p>
      )}
    </Shell>
  )
}

export default AuthGate