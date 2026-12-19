  import { useEffect } from 'react'
  import { Link, Outlet, useLocation } from 'react-router-dom'
  import api from '../api/client'
  import SyncBadge from '../components/SyncBadge'
  import { startSync } from '../lib/sync'

  const MORE = ['/settings', '/history', '/stats', '/templates', '/backup']

 const menus = [
  { to: '/dashboard', label: 'Beranda', icon: '🏡', match: (p) => p === '/dashboard' },
  { to: '/', label: 'Jurnal', icon: '✍️', match: (p) => p === '/' },
  { to: '/todo', label: 'To-do', icon: '✅', match: (p) => p.startsWith('/todo') || p.startsWith('/study') },
  { to: '/notes', label: 'Catatan', icon: '📝', match: (p) => p.startsWith('/notes') },
  { to: '/reflections', label: 'Refleksi', icon: '🔭', match: (p) => p.startsWith('/reflections') },
  { to: '/calendar', label: 'Kalender', icon: '📅', match: (p) => p.startsWith('/calendar') },
  { to: '/settings', label: 'Atur', icon: '⚙️', match: (p) => MORE.some((x) => p.startsWith(x)) },
  ]

  function MainLayout() {
    const { pathname } = useLocation()
    useEffect(() => {
      startSync()
      document.documentElement.classList.remove('dark')
      try {
        localStorage.removeItem('theme')
      } catch {
        // abaikan
      }
    }, [])

    async function logout() {
      try {
        await api.post('/auth/logout')
      } catch {
        // abaikan
      }
      window.dispatchEvent(new Event('auth-expired'))
    }

    return (
      <div className="min-h-screen bg-gray-50 text-ink md:flex">
        {/* Sidebar (laptop) */}
        <aside className="hidden w-60 shrink-0 flex-col border-r bg-white p-5 md:sticky md:top-0 md:flex md:h-screen">
          <h1 className="text-2xl font-bold text-brown">LifeLog</h1>
          <p className="mb-6 text-xs text-gray-500">Ruang pribadi untuk mengingat dan memahami perjalananmu.</p>
          <nav className="flex-1 space-y-1">
            {menus.map((m) => (
              <Link
                key={m.to}
                to={m.to}
                className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                  (m.match ? m.match(pathname) : pathname === m.to)
                    ? 'bg-peach/50 text-ink'
                    : 'text-gray-500 hover:bg-gray-100'
                }`}
              >
                <span className="text-base">{m.icon}</span>
                {m.label}
              </Link>
            ))}
          </nav>
          <button onClick={logout} className="btn-secondary w-full">Keluar</button>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-white/90 px-4 py-3 backdrop-blur md:px-8">
            <span className="font-serif text-lg font-bold text-brown md:hidden">LifeLog</span>
            <div className="ml-auto flex items-center gap-3">
              <SyncBadge />
            </div>
          </header>

          <main className="mx-auto w-full max-w-5xl p-4 pb-28 md:p-8 md:pb-8">
            <Outlet />
          </main>
        </div>

              {/* Bottom navigation (HP), gaya Instagram */}
          <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t border-white/20 bg-white/40 backdrop-blur-md md:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="grid grid-cols-6">
            {menus.map((m) => {
              const active = m.match ? m.match(pathname) : pathname === m.to
              return (
                <Link
                  key={m.to}
                  to={m.to}
                  className="relative flex flex-col items-center justify-center gap-0.5 py-2"
                >
                  {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brown" />}
                  <span className={`text-2xl leading-none transition-transform ${active ? 'scale-110' : 'opacity-60 grayscale'}`}>
                    {m.icon}
                  </span>
                  <span className={`text-[10px] ${active ? 'font-semibold text-ink' : 'text-gray-500'}`}>
                    {m.label}
                  </span>
                </Link>
              )
            })}
          </div>
        </nav>
      </div>
    )
  }

  export default MainLayout